import { supabase } from "@/integrations/supabase/client";
import { viewsByMonth } from "@/lib/clientViews";
import { clientStage, kampalaDay, postWhen } from "@/lib/portalSchedule";
import type { ReviewFields } from "@/lib/postReview";
import { readNumber, toByPlatform, totals } from "@/lib/contentMetrics";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** Every part of the client app the team can switch off. */
export type Part = "cal" | "caption" | "results" | "saying" | "plans" | "shoots" | "ideas" | "money" | "files" | "names" | "crew" | "history";
/** What a new client starts with. The database keeps the same list. */
export const START_HIDDEN: Part[] = ["saying", "names", "history"];
export type Person = { id: string; name: string; owner: boolean; posts: boolean; approve: boolean; money: boolean; joined: boolean; me: boolean };
export type AlertKey = "yes" | "live" | "shoot" | "month" | "money";
export type ClientInfo = {
  id: string; name: string; hidden: Part[]; approves: boolean; approval: "any" | "all"; contact: string | null;
  me: { id: string; owner: boolean; posts: boolean; approve: boolean; money: boolean; alerts_off: AlertKey[] } | null; people: Person[];
  /** False until the database can hold the switches. The app then works with what it always had. */
  ready: boolean;
};
export type Post = ReviewFields & {
  id: string; title: string; stage: string; content_type: string; platforms: string[] | null; posted_at: string | null; posted_links: string[] | null; cancelled_at: string | null; cancelled_reason: string | null;
  shoot_at: string | null; source: string | null; metrics: Record<string, unknown> | null; client_reviewed_at: string | null; created_at: string;
  file: { id: string; path: string; pages: string[] | null } | null; votes: string[]; i_voted: boolean; makers: { name: string; job: string }[];
};
const missing = (e: { code?: string } | null) => !!e && ["42883", "PGRST202", "42P01", "PGRST205"].includes(e.code ?? "");

export async function loadClient(id: string): Promise<ClientInfo | null> {
  const { data, error } = await db.rpc("client_app", { _resident: id });
  if (!error) return data ? ({ ...data, ready: true } as ClientInfo) : null;
  if (!missing(error)) throw new Error(error.message);
  const r = await supabase.from("residents").select("id, name, client_approves_content").eq("id", id).maybeSingle();
  const row = r.data as { id: string; name: string; client_approves_content?: boolean } | null;
  return row && { id: row.id, name: row.name, hidden: [...START_HIDDEN], approves: !!row.client_approves_content, approval: "any", contact: null, me: null, people: [], ready: false };
}

/** The posts a client may see. The team's own notes never come with them. */
export async function loadPosts(id: string): Promise<Post[]> {
  const { data, error } = await db.rpc("client_posts", { _resident: id });
  if (!error) return ((data ?? []) as Post[]).map(tidy);
  if (!missing(error)) throw new Error(error.message);
  const c = await db.from("content_items").select("id, title, stage, content_type, platforms, planned_at, scheduled_post_at, shoot_at, posted_at, posted_links, cancelled_at, cancelled_reason, source, metrics, caption_suggestions, client_caption, collab_handle, collab_url, collab_status, tags, post_window_start, post_window_end, client_review_state, client_review_note, client_reviewed_at, edit_file_url, created_at").eq("resident_id", id);
  if (c.error) throw new Error(c.error.message);
  const rows = (c.data as Post[]).filter((p) => p.stage !== "Idea" && p.stage !== "Rejected" && !(p.stage === "Archived" && !p.posted_at));
  const done = rows.filter((p) => ["Review", "Handover", "Posted", "Archived"].includes(p.stage)).map((p) => p.id);
  const v = done.length ? await db.from("content_videos").select("id, content_item_id, path, pages").in("content_item_id", done).is("replaced_at", null).is("deleted_at", null) : { data: [] };
  const files = new Map(((v.data ?? []) as { id: string; content_item_id: string; path: string; pages: string[] | null }[]).map((f) => [f.content_item_id, f]));
  return rows.map((p) => tidy({ ...p, file: files.get(p.id) ?? null, votes: [], i_voted: false, makers: [] }));
}
const tidy = (p: Post): Post => ({ ...p, platforms: p.platforms ?? [], votes: p.votes ?? [], makers: p.makers ?? [], file: p.file ?? null });

