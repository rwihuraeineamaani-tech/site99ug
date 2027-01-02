import { supabase } from "@/integrations/supabase/client";
import { cleanName, fileProblem, storedFile, type ViewDoc } from "@/lib/files";
import { wayOf } from "@/lib/making";
import { monthFrom } from "@/lib/planner";
import type { Tone } from "@/lib/studio";
import { planFields } from "@/lib/studioMoves";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
export type PlanKind = "board" | "plan";
export type PlanStatus = "draft" | "sent" | "changes" | "approved";
export type Targets = { videos?: number; posts?: number; stories?: number; shoots?: number };
export type Plan = {
  id: string; resident_id: string; kind: PlanKind; title: string; starts_on: string; ends_on: string; parent_id: string | null; targets: Targets; version: number;
  status: PlanStatus; status_note: string | null; status_at: string | null; approved_version: number | null; approved_at: string | null; archived_at: string | null; created_by: string | null; created_at: string;
};
export type PlanFile = { name: string; path: string; size: number; type: string };
export type Version = { id: string; plan_id: string; version: number; note: string | null; files: PlanFile[]; link: string | null; created_by: string | null; created_at: string };

export const KIND: Record<PlanKind, string> = { board: "Vision board", plan: "Content plan" };
export const PLAN_BUCKET = "plan-files", PLAN_MAX = 50 * 1024 * 1024, PLAN_FILES = 20;
/** A client we plan for before they sign. The database writes this word itself. */
export const NOT_SIGNED = "Not signed yet";
export const isProspect = (r: { status?: string | null } | null | undefined) => r?.status === NOT_SIGNED;
export const STATUS: Record<PlanStatus, { text: string; tone: Tone }> = { draft: { text: "Draft", tone: "neutral" }, sent: { text: "With the client", tone: "blue" }, changes: { text: "Changes asked", tone: "amber" }, approved: { text: "Client approved", tone: "teal" } };

