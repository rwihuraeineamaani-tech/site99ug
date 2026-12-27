/** Sorting, filtering and picking rows. The content calendar and the cashbook share these, so they behave the same. */
export type Sort = { id: string; down: boolean } | null;
export type Filters = Record<string, string[]>;
type Get<T> = (row: T, col: string) => string;

const asNumber = (v: string) => { const t = v.replace(/[,%\s]/g, ""); return t !== "" && /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
/** Keeps the rows that match every column filter. An empty list means the column is not filtered. */
export const sift = <T,>(rows: T[], f: Filters, get: Get<T>) => { const on = Object.entries(f).filter(([, l]) => l.length); return on.length ? rows.filter((r) => on.every(([c, l]) => l.includes(get(r, c)))) : rows; };
/** Orders rows by one column. Numbers go by size, words by letter, and empty cells always go last. */
export function arrange<T>(rows: T[], sort: Sort, get: Get<T>): T[] {
  if (!sort) return rows;
  return rows.map((r, i) => ({ r, i, v: get(r, sort.id).trim() })).sort((a, b) => {
    if (!a.v || !b.v) return a.v ? -1 : b.v ? 1 : a.i - b.i;
    const x = asNumber(a.v), y = asNumber(b.v), d = x !== null && y !== null ? x - y : a.v.localeCompare(b.v, "en", { sensitivity: "base", numeric: true });
    return (sort.down ? -d : d) || a.i - b.i;
  }).map((x) => x.r);
}
/** The different values in a column and how many rows have each. */
export function choices<T>(rows: T[], col: string, get: Get<T>): { v: string; n: number }[] {
  const m = new Map<string, number>(); rows.forEach((r) => { const v = get(r, col); m.set(v, (m.get(v) ?? 0) + 1); });
  return arrange([...m].map(([v, n]) => ({ v, n })), { id: "v", down: false }, (r) => r.v);
}
/** Rows picked by their numbers: a click picks one, Ctrl adds or removes one, Shift picks everything between. */
export function pickRows(ids: string[], now: string[], last: string | null, id: string, key: { shift: boolean; ctrl: boolean }): string[] {
  if (key.shift && last && ids.includes(last)) { const [a, b] = [ids.indexOf(last), ids.indexOf(id)].sort((x, y) => x - y); return [...new Set([...(key.ctrl ? now : []), ...ids.slice(a, b + 1)])]; }
  if (key.ctrl) return now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  return now.length === 1 && now[0] === id ? [] : [id];
}
export function tally(values: string[]): { n: number; sum: number; avg: number } | null {
  const l = values.map(asNumber).filter((x): x is number => x !== null); if (!l.length) return null;
  const sum = l.reduce((a, b) => a + b, 0); return { n: l.length, sum, avg: sum / l.length };
}
/** Monday-first weeks that cover a month, as yyyy-mm-dd. */
export function weeksOf(month: string): string[][] {
  const [y, m] = month.split("-").map(Number), first = new Date(Date.UTC(y, m - 1, 1)), lead = (first.getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(Date.UTC(y, m - 1, 1 - lead + w * 7 + d)).toISOString().slice(0, 10)));
}
export const plusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** The dates of something that repeats, not counting the first one. */
export const repeatDates = (from: string, every: number, times: number) => Array.from({ length: times }, (_, i) => plusDays(from, every * (i + 1)));
