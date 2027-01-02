import { supabase } from "@/integrations/supabase/client";
import { parsePostLink } from "@/lib/postLinks";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
export const COUNTS = ["views", "likes", "comments", "shares", "saves"] as const;
export type Count = (typeof COUNTS)[number];
export type Numbers = { content_id: string; platform: string; on_date: string } & Record<Count, number | null>;
export type Remark = { id: string; content_id: string; platform: string; author: string; body: string; kind: "question" | "lead" | "complaint" | "praise" | "idea" | "other"; why: string | null; found_on: string; handled_at: string | null; handled_by: string | null };
export type Attention = { what: string; why: string | null; content_id: string | null; done_at?: string | null; done_by?: string | null };
export type Review = { id: string; resident_id: string; on_date: string; headline: string; working: string | null; not_working: string | null; attention: Attention[]; followers: Record<string, number>; missed: string | null; updated_at: string };
export type PerfPost = { id: string; ref_no: number; title: string; resident_id: string; posted_at: string; posted_links: string[] };
export type PerfClient = { id: string; name: string; status: string | null; handler: string | null };

export const REMARK: Record<Remark["kind"], { text: string; tone: "blue" | "lime" | "stop" | "teal" | "violet" | "neutral" }> = { lead: { text: "Wants to buy", tone: "lime" }, question: { text: "Question", tone: "blue" }, complaint: { text: "Complaint", tone: "stop" }, idea: { text: "Idea", tone: "violet" }, praise: { text: "Praise", tone: "teal" }, other: { text: "Worth reading", tone: "neutral" } };
const URGENT: Remark["kind"][] = ["complaint", "lead", "question", "idea", "praise", "other"];
export const sortRemarks = (l: Remark[]) => [...l].sort((a, b) => Number(!!a.handled_at) - Number(!!b.handled_at) || URGENT.indexOf(a.kind) - URGENT.indexOf(b.kind) || b.found_on.localeCompare(a.found_on));

export type Latest = { now: Partial<Record<Count, number>>; /** What was added since the check before, when there was one. */ gained: Partial<Record<Count, number>>; on: string | null; apps: { platform: string; now: Partial<Record<Count, number>> }[] };
/** The newest numbers of a post, added up over the apps, and what each app gained since its check before. */
export function latest(rows: Numbers[]): Latest {
  const out: Latest = { now: {}, gained: {}, on: null, apps: [] };
  for (const platform of [...new Set(rows.map((r) => r.platform))].sort()) {
    const l = rows.filter((r) => r.platform === platform).sort((a, b) => b.on_date.localeCompare(a.on_date)), app: Latest["apps"][number] = { platform, now: {} };
    if (!out.on || l[0].on_date > out.on) out.on = l[0].on_date;
    for (const k of COUNTS) {
      const [a, b] = l.filter((r) => r[k] !== null);
      if (!a) continue;
      app.now[k] = Number(a[k]); out.now[k] = (out.now[k] ?? 0) + Number(a[k]);
      if (b) out.gained[k] = (out.gained[k] ?? 0) + Number(a[k]) - Number(b[k]);
    }
    out.apps.push(app);
  }
  return out;
}
/** The apps and links of a post that can really be opened. */
export const linksOf = (p: Pick<PerfPost, "posted_links">) => (p.posted_links ?? []).map(parsePostLink).filter((l) => /^https?:\/\//.test(l.url));
export const openItems = (r: Review | undefined) => (r?.attention ?? []).filter((a) => !a.done_at).length;

const must = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data; };
export async function loadPerformance() {
  const since = new Date(Date.now() - 75 * 864e5).toISOString();
  const [clients, posts, numbers, remarks, reviews] = await Promise.all([
    db.from("residents").select("id, name, status, lifecycle_status, handler_user_id, contact_user_id, archived_at").is("archived_at", null).order("name"),
    db.from("content_items").select("id, ref_no, title, resident_id, posted_at, posted_links").not("posted_at", "is", null).gte("posted_at", since).order("posted_at", { ascending: false }).limit(500),
    db.from("post_numbers").select("content_id, platform, on_date, views, likes, comments, shares, saves").order("on_date", { ascending: false }).limit(1000),
    db.from("post_comments").select("*").order("found_on", { ascending: false }).limit(300),
    db.from("client_reviews").select("*").order("on_date", { ascending: false }).limit(300),
  ]);
  const nums = (must(numbers) ?? []) as Numbers[], revs = (must(reviews) ?? []) as Review[], seen = new Set(revs.map((r) => r.resident_id));
  type R = { id: string; name: string; status: string | null; lifecycle_status: string | null; handler_user_id: string | null; contact_user_id: string | null };
  return {
    clients: ((must(clients) ?? []) as R[]).filter((c) => ["active", "renewal_due"].includes(c.lifecycle_status ?? "") || seen.has(c.id)).map((c): PerfClient => ({ id: c.id, name: c.name, status: c.status, handler: c.handler_user_id ?? c.contact_user_id })),
    posts: ((must(posts) ?? []) as PerfPost[]).filter((p) => !!p.posted_at), numbers: nums, remarks: (must(remarks) ?? []) as Remark[], reviews: revs,
  };
}
export type Performance = Awaited<ReturnType<typeof loadPerformance>>;
export const remarkDone = async (id: string, done: boolean) => must(await db.rpc("comment_handled", { _id: id, _done: done }));
export const itemDone = async (review: string, n: number, done: boolean) => must(await db.rpc("review_item_done", { _review: review, _n: n, _done: done }));
export const setNoContract = async (id: string, on: boolean) => must(await db.rpc("set_no_contract", { _id: id, _on: on }));
