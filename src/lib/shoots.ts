/** The one set of rules for shoot days and the kit on them. No screen works these out for itself. */
import { wayOf } from "@/lib/making";
import { refCode } from "@/lib/contentFlow";
import type { Outcome } from "@/lib/clientMoney";
import type { Tone } from "@/lib/studio";

export type ShootDay = {
  id: string; resident_id: string | null; project_id: string | null; status: string; shoot_date: string | null; call_time: string | null; location: string | null; notes: string | null;
  brief_sent_at: string | null; budget_ugx: number | null; budget_note: string | null; confirmed_at: string | null; created_by: string | null;
};
export type Shot = { id: string; shoot_day_id: string; content_id: string; outcome: Outcome; outcome_note: string | null; footage_where: string | null; outcome_at: string | null };
/** serial_no, condition, value_ugx and photo_path are only there once their columns exist. */
export type Gear = { id: string; name: string; category: string; quantity: number; notes: string | null; active: boolean; serial_no?: string | null; condition?: string | null; value_ugx?: number | null; photo_path?: string | null };
/** out_at and back_at are only there once their columns exist. */
export type GearBooking = { id: string; shoot_day_id: string; equipment_id: string; qty: number; out_at?: string | null; out_by?: string | null; back_at?: string | null; back_by?: string | null; back_note?: string | null };

export const GEAR_KINDS = [["camera", "Cameras"], ["lens", "Lenses"], ["lighting", "Lights"], ["audio", "Sound"], ["grip", "Stands and grip"], ["other", "Other"]] as const;
export const kindLabel = (k: string) => GEAR_KINDS.find((x) => x[0] === k)?.[1] ?? "Other";
export const CONDITIONS = [["good", "Works well"], ["repair", "Needs repair"], ["broken", "Broken"]] as const;

const plus = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const spanDays = (from: string, n: number) => Array.from({ length: n }, (_, i) => plus(from, i));
export const gap = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
export const closed = (d: Pick<ShootDay, "status">) => d.status === "done" || d.status === "cancelled";
export const callAt = (d: Pick<ShootDay, "call_time">) => d.call_time?.slice(0, 5) ?? null;

export type Place = "now" | "week" | "later" | "plan" | "past";
/** Where a day sits in the list. A day whose date has gone by without being wrapped stays on top. */
export function placeOf(d: ShootDay, today: string): Place {
  if (closed(d)) return "past";
  /* Months of planned days would bury what needs work now, so far ones wait under Later. */
  if (d.status === "draft") return d.shoot_date && gap(today, d.shoot_date) > 21 ? "later" : "plan";
  if (d.status === "shooting" || !d.shoot_date || d.shoot_date <= today) return "now";
  return gap(today, d.shoot_date) <= 7 ? "week" : "later";
}
export function dayStatus(d: ShootDay, today: string): { text: string; tone: Tone } {
  if (d.status === "done") return { text: "Wrapped", tone: "teal" };
  if (d.status === "cancelled") return { text: "Called off", tone: "stop" };
  if (d.status === "draft") return { text: d.shoot_date ? "Not confirmed" : "Needs a date", tone: "amber" };
  if (d.shoot_date && d.shoot_date < today) return { text: "Not wrapped yet", tone: "stop" };
  if (d.status === "shooting") return { text: "On set now", tone: "lime" };
  return d.shoot_date === today ? { text: "Today", tone: "lime" } : { text: "Confirmed", tone: "teal" };
}

export type Check = { key: "date" | "time" | "place" | "shots" | "crew" | "kit" | "brief"; label: string; ok: boolean };
/** What a good call sheet has. Only a date and one shot are needed to confirm; the database holds to those two. */
export const checks = (d: ShootDay, shots: number, crew: number, empty: number, kit: number): Check[] => [
  { key: "date", label: "Date", ok: !!d.shoot_date }, { key: "time", label: "Call time", ok: !!d.call_time }, { key: "place", label: "Place", ok: !!d.location?.trim() },
  { key: "shots", label: "Shots", ok: shots > 0 }, { key: "crew", label: empty ? "Crew, jobs still open" : "Crew", ok: crew > 0 && !empty }, { key: "kit", label: "Kit", ok: kit > 0 }, { key: "brief", label: "Brief", ok: !!d.brief_sent_at },
];

export type Hand = { user: string | null; name: string; jobs: string[]; shots: number };
/** The crew of a day, each person once, with every job they do and on how many shots. */
export function crewOfDay(rows: { content_id: string; role: string; user_id: string | null; note: string | null }[], ids: string[], name: (id: string) => string): { people: Hand[]; open: string[] } {
  const map = new Map<string, Hand & { on: Set<string> }>(), open = new Set<string>();
  rows.filter((r) => ids.includes(r.content_id)).forEach((r) => {
    const job = r.role.replace(/^Other: ?/, ""), key = r.user_id ?? r.note?.trim();
    if (!key) return void open.add(job);
    const h = map.get(key) ?? { user: r.user_id, name: r.user_id ? name(r.user_id) : key, jobs: [], shots: 0, on: new Set<string>() };
    if (!h.jobs.includes(job)) h.jobs.push(job);
    h.on.add(r.content_id); h.shots = h.on.size; map.set(key, h);
  });
  return { people: [...map.values()].map(({ on, ...h }) => { void on; return h; }).sort((a, b) => b.shots - a.shots || a.name.localeCompare(b.name)), open: [...open] };
}

