import { useSyncExternalStore } from "react";
import { VIDEO_BUCKET, checkVideo, saveVideo } from "@/lib/contentVideos";
import { uploadPieces } from "@/lib/videoUpload";

/** Uploads live outside the pages, so you can leave a post and keep working while its video goes up. */
export type Upload = { itemId: string; title: string; file: string; pct: number; state: "sending" | "waiting" | "done" | "failed"; problem?: string };
let list: Upload[] = [];
const subs = new Set<() => void>(), stops = new Map<string, AbortController>();
const set = (id: string, p: Partial<Upload> | null) => { list = p === null ? list.filter((u) => u.itemId !== id) : list.map((u) => (u.itemId === id ? { ...u, ...p } : u)); subs.forEach((f) => f()); };
const warn = (e: BeforeUnloadEvent) => e.preventDefault();
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const useUploads = () => useSyncExternalStore(sub, () => list);
export const stopUpload = (id: string) => { stops.get(id)?.abort(); set(id, null); };
export const UPLOADED = "site99:uploaded";

export async function startUpload(itemId: string, title: string, f: File): Promise<boolean> {
  const ok = checkVideo(f);
  if ("problem" in ok) throw new Error(ok.problem);
  if (list.some((u) => u.itemId === itemId && (u.state === "sending" || u.state === "waiting"))) throw new Error("A video is already going up for this post.");
  list = [...list.filter((u) => u.itemId !== itemId), { itemId, title, file: f.name, pct: 0, state: "sending" }];
  subs.forEach((x) => x());
  const stop = new AbortController(); stops.set(itemId, stop);
  addEventListener("beforeunload", warn);
  try {
    const path = `${itemId}/${crypto.randomUUID()}.${f.name.split(".").pop()?.toLowerCase()}`;
    await uploadPieces({ file: f, bucket: VIDEO_BUCKET, path, type: ok.type, signal: stop.signal, onProgress: (a, b) => set(itemId, { pct: Math.round((a / b) * 100) }), onWaiting: (w) => set(itemId, { state: w ? "waiting" : "sending" }) });
    await saveVideo({ content_item_id: itemId, path, file_name: f.name.slice(0, 200), size_bytes: f.size });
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
