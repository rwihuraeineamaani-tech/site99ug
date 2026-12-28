import { readable } from "@/lib/heic";
import { useSyncExternalStore } from "react";
import { VIDEO_BUCKET, MAX_SLIDES, checkPicture, checkVideo, saveVideo } from "@/lib/contentVideos";
import { uploadPieces } from "@/lib/videoUpload";

/** Uploads live outside the pages, so you can leave a post and keep working while its files go up. */
export type Upload = { itemId: string; title: string; file: string; pct: number; state: "sending" | "waiting" | "done" | "failed"; problem?: string };
let list: Upload[] = [];
const subs = new Set<() => void>(), stops = new Map<string, AbortController>();
const set = (id: string, p: Partial<Upload> | null) => { list = p === null ? list.filter((u) => u.itemId !== id) : list.map((u) => (u.itemId === id ? { ...u, ...p } : u)); subs.forEach((f) => f()); };
const warn = (e: BeforeUnloadEvent) => e.preventDefault();
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const useUploads = () => useSyncExternalStore(sub, () => list);
export const stopUpload = (id: string) => { stops.get(id)?.abort(); set(id, null); };
export const UPLOADED = "site99:uploaded";

export async function startUpload(itemId: string, title: string, given: File | File[], still = false): Promise<boolean> {
  const files = Array.isArray(given) ? given : [given], f = files[0];
  if (!f) return false;
  if (!still && files.length > 1) throw new Error("Choose one video.");
  if (files.length > MAX_SLIDES) throw new Error(`Choose up to ${MAX_SLIDES} pictures.`);
  files.forEach((x) => { const ok = (still ? checkPicture : checkVideo)(x); if ("problem" in ok) throw new Error(ok.problem); });
  if (list.some((u) => u.itemId === itemId && (u.state === "sending" || u.state === "waiting"))) throw new Error("Something is already going up for this post.");
  list = [...list.filter((u) => u.itemId !== itemId), { itemId, title, file: files.length > 1 ? `${files.length} pictures` : f.name, pct: 0, state: "sending" }];
  subs.forEach((x) => x());
  const stop = new AbortController(); stops.set(itemId, stop);
  addEventListener("beforeunload", warn);
  try {
    const paths: string[] = [];
    let size = 0;
    for (const [n, raw] of files.entries()) {
      const x = still ? await readable(raw) : raw, kind = (still ? checkPicture : checkVideo)(x);
      if (stop.signal.aborted) throw new DOMException("Stopped", "AbortError");
      if ("problem" in kind) throw new Error(kind.problem);
      const path = `${itemId}/${crypto.randomUUID()}.${x.name.split(".").pop()?.toLowerCase()}`;
      await uploadPieces({ file: x, bucket: VIDEO_BUCKET, path, type: kind.type, signal: stop.signal, onProgress: (a) => set(itemId, { pct: Math.round(((n + a / x.size) / files.length) * 100) }), onWaiting: (w) => set(itemId, { state: w ? "waiting" : "sending" }) });
      paths.push(path); size += x.size;
    }
    await saveVideo({ content_item_id: itemId, path: paths[0], file_name: f.name.slice(0, 200), size_bytes: size, ...(paths.length > 1 ? { pages: paths.slice(1) } : {}) });
    set(itemId, { pct: 100, state: "done" });
    window.dispatchEvent(new CustomEvent(UPLOADED, { detail: itemId }));
    setTimeout(() => { if (list.find((u) => u.itemId === itemId)?.state === "done") set(itemId, null); }, 6000);
    return true;
  } catch (e) {
    if ((e as Error).name === "AbortError") set(itemId, null); else set(itemId, { state: "failed", problem: (e as Error).message });
    return false;
  } finally {
    stops.delete(itemId);
    if (!list.some((u) => u.state === "sending" || u.state === "waiting")) removeEventListener("beforeunload", warn);
  }
}
