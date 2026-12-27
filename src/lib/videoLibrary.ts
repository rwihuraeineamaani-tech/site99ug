import { KEEP_DAYS, deleteDay } from "@/lib/contentVideos";

export type VideoState = "signoff" | "client" | "changes" | "ready" | "posted" | "deleted" | "editing";
export type LibraryItem = { stage: string; posted_at: string | null; client_review_state?: string | null; client_approves: boolean };

/** Where a finished video is, read from its post. */
export function videoState(v: { deleted_at: string | null }, i: LibraryItem): VideoState {
  if (v.deleted_at) return "deleted";
  if (i.posted_at) return "posted";
  if (i.client_review_state === "changes") return "changes";
  // The client answers while the post is in Review, the same rule their calendar uses.
  if (i.stage === "Review") return i.client_approves && i.client_review_state !== "approved" ? "client" : "signoff";
  if (["Handover", "Posted"].includes(i.stage)) return "ready";
  return "editing";
}

export const STATE_LABEL: Record<VideoState, string> = {
  signoff: "Waiting for sign-off", client: "Client approval", changes: "Client wants changes", ready: "Ready to post", posted: "Posted", deleted: "Deleted", editing: "Still being made",
};

/** Whole days before the system deletes the file, or null when it has not been posted. */
export function daysLeft(postedAt: string | null, now = new Date()) {
  const d = deleteDay(postedAt);
  return d ? Math.max(0, Math.ceil((d.getTime() - now.getTime()) / 864e5)) : null;
}
export { KEEP_DAYS };
