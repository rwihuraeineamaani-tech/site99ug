import { readNumber, toByPlatform, totals } from "@/lib/contentMetrics";

export type ViewItem = { posted_at: string | null; platforms: string[] | null; metrics: Record<string, unknown> | null };
export type MonthViews = { month: string; label: string; views: number; posts: number; counted: number };

const kMonth = (d: string | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" }).slice(0, 7);

/** Views recorded on the videos posted in each of the last few months, oldest first. */
export function viewsByMonth(items: ViewItem[], now = new Date(), months = 6): MonthViews[] {
  const [y, m] = kMonth(now).split("-").map(Number);
  const out = Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (months - 1 - i), 1));
    return { month: d.toISOString().slice(0, 7), label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }), views: 0, posts: 0, counted: 0 };
  });
  for (const it of items) {
    if (!it.posted_at) continue;
    const row = out.find((r) => r.month === kMonth(it.posted_at as string));
    if (!row) continue;
    row.posts++;
    const v = readNumber(totals(toByPlatform(it.metrics, it.platforms ?? [])).views) ?? readNumber(String((it.metrics ?? {}).views ?? ""));
    if (v != null) { row.views += v; row.counted++; }
  }
  return out;
}

/** How far through the month we are, in Kampala. */
export function monthDays(now = new Date()) {
  const [y, m, d] = now.toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" }).split("-").map(Number);
  return { gone: d, total: new Date(Date.UTC(y, m, 0)).getUTCDate() };
}
