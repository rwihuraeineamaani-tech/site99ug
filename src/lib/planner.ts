import { addDays, type CalendarEntry } from "@/lib/calendarFeed";

/* Easter Sunday, worked out for any year. */
function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1)).toISOString().slice(0, 10);
}
/* Eid follows the moon, so the day is only expected until it is announced. */
function eids(y: number): [string, string][] {
  const out: [string, string][] = [];
  try {
    const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", timeZone: "UTC" });
    if (f.resolvedOptions().calendar !== "islamic-umalqura") return out;
    for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) { const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value])); if ((p.month === "10" && p.day === "1") || (p.month === "12" && p.day === "10")) out.push([new Date(t).toISOString().slice(0, 10), "Eid (expected)"]); }
  } catch { /* An old phone without this calendar simply shows no Eid. */ }
  return out;
}
const years = new Map<number, Map<string, string>>();
/** Uganda's public holidays in a year. */
export function holidays(y: number): Map<string, string> {
  let m = years.get(y);
  if (!m) { const e = easter(y); m = new Map([...eids(y), [`${y}-01-01`, "New Year"], [`${y}-01-26`, "Liberation Day"], [`${y}-02-16`, "Janani Luwum"], [`${y}-03-08`, "Women's Day"], [addDays(e, -2), "Good Friday"], [addDays(e, 1), "Easter Monday"], [`${y}-05-01`, "Labour Day"], [`${y}-06-03`, "Martyrs Day"], [`${y}-06-09`, "Heroes Day"], [`${y}-10-09`, "Independence"], [`${y}-12-25`, "Christmas"], [`${y}-12-26`, "Boxing Day"]] as [string, string][]); years.set(y, m); }
  return m;
}
export const holidayOn = (d: string) => holidays(Number(d.slice(0, 4))).get(d) ?? null;

/** The first day of a month, some months away. */
export function monthFrom(iso: string, n: number): string { const [y, m] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); }
/** The squares of one month from Monday, with nulls before the 1st. */
export function squares(first: string): (string | null)[] {
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7, end = monthFrom(first, 1), out: (string | null)[] = Array(lead).fill(null);
  for (let d = first; d < end; d = addDays(d, 1)) out.push(d);
  return out;
}

/* All dark enough for white writing, and far enough apart to tell neighbours from each other. */
export const COLORS = ["#2541a8", "#b93d14", "#1f6f6b", "#5b1a75", "#3a7a24", "#6f4a26", "#565c69", "#b0195f", "#0b6a9c", "#80620a", "#8c1d1d", "#4d2c91", "#a0307d", "#0f6b3f", "#a3470a", "#3d4a8a"];
/** Each client keeps one colour, in the order clients were added, so a new client never changes another's. */
export const colorsFor = (ids: string[]) => new Map(ids.map((id, i) => [id, COLORS[i % COLORS.length]]));
const SKIP = /^(the|a|an|st\.?|sir|dr\.?|mr\.?|mrs\.?)$/i;
/** "The Rolex Guy Uganda" becomes "Rolex". A full name is always one tap away. */
export function shortName(name: string): string { const w = name.trim().split(/\s+/); const i = w.findIndex((x) => !SKIP.test(x)); return (i < 0 ? name : w[i] + (w[i].length < 3 && w[i + 1] ? ` ${w[i + 1]}` : "")) || name; }

export const ownerOf = (e: CalendarEntry) => e.residentId ?? e.projectId ?? "";
/** A day somebody on the team marked "do not schedule" for the whole day. */
export const keptFree = (l: CalendarEntry[]) => l.filter((e) => (e.kind === "busy" || e.kind === "personal") && e.allDay && e.strictness === "hard" && !!e.userId);
export type Mark = { key: string; text: string; full: string; owner?: string; kind: CalendarEntry["kind"]; n: number };
/** What a small square shows: one mark for each client filmed, then events, then how many posts go out. */
export function marks(l: CalendarEntry[], only: CalendarEntry["kind"] | "all"): { pills: Mark[]; posts: number; other: number } {
  const pills = new Map<string, Mark>(); let posts = 0, other = 0;
  for (const e of l) {
    const pill = e.kind === "shoot" || e.kind === "event" || e.kind === only;
    if (!pill) { if (e.kind === "post") posts++; else if (e.kind === "task" || e.kind === "numbers" || (e.kind === "personal" && !(e.allDay && e.strictness === "hard"))) other++; continue; }
    const name = e.kind === "post" ? e.client ?? e.title : e.title, owner = e.kind === "post" || e.kind === "shoot" ? ownerOf(e) : "", key = `${e.kind}:${owner || e.id}`, was = pills.get(key);
    if (was) was.n++; else pills.set(key, { key, text: owner ? shortName(name) : name, full: name, owner: owner || undefined, kind: e.kind, n: 1 });
  }
  return { pills: [...pills.values()].sort((a, b) => Number(b.kind === "shoot") - Number(a.kind === "shoot")), posts, other };
}