/* ---------- kit ---------- */
/** Bookings that hold a piece of kit on one date. The same rule as the database: only confirmed days and days being shot hold it. */
export const holding = (gearId: string, date: string, books: GearBooking[], days: ShootDay[], except?: string) =>
  books.filter((b) => b.equipment_id === gearId && b.shoot_day_id !== except).map((b) => ({ b, d: days.find((x) => x.id === b.shoot_day_id) })).filter((x): x is { b: GearBooking; d: ShootDay } => !!x.d && x.d.shoot_date === date && ["confirmed", "shooting"].includes(x.d.status));
export const freeOn = (g: Gear, date: string | null, books: GearBooking[], days: ShootDay[], except?: string) => Math.max(0, g.quantity - (date ? holding(g.id, date, books, days, except).reduce((a, x) => a + x.b.qty, 0) : 0));
/** Taken out and not brought back, whatever the date says. */
export const stillOut = (gearId: string, books: GearBooking[]) => books.filter((b) => b.equipment_id === gearId && b.out_at && !b.back_at);

export function gearStatus(g: Gear, books: GearBooking[], days: ShootDay[], today: string, owner: (d: ShootDay) => string): { text: string; tone: Tone; sort: number } {
  if (!g.active) return { text: "Retired", tone: "neutral", sort: 5 };
  if (g.condition === "broken") return { text: "Broken", tone: "stop", sort: 0 };
  const out = stillOut(g.id, books), od = out.map((b) => days.find((d) => d.id === b.shoot_day_id)).find(Boolean);
  if (out.length) return od?.shoot_date && od.shoot_date < today ? { text: `Not back from ${owner(od)}`, tone: "stop", sort: 0 } : { text: od ? `Out with ${owner(od)}` : "Out", tone: "amber", sort: 1 };
  if (g.condition === "repair") return { text: "Needs repair", tone: "amber", sort: 1 };
  const now = holding(g.id, today, books, days);
  if (now.length) return { text: `On ${owner(now[0].d)} today`, tone: "lime", sort: 2 };
  return { text: "In the studio", tone: "teal", sort: 3 };
}
/** Every shoot a piece of kit was or will be on, newest first. */
export const gearLog = (gearId: string, books: GearBooking[], days: ShootDay[]) =>
  books.filter((b) => b.equipment_id === gearId).map((b) => ({ b, d: days.find((x) => x.id === b.shoot_day_id) })).filter((x): x is { b: GearBooking; d: ShootDay } => !!x.d).sort((a, b) => (b.d.shoot_date ?? "9999").localeCompare(a.d.shoot_date ?? "9999"));

/* ---------- the brief ---------- */
export function briefText(d: ShootDay, owner: string, shots: { ref_no: number; title: string; content_type: string; crew: string[] }[], kit: string[]): string {
  const l = [`SHOOT DAY, ${owner}`, `Date: ${d.shoot_date ? new Date(`${d.shoot_date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "to be set"}`, `Call time: ${callAt(d) ?? "to be set"}`, `Place: ${d.location ?? "to be set"}`];
  if (d.notes) l.push("", d.notes);
  l.push("", "What we are shooting:");
  shots.forEach((s, i) => { l.push(`${i + 1}. ${s.title} (${refCode(s.ref_no)}, ${s.content_type.toLowerCase()})`); if (s.crew.length) l.push(`   ${s.crew.join(", ")}`); });
  if (kit.length) l.push("", `Kit: ${kit.join(", ")}`);
  return l.join("\n");
}
export const mapLink = (place: string) => (/^https?:\/\//.test(place.trim()) ? place.trim() : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.trim())}`);

/** Clients with approved posts that no shoot day has picked up. */
export function toFilm<T extends { id: string; stage: string; resident_id: string | null; project_id: string | null; cancelled_at?: string | null; content_type: string }>(items: T[], taken: Set<string>): { owner: string; items: T[] }[] {
  const m = new Map<string, T[]>();
  items.filter((i) => ["Approved", "Crewed"].includes(i.stage) && !i.cancelled_at && !taken.has(i.id) && wayOf(i.content_type).shoot && !/strategy|campaign/i.test(i.content_type) && (i.resident_id || i.project_id)).forEach((i) => { const k = i.resident_id ? `r:${i.resident_id}` : `p:${i.project_id}`; m.set(k, [...(m.get(k) ?? []), i]); });
  return [...m].map(([owner, l]) => ({ owner, items: l })).sort((a, b) => b.items.length - a.items.length);
}
