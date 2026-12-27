/** Rules for talent, their bookings and their agreements, shared by every talent screen. */
import type { Tone } from "@/lib/studio";

export type Handle = { platform: string; handle: string; followers: number };
/** photo_path is only there once its column exists. */
export type Talent = { id: string; name: string; kind: string; category: string | null; phone: string | null; email: string | null; handles: Handle[]; followers_total: number; day_rate_ugx: number; notes: string | null; active: boolean; photo_path?: string | null };
export type TLogin = { id: string; talent_id: string; user_id: string | null; email: string };
export type Booking = { id: string; talent_id: string; resident_id: string | null; campaign_id: string | null; shoot_day_id: string | null; booked_on: string; fee_ugx: number; status: string; brief: string | null; paid_at?: string | null };
export type Agreement = { id: string; talent_id: string; title: string; usage_terms: string | null; territory: string | null; starts_on: string | null; ends_on: string | null; status: string };
export type Campaign = { id: string; name: string; resident_id: string | null; objective: string | null; budget_ugx: number; starts_on: string | null; ends_on: string | null; platforms: string[]; status: string };
export type CT = { id: string; campaign_id: string; talent_id: string; fee_ugx: number; posts: number };
export type Result = { id: string; campaign_id: string; talent_id: string | null; platform: string | null; reach: number; impressions: number; engagements: number; clicks: number; conversions: number; revenue_ugx: number; recorded_on: string };
export type Forecast = { id: string; campaign_id: string | null; name: string; inputs: Record<string, unknown>; outputs: { reach?: number; engagements?: number; cost?: number }; created_at: string };
export type Res = { id: string; name: string };
export type Shoot = { id: string; resident_id: string | null; project_id: string | null; shoot_date: string | null; status: string };
export type Project = { id: string; title: string };
export type Save = (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => Promise<boolean>;

export const num = (v: string) => Math.max(0, Number(v.replace(/[^\d.]/g, "")) || 0);
export const PLACES = ["instagram", "tiktok", "youtube", "facebook", "x"] as const;
export const placeName = (p: string) => ({ instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", x: "X" })[p.toLowerCase()] ?? p;
const clean = (h: string) => h.trim().replace(/^@/, "");
export function handleLink(h: Handle): string {
  if (/^https?:\/\//.test(h.handle)) return h.handle;
  const n = encodeURIComponent(clean(h.handle));
  return ({ instagram: `https://www.instagram.com/${n}`, tiktok: `https://www.tiktok.com/@${n}`, youtube: `https://www.youtube.com/@${n}`, facebook: `https://www.facebook.com/${n}`, x: `https://x.com/${n}` } as Record<string, string>)[h.platform.toLowerCase()] ?? `https://www.google.com/search?q=${n}`;
}
/** 12,400 becomes 12.4K, so followers fit on a card. */
export const short = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K` : n.toLocaleString("en-GB"));
/** Ugandan numbers start with 0. WhatsApp wants the country code. */
export const waNumber = (p: string | null) => { const d = (p ?? "").replace(/\D/g, ""); return d.length < 9 ? null : d.startsWith("0") ? `256${d.slice(1)}` : d; };

export const isOn = (b: Booking) => ["requested", "confirmed"].includes(b.status);
/** Bookings that would clash with a new one on the same day. */
export const clashes = (list: Booking[], talent: string, day: string, except?: string) => list.filter((b) => b.talent_id === talent && b.booked_on === day && isOn(b) && b.id !== except);
export const nextOf = (list: Booking[], talent: string, today: string) => list.filter((b) => b.talent_id === talent && isOn(b) && b.booked_on >= today).sort((a, b) => a.booked_on.localeCompare(b.booked_on))[0] ?? null;
export const owedTo = (list: Booking[], talent?: string) => list.filter((b) => (!talent || b.talent_id === talent) && ["confirmed", "done"].includes(b.status)).reduce((a, b) => a + b.fee_ugx, 0);
export const bookingTag = (b: Booking, today: string): { text: string; tone: Tone } =>
  b.status === "requested" ? { text: "To confirm", tone: "amber" } : b.status === "confirmed" ? (b.booked_on < today ? { text: "Did it happen?", tone: "stop" } : { text: "Confirmed", tone: "teal" }) : b.status === "done" ? { text: "Waiting for pay", tone: "blue" } : b.status === "paid" ? { text: "Paid", tone: "lime" } : { text: "Cancelled", tone: "neutral" };
export const daysLeft = (d: string, today: string) => Math.round((Date.parse(`${d.slice(0, 10)}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
export function agreementTag(a: Agreement, today: string): { text: string; tone: Tone } {
  if (a.status !== "signed") return a.status === "draft" ? { text: "Not signed", tone: "amber" } : { text: a.status === "ended" ? "Ended" : "Cancelled", tone: "neutral" };
  if (!a.ends_on) return { text: "Signed", tone: "teal" };
  const n = daysLeft(a.ends_on, today);
  return n < 0 ? { text: "Use has ended", tone: "stop" } : n <= 45 ? { text: n === 0 ? "Ends today" : `${n} ${n === 1 ? "day" : "days"} left`, tone: n <= 14 ? "stop" : "amber" } : { text: "Signed", tone: "teal" };
}

/* A booking has no place of its own for a project, so its name is kept as the first line of what they will do. People can read it anywhere the booking shows. */
const PROJECT = /^Project: ([^\n]+)(?:\n([\s\S]*))?$/;
export const projectOf = (b: Pick<Booking, "brief">) => b.brief?.match(PROJECT)?.[1].trim() ?? null;
export const jobOf = (b: Pick<Booking, "brief">) => { const m = b.brief?.match(PROJECT); return (m ? m[2] ?? "" : b.brief ?? "").trim(); };
export const withProject = (title: string | null, job: string) => [title && `Project: ${title.replace(/\s+/g, " ").trim()}`, job.trim()].filter(Boolean).join("\n") || null;

export type Person = { id: string; fee: number };
export type Plan = { people: Person[]; days: string[]; resident: string | null; shoot: string | null; campaign: string | null; project: string | null; job: string };
/** One booking for each person on each day. */
export const bookingRows = (p: Plan) => p.people.flatMap((x) => [...new Set(p.days)].sort().map((d) => ({ talent_id: x.id, resident_id: p.resident, campaign_id: p.campaign, shoot_day_id: p.shoot, booked_on: d, fee_ugx: x.fee, brief: withProject(p.project, p.job) })));
/** Shoot days people can still be booked on, the soonest first and undated ones last. */
export const openShoots = (l: Shoot[], today: string) => l.filter((s) => ["draft", "confirmed", "shooting"].includes(s.status) && (!s.shoot_date || s.shoot_date >= today)).sort((a, b) => (a.shoot_date ?? "9999").localeCompare(b.shoot_date ?? "9999"));