const D = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
const lastOf = (iso: string) => new Date(Date.parse(`${monthFrom(iso, 1)}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
/** "February 2027", "Feb to Jul 2027", or exact days when the period is not whole months. */
export function periodName(a: string, b: string): string {
  const same = a.slice(0, 4) === b.slice(0, 4);
  if (a.endsWith("-01") && b === lastOf(b)) return a.slice(0, 7) === b.slice(0, 7) ? D(a, { month: "long", year: "numeric" }) : `${D(a, { month: "short", ...(same ? {} : { year: "numeric" }) })} to ${D(b, { month: "short", year: "numeric" })}`;
  return `${D(a, { day: "numeric", month: "short", ...(same ? {} : { year: "numeric" }) })} to ${D(b, { day: "numeric", month: "short", year: "numeric" })}`;
}
/** The first and last day of a period that starts some months from now. */
export const period = (today: string, from: number, months: number): [string, string] => { const a = monthFrom(today, from); return [a, lastOf(monthFrom(a, months - 1))]; };
/** How many months a period covers, never less than one. */
export const monthsIn = (a: string, b: string) => Math.max(1, (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1);
export function timing(p: Pick<Plan, "starts_on" | "ends_on">, today: string): { key: "now" | "next" | "past"; text: string } {
  const n = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), left = (k: number) => `${k} ${k === 1 ? "day" : "days"}`;
  if (p.ends_on < today) return { key: "past", text: "Ended" };
  return p.starts_on > today ? { key: "next", text: `Starts in ${left(n(today, p.starts_on))}` } : { key: "now", text: n(today, p.ends_on) ? `Running, ${left(n(today, p.ends_on))} left` : "Last day" };
}

export type Bucket = "videos" | "posts" | "stories";
/** Which monthly count a post belongs to. */
export const bucketOf = (type: string): Bucket => (/story/i.test(type) ? "stories" : wayOf(type).still ? "posts" : "videos");
/** Everything that counts on a plan: its own, and what was added on the boards under it. */
export const family = (p: Plan, all: Plan[]) => new Set([p.id, ...all.filter((x) => x.parent_id === p.id).map((x) => x.id)]);
export type Line = { key: keyof Targets; label: string; have: number; want: number };
export function progress(p: Plan, all: Plan[], items: { plan_id?: string | null; content_type: string; stage: string; cancelled_at?: string | null }[], days: { plan_id?: string | null; status: string }[]): Line[] {
  const ids = family(p, all), m = monthsIn(p.starts_on, p.ends_on), mine = items.filter((i) => i.plan_id && ids.has(i.plan_id) && i.stage !== "Rejected" && !i.cancelled_at), n = (b: Bucket) => mine.filter((i) => bucketOf(i.content_type) === b).length;
  return ([["videos", "Videos", n("videos")], ["posts", "Posts", n("posts")], ["stories", "Stories", n("stories")], ["shoots", "Shoot days", days.filter((d) => d.plan_id && ids.has(d.plan_id) && d.status !== "cancelled").length]] as const)
    .map(([key, label, have]) => ({ key, label, have, want: (p.targets?.[key] ?? 0) * m }));
}

const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const TYPES: [RegExp, string][] = [[/^(short |vertical )?(videos?|reels?|tiktoks?|shorts?)$/i, "Vertical short-form video"], [/^(long videos?|youtube|podcasts?|interviews?)$/i, "Long-form video"], [/^(posters?|posts?|still( posts?)?|graphics?|designs?)$/i, "Poster"], [/^carousels?$/i, "Carousel"], [/^(photos?|photo ?sets?|pictures?)$/i, "Photo set"], [/^(stor(y|ies)|story graphics?)$/i, "Story graphic"], [/^(banners?|flyers?)$/i, "Banner or flyer graphic"], [/^(motion( graphics?)?|animations?)$/i, "Motion graphic video"]];
export type Idea = { title: string; type: string; date: string };
/** The day a line starts with, put in the year that falls inside the plan. */
function dated(text: string, from: string, to: string): [string, string] {
  const iso = text.match(/^(\d{4}-\d\d-\d\d)\b/), dm = text.match(/^(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\b,?/i), md = text.match(/^([a-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b,?/i), num = text.match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/);
  const hit = iso ?? dm ?? md ?? num;
  if (!hit) return ["", text];
  const rest = text.slice(hit[0].length).replace(/^[\s:|,.\u2013\u2014-]+/, "");
  if (iso) return [Number.isNaN(Date.parse(iso[1])) ? "" : iso[1], rest];
  const d = Number(dm ? dm[1] : md ? md[2] : num![1]), m = num && !dm && !md ? Number(num[2]) : MON.indexOf((dm ? dm[2] : md![1]).toLowerCase()) + 1;
  if (!m || m > 12 || d < 1 || d > 31) return ["", text];
  for (const y of new Set([from.slice(0, 4), to.slice(0, 4)])) { const s = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, t = new Date(`${s}T12:00:00Z`); if (t.getUTCDate() === d && t.getUTCMonth() === m - 1 && s >= from && s <= to) return [s, rest]; }
  return ["", text];
}
/** Turns a pasted list into ideas, one a line. "5 Feb, Reel: Morning prep" gives the day, the type and the name. */
export function readIdeas(text: string, type: string, from: string, to: string): Idea[] {
  const out: Idea[] = [];
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/\t+/g, " | ").replace(/^[\s|]*(?:[-*\u2022\u25cf\u25aa\u2013\u2014]+|\d{1,3}[.)])\s+/, "").trim(), kind = type, date = "";
    if (!line) continue;
    [date, line] = dated(line, from, to);
    const head = line.match(/^([a-z ]{3,16})(?:\s+\d{1,2})?\s*[:|\u2013\u2014-]\s*(.+)$/i), t = head && TYPES.find(([r]) => r.test(head[1].trim()));
    if (head && t) { kind = t[1]; line = head[2]; }
    line = line.replace(/^[\s|:]+|[\s|]+$/g, "").replace(/\s*\|\s*/g, ", ").slice(0, 200);
    if (line) out.push({ title: line, type: kind, date });
  }
  return out;
}

const must = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
export async function loadPlans(): Promise<Plan[]> { return must(await db.from("content_plans").select("*").order("starts_on", { ascending: false }).limit(1000)) ?? []; }
export async function loadVersions(planId: string): Promise<Version[]> { return must(await db.from("content_plan_versions").select("*").eq("plan_id", planId).order("version", { ascending: false })) ?? []; }
export const planFileProblem = (f: File) => fileProblem(f, PLAN_MAX);
export const planDoc = (f: PlanFile): ViewDoc => ({ title: f.name, filename: f.name, load: () => storedFile(PLAN_BUCKET, f.path) });

/** Uploads the files, then saves them together as the next version. Nothing is saved until every file has arrived. */
export async function addVersion(planId: string, files: File[], note: string, link: string, onStep?: (done: number) => void): Promise<number> {
  const list: PlanFile[] = [];
  for (const f of files) {
    const to: PlanFile = { name: f.name.slice(0, 200), size: f.size, type: f.type || "application/octet-stream", path: `${planId}/${crypto.randomUUID()}-${cleanName(f.name)}` };
    const { error } = await supabase.storage.from(PLAN_BUCKET).upload(to.path, f, { contentType: to.type });
    if (error) throw new Error(`${f.name} did not upload. ${error.message}`);
    list.push(to); onStep?.(list.length);
  }
  return must(await db.rpc("add_plan_version", { _plan: planId, _note: note.trim() || null, _files: list, _link: link.trim() || null }));
}
export const addProspect = async (name: string): Promise<string> => must(await db.rpc("add_prospect", { _name: name }));
export const clientSigned = async (id: string) => must(await db.rpc("client_signed", { _id: id }));
export const makePlan = async (p: Pick<Plan, "resident_id" | "kind" | "title" | "starts_on" | "ends_on" | "parent_id" | "targets">): Promise<string> => (must(await db.from("content_plans").insert(p).select("id").single()) as { id: string }).id;
export async function changePlan(id: string, p: Partial<Pick<Plan, "title" | "starts_on" | "ends_on" | "parent_id" | "targets" | "archived_at">>) { const d = must(await db.from("content_plans").update(p).eq("id", id).select("id")) as unknown[]; if (!d?.length) throw new Error("You cannot change this."); }
export const setStatus = async (id: string, s: PlanStatus, note = "") => must(await db.rpc("set_plan_status", { _plan: id, _status: s, _note: note.trim() || null }));
export const addShoots = async (id: string, days: string[]): Promise<number> => must(await db.rpc("add_plan_shoots", { _plan: id, _days: days }));
export const joinPlan = async (id: string, items: string[]): Promise<number> => must(await db.rpc("join_plan", { _plan: id, _items: items, _shoots: [] }));
export async function addIdeas(p: Plan, ideas: Idea[], userId: string | null) {
  must(await db.from("content_items").insert(ideas.map((i) => ({ title: i.title.trim(), content_type: i.type, ...planFields(i.date, ""), stage: "Idea", resident_id: p.resident_id, plan_id: p.id, added_by: userId, created_by: userId }))).select("id"));
}

/** Months to film in. Work is filmed a month before it goes out, and never in a month that has passed. */
export function filmingMonths(p: Pick<Plan, "starts_on" | "ends_on">, today: string): string[] {
  const now = monthFrom(today, 0), end = monthFrom(p.ends_on, 0), want = monthFrom(p.starts_on, -1), first = want < now ? now : want, last = monthFrom(p.ends_on, -1) < first ? (end < first ? first : end) : monthFrom(p.ends_on, -1), out: string[] = [];
  for (let m = first; m <= last && out.length < 24; m = monthFrom(m, 1)) out.push(m);
  return out;
}
/** Spreads some shoot days over each month, keeping off the days that are taken. */
export function spread(months: string[], each: number, taken: (d: string) => boolean, today: string): string[] {
  const out: string[] = [];
  for (const m of months) {
    const size = Number(lastOf(m).slice(8)), from = m.slice(0, 7) === today.slice(0, 7) ? Number(today.slice(8)) + 1 : 1, span = size - from + 1, got: number[] = [];
    for (let i = 0; i < Math.min(each, span); i++) {
      const aim = from + Math.round((span * (2 * i + 1)) / (2 * each)) - 1;
      const day = Array.from({ length: span }, (_, k) => from + k).sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim) || a - b).find((d) => !got.includes(d) && !taken(`${m.slice(0, 8)}${String(d).padStart(2, "0")}`));
      if (day) got.push(day);
    }
    out.push(...got.sort((a, b) => a - b).map((d) => `${m.slice(0, 8)}${String(d).padStart(2, "0")}`));
  }
  return out;
}
