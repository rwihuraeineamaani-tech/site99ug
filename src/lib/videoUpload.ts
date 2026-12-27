import { supabase } from "@/integrations/supabase/client";

/**
 * Sends a big file in 6 MB pieces, so a dropped connection carries on from the last piece instead of starting again.
 * This is the open "tus" upload format that the storage service speaks.
 */
export const PIECE = 6 * 1024 * 1024;
const b64 = (t: string) => btoa(String.fromCharCode(...new TextEncoder().encode(t)));
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((ok, no) => {
    if (signal?.aborted) return no(new DOMException("Stopped", "AbortError"));
    const t = setTimeout(ok, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); no(new DOMException("Stopped", "AbortError")); }, { once: true });
  });

class Refused extends Error {}

export async function uploadPieces(o: {
  file: File;
  bucket: string;
  path: string;
  type: string;
  onProgress?: (sent: number, total: number) => void;
  onWaiting?: (waiting: boolean) => void;
  signal?: AbortSignal;
  /** Seconds between tries when the internet drops. */
  retry?: number[];
}) {
  const base = import.meta.env.VITE_SUPABASE_URL as string, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
  const retry = o.retry ?? [2, 5, 10, 20, 30, 60, 60, 60];
  const head = async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Refused("Sign in again, then upload.");
    return { authorization: `Bearer ${data.session.access_token}`, apikey: key, "tus-resumable": "1.0.0" };
  };
  const refuse = async (r: Response) => {
    if (r.status === 413) throw new Refused("The storage does not accept a video this big yet. Export a smaller one.");
    if (r.status === 401 || r.status === 403 || r.status === 400) throw new Refused((await r.text()).match(/row-level|policy|Unauthorized/i) ? "You cannot add a video to this post." : "The storage refused this video.");
    throw new Error(`Upload error ${r.status}`);
  };

  let tries = 0;
  /** Runs one step, and tries again after a pause when the connection is the problem. */
  const step = async <T,>(fn: () => Promise<T>): Promise<T> => {
    for (;;) {
      try {
        const r = await fn();
        tries = 0;
        o.onWaiting?.(false);
        return r;
      } catch (e) {
        if (e instanceof Refused || (e as Error).name === "AbortError" || tries >= retry.length) throw e instanceof Refused || (e as Error).name === "AbortError" ? e : new Error("The internet kept dropping. Try the upload again.");
        o.onWaiting?.(true);
        await wait(retry[tries++] * 1000, o.signal);
      }
    }
  };

  const where = await step(async () => {
    const r = await fetch(`${base}/storage/v1/upload/resumable`, {
      method: "POST",
      signal: o.signal,
      headers: { ...(await head()), "upload-length": String(o.file.size), "x-upsert": "false", "upload-metadata": [["bucketName", o.bucket], ["objectName", o.path], ["contentType", o.type], ["cacheControl", "3600"]].map(([k, v]) => `${k} ${b64(v)}`).join(",") },
    });
    if (!r.ok) await refuse(r);
    const l = r.headers.get("location");
    if (!l) throw new Refused("The storage did not start the upload.");
    return new URL(l, base).href;
  });

  let sent = 0, unsure = false;
  o.onProgress?.(0, o.file.size);
  while (sent < o.file.size) {
    await step(async () => {
      if (unsure) {
        const h = await fetch(where, { method: "HEAD", signal: o.signal, headers: await head() });
        if (!h.ok) await refuse(h);
        sent = Number(h.headers.get("upload-offset") ?? sent);
        unsure = false;
        if (sent >= o.file.size) return;
      }
      unsure = true;
      const r = await fetch(where, { method: "PATCH", signal: o.signal, headers: { ...(await head()), "upload-offset": String(sent), "content-type": "application/offset+octet-stream" }, body: o.file.slice(sent, sent + PIECE) });
      if (r.status === 409) throw new Error("Out of step");
      if (!r.ok) await refuse(r);
      sent = Number(r.headers.get("upload-offset") ?? Math.min(sent + PIECE, o.file.size));
      unsure = false;
    });
    o.onProgress?.(sent, o.file.size);
  }
}
