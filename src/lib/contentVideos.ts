import { supabase } from "@/integrations/supabase/client";

export type ContentVideo = {
  id: string;
  content_item_id: string;
  path: string;
  file_name: string;
  size_bytes: number;
  version: number;
  created_at: string;
  replaced_at: string | null;
  deleted_at: string | null;
  /** The other slides, after the first one in `path`. */
  pages?: string[] | null;
};
export const slidesOf = (v: Pick<ContentVideo, "path" | "pages">) => [v.path, ...(v.pages ?? [])];
export type VideoComment = { id: string; video_id: string; at_seconds: number; body: string; author_id: string; from_client: boolean; done_at: string | null; created_at: string };

export const VIDEO_BUCKET = "content-videos";
export const KEEP_DAYS = 30;
export const MAX_VIDEO_GB = 2;
const PICTURES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", heic: "image/jpeg", heif: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };
export const MAX_SLIDES = 20;
/** True when a stored file is a picture or a PDF, not a video. */
export const isStill = (path: string) => (path.split(".").pop()?.toLowerCase() ?? "") in PICTURES;
const TYPES: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", m4v: "video/x-m4v" };

/** 75.4 becomes 1:15. */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

export const sizeLabel = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);

/** The type we store a video as, or why it cannot be used. */
export function checkVideo(f: { name: string; size: number }): { type: string } | { problem: string } {
  const type = TYPES[f.name.split(".").pop()?.toLowerCase() ?? ""];
  if (!type) return { problem: "Use an MP4 or MOV video." };
  if (!f.size) return { problem: "That file is empty." };
  if (f.size > MAX_VIDEO_GB * 1024 ** 3) return { problem: `That video is over ${MAX_VIDEO_GB} GB. Export a smaller one.` };
  return { type };
}

/** The type we store a picture as, or why it cannot be used. */
export function checkPicture(f: { name: string; size: number }): { type: string } | { problem: string } {
  const type = PICTURES[f.name.split(".").pop()?.toLowerCase() ?? ""];
  if (!type) return { problem: `${f.name}: use a JPG, PNG, HEIC, WebP or PDF.` };
  if (!f.size) return { problem: `${f.name} is empty.` };
  if (f.size > 50 * 1024 ** 2) return { problem: `${f.name} is over 50 MB. Export a smaller one.` };
  return { type };
}

/** The day the system deletes the video, once it has been posted. */
export function deleteDay(postedAt: string | null | undefined) {
  return postedAt ? new Date(Date.parse(postedAt) + KEEP_DAYS * 864e5) : null;
}

// The tables arrive with migration 0032, so the generated types do not know them yet.
const table = (name: "content_videos" | "content_video_comments") => supabase.from(name as never) as unknown as ReturnType<typeof supabase.from>;

/** Null means the video part of the database is not switched on yet. */
export async function loadVideos(itemId: string): Promise<ContentVideo[] | null> {
  const { data, error } = await table("content_videos").select("*").eq("content_item_id" as never, itemId as never).order("version" as never, { ascending: false });
  if (error) {
    if (["42P01", "PGRST205"].includes(error.code)) return null;
    throw new Error(error.message);
  }
  return (data as unknown as ContentVideo[]) ?? [];
}
export async function saveVideo(v: { content_item_id: string; path: string; file_name: string; size_bytes: number; pages?: string[] }) {
  const { error } = await table("content_videos").insert(v as never);
  if (error) throw new Error(error.message);
}
export async function loadComments(videoIds: string[]): Promise<VideoComment[]> {
  if (!videoIds.length) return [];
  const { data, error } = await table("content_video_comments").select("*").in("video_id" as never, videoIds as never).order("at_seconds" as never);
  if (error) throw new Error(error.message);
  return ((data as unknown as VideoComment[]) ?? []).map((c) => ({ ...c, at_seconds: Number(c.at_seconds) }));
}
export async function addComment(videoId: string, at: number, body: string) {
  const { error } = await table("content_video_comments").insert({ video_id: videoId, at_seconds: Math.round(at * 10) / 10, body } as never);
  if (error) throw new Error(error.message);
}
export async function tickComment(id: string, done: boolean) {
  const { data, error } = await table("content_video_comments").update({ done_at: done ? new Date().toISOString() : null } as never).eq("id" as never, id as never).select("id");
  if (error || !data?.length) throw new Error(error?.message ?? "That did not save.");
}
/** Saves every file of a post to this device, one after the other. */
export async function saveFiles(v: Pick<ContentVideo, "path" | "pages">, title: string) {
  const all = slidesOf(v), name = title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 80) || "Site 99";
  for (const [n, p] of all.entries()) {
    const url = await videoLink(p, `${name}${all.length > 1 ? ` ${n + 1}` : ""}.${p.split(".").pop()}`), a = document.createElement("a");
    a.href = url; a.download = ""; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
    if (n < all.length - 1) await new Promise((ok) => setTimeout(ok, 700));
  }
}
export async function videoLink(path: string, download?: string) {
  const { data, error } = await supabase.storage.from(VIDEO_BUCKET).createSignedUrl(path, 3 * 3600, download ? { download } : undefined);
  if (error || !data) throw new Error(error?.message ?? "The file did not open.");
  return data.signedUrl;
}