export type Look = { text: string; tone: "red" | "green" | "amber" | "blue" | "grey" };
export const waits = (p: Post, c: Pick<ClientInfo, "approves" | "me">) => c.approves && (c.me?.approve ?? true) && p.stage === "Review" && !p.posted_at && !p.cancelled_at && p.client_review_state !== "approved" && p.client_review_state !== "changes" && !p.i_voted;
/** Where a post is, in the few words a client needs. */
export function look(p: Post, c: Pick<ClientInfo, "approves" | "me">): Look {
  if (p.posted_at) return { text: "Live", tone: "green" };
  if (p.cancelled_at) return { text: "Cancelled", tone: "grey" };
  if (waits(p, c)) return { text: "Needs you", tone: "red" };
  if (p.client_review_state === "changes") return { text: "Changing", tone: "amber" };
  if (p.stage === "Handover") return { text: "Ready", tone: "green" };
  if (p.stage === "Review") return p.i_voted ? { text: "Waiting for your side", tone: "blue" } : { text: "Being checked", tone: "blue" };
  return { text: clientStage(p.stage).text, tone: ["Scheduled", "Shooting", "Editing"].includes(p.stage) ? "blue" : "grey" };
}
export const TONE: Record<Look["tone"], { bg: string; fg: string; dot: string }> = {
  red: { bg: "#fbdcd9", fg: "#98201a", dot: "#e5483c" }, green: { bg: "#dff1e3", fg: "#1a5a2e", dot: "#2f8a4b" }, amber: { bg: "#fbe6c0", fg: "#6b4200", dot: "#c98a12" },
  blue: { bg: "#dfe9fb", fg: "#1d4690", dot: "#7b8090" }, grey: { bg: "#ececf0", fg: "#4b4d5a", dot: "#b6b8c2" },
};

const K = { timeZone: "Africa/Kampala" } as const;
export const dayOf = (p: Post): string | null => { const w = p.posted_at ? new Date(p.posted_at) : postWhen(p as never); return w ? kampalaDay(w) : null; };
export const timeOf = (p: Post) => (p.scheduled_post_at && !p.posted_at ? new Date(p.scheduled_post_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...K }) : "");
export const longDay = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...o }).replace(",", "").replace("Sept ", "Sep ");
/** "Tuesday at 18:00" inside the coming week, "Tuesday 19 January" after it. */
export function whenOf(p: Post, today = kampalaDay(new Date())): string {
  const d = dayOf(p); if (!d) return "Day to be confirmed";
  const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5), t = timeOf(p);
  const name = n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : n > 1 && n < 7 ? longDay(d, { weekday: "long" }) : longDay(d, { weekday: "short", day: "numeric", month: "short", ...(d.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) });
  return t ? `${name} at ${t}` : name;
}
export const appsOf = (p: Post) => { const l = p.platforms ?? []; return l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l[0] ?? ""; };
export const isVideo = (p: Post) => (p.file ? !/\.(jpe?g|png|webp|heic|heif|pdf)$/i.test(p.file.path) : !/poster|photo|graphic|flyer|carousel|still|banner|design/i.test(p.content_type ?? ""));

/** Waiting first, then what goes out soonest. */
export function sortHome(posts: Post[], c: ClientInfo, today = kampalaDay(new Date())) {
  const at = (p: Post) => dayOf(p) ?? "9999";
  const need = posts.filter((p) => waits(p, c)).sort((a, b) => at(a).localeCompare(at(b)));
  const next = posts.filter((p) => !p.posted_at && !p.cancelled_at && dayOf(p) && (dayOf(p) as string) >= today).sort((a, b) => at(a).localeCompare(at(b)) || timeOf(a).localeCompare(timeOf(b)));
  const live = posts.filter((p) => p.posted_at).sort((a, b) => (b.posted_at as string).localeCompare(a.posted_at as string));
  return { need, next, live };
}

