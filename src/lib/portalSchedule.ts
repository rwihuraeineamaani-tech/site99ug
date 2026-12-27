/** Posting-date helpers for the client portal (Kampala time). */
export type Schedulable = { planned_at: string | null; scheduled_post_at?: string | null; shoot_at?: string | null };

export function postWhen(i: Schedulable): Date | null {
  if (i.scheduled_post_at) return new Date(i.scheduled_post_at);
  /* A planned day that is only the shoot day is not a posting day. */
  if (i.planned_at && i.planned_at.slice(0, 10) !== i.shoot_at?.slice(0, 10)) return new Date(`${i.planned_at}T18:00:00+03:00`);
  return null;
}

export function postLabel(i: Schedulable): string {
  const d = postWhen(i);
  if (!d) return "Date to confirm";
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Kampala" }).format(d);
  const time = i.scheduled_post_at ? `, ${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" }).format(d)}` : "";
  return `${date}${time}`;
}

/** The step in words a client uses. */
export const clientStage = (stage: string, waits = false): { text: string; tone: string } => (["Idea", "Approved", "Crewed"].includes(stage) ? { text: "Being planned", tone: "neutral" } : ["Scheduled", "Shooting"].includes(stage) ? { text: "Being filmed", tone: "blue" } : stage === "Editing" ? { text: "Being edited", tone: "blue" } : stage === "Review" ? (waits ? { text: "Waiting for you", tone: "amber" } : { text: "Final check", tone: "violet" }) : stage === "Handover" ? { text: "Ready to post", tone: "teal" } : ["Posted", "Archived"].includes(stage) ? { text: "Live", tone: "lime" } : { text: "Not going ahead", tone: "stop" });

export function postCountdown(i: Schedulable): string | null {
  const d = postWhen(i);
  if (!d) return null;
  const k = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(x);
  const days = Math.round((Date.parse(k(d)) - Date.parse(k(new Date()))) / 86400000);
  if (days < 0) return "Was due";
  if (days === 0) return "Posts today";
  if (days === 1) return "Posts tomorrow";
  return `Posts in ${days} days`;
}

export const kampalaDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(d);