export const num = (v: number) => v.toLocaleString("en-GB");
export const viewsOf = (p: Post) => readNumber(totals(toByPlatform(p.metrics, p.platforms ?? [])).views) ?? readNumber(String((p.metrics ?? {}).views ?? ""));
const other = (p: Post, k: "likes" | "shares") => readNumber((totals(toByPlatform(p.metrics, p.platforms ?? [])) as Record<string, string | undefined>)[k] ?? "") ?? readNumber(String((p.metrics ?? {})[k] ?? ""));
export function numbersLine(p: Post) {
  const say = (n: number | null, one: string) => (n ? `${num(n)} ${n === 1 ? one : `${one}s`}` : null);
  return [say(viewsOf(p), "view"), say(other(p, "likes"), "like"), say(other(p, "shares"), "share")].filter(Boolean).join(", ") || "Numbers come about ten days after it goes out";
}
const three = <T extends { label: string }>(m: T): T => ({ ...m, label: m.label.slice(0, 3) });
/** "09:00" is said "9:00". */
export const hour = (t: string) => t.slice(0, 5).replace(/^0/, "");
/** The newest month with numbers in it, next to the one before. A month that has just begun has nothing to say yet. */
export function results(posts: Post[], now = new Date()) {
  const all = viewsByMonth(posts as never, now, 6), at = all.map((m) => m.counted > 0).lastIndexOf(true);
  const long = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  if (at < 0) return { any: false as const, bars: all.slice(-5).map(three) };
  const m = all[at], was = at > 0 && all[at - 1].counted ? all[at - 1] : null, best = posts.filter((p) => p.posted_at && viewsOf(p)).sort((a, b) => (viewsOf(b) as number) - (viewsOf(a) as number));
  const inMonth = best.filter((p) => dayOf(p)?.slice(0, 7) === m.month);
  const diff = was ? m.views - was.views : 0;
  const bars = all.slice(Math.max(0, at - 4), at + 1).map(three);
  return { any: true as const, month: m.month, name: long(m.month), views: m.views, up: diff >= 0, change: was ? (diff === 0 ? `The same as ${long(was.month)}` : `${num(Math.abs(diff))} ${diff > 0 ? "more" : "fewer"} than ${long(was.month)}`) : "", bars, best: inMonth[0] ?? best[0] ?? null };
}

export type Saying = { id: string; body: string; platform: string; kind: string; found_on: string; done: boolean; title: string };
export type Step = { at: string; who: string; what: string };
export type SharedPlan = { id: string; kind: "board" | "plan"; title: string; starts_on: string; ends_on: string; status: "sent" | "changes" | "approved"; version: number | null; note: string | null; files: { name: string; path: string; type?: string; size?: number }[]; link: string | null };
const list = (fn: string) => async <T,>(args: Record<string, unknown>): Promise<T[]> => { const { data, error } = await db.rpc(fn, args); if (error) { if (missing(error)) return []; throw new Error(error.message); } return (data ?? []) as T[]; };
export const loadSayings = (id: string) => list("client_sayings")<Saying>({ _resident: id });
export const loadPlansFor = (id: string) => list("client_plans")<SharedPlan>({ _resident: id });
export const loadSteps = (id: string) => list("client_history")<Step>({ _id: id });

/** One call that changes something. Throws words a person can read. */
export async function tell(fn: string, args: Record<string, unknown>) { const { error } = await db.rpc(fn, args); if (error) throw new Error(missing(error) ? "This is switched on soon. Use the chat for now." : error.message); }
export async function answer(p: Post, a: { caption: string | null; collab: boolean | null; rejected: string[]; decision: "approved" | "changes" | "pending"; note: string }) {
  await tell("client_review_content", { _id: p.id, _caption: a.caption, _collab_ok: a.collab, _rejected_tags: a.rejected, _decision: a.decision, _note: a.note });
}

/** A short title and the link, taken out of what somebody typed. */
export function ideaParts(text: string) {
  const link = text.match(/https?:\/\/\S+/)?.[0] ?? null, words = text.replace(/https?:\/\/\S+/g, " ").replace(/\s+/g, " ").trim();
  const first = words.split(/(?<=[.!?])\s/)[0] || words, title = (first.length > 80 ? `${first.slice(0, 77).replace(/\s\S*$/, "")}…` : first).replace(/[.]$/, "");
  return { title: title || (link ? "A link you liked" : ""), body: words && words !== title ? words : null, link };
}
