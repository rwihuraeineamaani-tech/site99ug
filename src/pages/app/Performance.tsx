import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronRight, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";
import { StatusChip } from "@/components/system/StatusChip";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import { Box, soft } from "@/components/content/bits";
import { Who } from "@/components/people/Who";
import { useMyRoles } from "@/hooks/useMyRoles";
import { COUNTS, itemDone, latest, linksOf, loadPerformance, openItems, REMARK, remarkDone, sortRemarks, type Count, type Performance, type PerfPost } from "@/lib/performance";
import { niceDay } from "@/lib/studio";
import { kampalaToday } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

const usePerformance = () => useQuery({ queryKey: ["performance"], queryFn: loadPerformance, staleTime: 30_000, refetchOnWindowFocus: true });
const WORD: Record<Count, string> = { views: "Views", likes: "Likes", comments: "Comments", shares: "Shares", saves: "Saves" };
const num = (n: number) => n.toLocaleString("en-UG");
const Gain = ({ n }: { n?: number }) => (n ? <span className={cn("num ml-1 text-sm font-bold", n > 0 ? "text-emerald-400 [.deck-light_&]:text-emerald-700" : "text-signal")}>{n > 0 ? "+" : "\u2212"}{num(Math.abs(n))}</span> : null);
const Tick = ({ on, label, busy, onClick }: { on: boolean; label: string; busy: boolean; onClick: () => void }) => <button type="button" role="checkbox" aria-checked={on} aria-label={label} disabled={busy} onClick={onClick} className="focus-ring -m-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg"><span className={cn("grid h-6 w-6 place-items-center rounded-md border-2", on ? "border-emerald-700 bg-emerald-700 text-white" : "border-rule-strong")}>{on && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}</span></button>;

/** One client: what the evening check says, what to do next, comments to answer and how each post is doing. */
export function ClientPerformance({ id, d }: { id: string; d: Performance }) {
  const qc = useQueryClient(), today = kampalaToday(), reviews = d.reviews.filter((r) => r.resident_id === id), [day, setDay] = useState<string | null>(null), [busy, setBusy] = useState(false), [all, setAll] = useState(false);
  const r = reviews.find((x) => x.on_date === day) ?? reviews[0], posts = useMemo(() => d.posts.filter((p) => p.resident_id === id), [d.posts, id]), title = (c: string | null) => d.posts.find((p) => p.id === c);
  const rows = useMemo(() => posts.map((p) => ({ p, n: latest(d.numbers.filter((x) => x.content_id === p.id)) })), [posts, d.numbers]), seen = rows.filter((x) => x.n.on), ids = new Set(posts.map((p) => p.id));
  const sum = (k: Count) => { const l = seen.filter((x) => x.n.now[k] !== undefined); return l.length ? { now: l.reduce((a, x) => a + (x.n.now[k] ?? 0), 0), up: l.reduce((a, x) => a + (x.n.gained[k] ?? 0), 0) } : null; };
  const remarks = sortRemarks(d.remarks.filter((x) => ids.has(x.content_id))), open = remarks.filter((x) => !x.handled_at);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); await qc.invalidateQueries({ queryKey: ["performance"] }); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  const post = (p: PerfPost | undefined) => p && <Link to={`/app/content/${p.ref_no}`} className="focus-ring rounded font-bold underline underline-offset-4">{p.title}</Link>;
  if (!r && !seen.length) return <p className="surface p-6 text-base text-ink-soft">{posts.length ? "Nothing has been checked yet. The evening check will fill this in." : "No posts from the last 75 days are in the system, so there is nothing to check. Add the links of what was posted."}</p>;
  return (
    <div className="grid gap-4">
      {r && <section aria-label="What the check says" className="hero-ink p-5 md:p-7">
        <p className="text-[15px] font-semibold">Claude's review, {niceDay(r.on_date, today)}</p>
        <h2 className="mt-1.5 max-w-3xl text-xl font-extrabold leading-snug tracking-tight md:text-[28px] md:leading-tight">{r.headline}</h2>
        {Object.keys(r.followers ?? {}).length > 0 && <p className="num mt-3 text-base">{Object.entries(r.followers).map(([k, v]) => `${num(Number(v))} followers on ${k}`).join(", ")}</p>}
      </section>}
      {seen.length > 0 && <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{COUNTS.map((k) => { const s = sum(k); return s && <div key={k} className="surface p-4"><dt className="text-sm text-ink-soft">{WORD[k]}</dt><dd className="num text-2xl font-extrabold tracking-tight">{num(s.now)}<Gain n={s.up} /></dd></div>; })}</dl>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <div className="grid min-w-0 gap-4">
          {r && <Box title="What needs you" hint={openItems(r) ? `${openItems(r)} open` : undefined}>{r.attention.length ? <ul className="grid gap-4">{r.attention.map((a, i) => <li key={i} className="flex gap-3"><Tick on={!!a.done_at} busy={busy} label={`Done: ${a.what}`} onClick={() => void run(() => itemDone(r.id, i, !a.done_at))} /><div className="min-w-0"><p className={cn("text-base font-bold leading-snug", a.done_at && "text-ink-soft line-through")}>{a.what}</p>{a.why && <p className="mt-0.5 text-[15px] text-ink-soft">{a.why}</p>}{title(a.content_id) && <p className="mt-1 text-[15px]">{post(title(a.content_id))}</p>}{a.done_at && a.done_by && <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">Done by <Who id={a.done_by} /></p>}</div></li>)}</ul> : <p className="text-base text-ink-soft">Nothing needs you today.</p>}</Box>}
          <Box title="Comments worth reading" hint={open.length ? `${open.length} to answer` : undefined}>{remarks.length ? <ul className="divide-y divide-rule">{remarks.slice(0, all ? 100 : 8).map((x) => { const p = title(x.content_id), l = p && linksOf(p).find((y) => y.platform === x.platform); return <li key={x.id} className={cn("flex gap-3 py-3", x.handled_at && "opacity-60")}><Tick on={!!x.handled_at} busy={busy} label={`Answered: ${x.body}`} onClick={() => void run(() => remarkDone(x.id, !x.handled_at))} /><div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2 text-sm text-ink-soft"><PlatformBadge name={x.platform} /><b className="text-ink">{x.author || "Someone"}</b><StatusChip value={REMARK[x.kind].text} tone={REMARK[x.kind].tone} /></p><p className="mt-1 break-words text-base">{x.body}</p>{x.why && <p className="mt-0.5 text-[15px] text-ink-soft">{x.why}</p>}<p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">{post(p)}{l && <a href={l.url} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex items-center gap-1 rounded font-bold text-signal">Answer it<ExternalLink className="h-4 w-4" aria-hidden /></a>}</p></div></li>; })}</ul> : <p className="text-base text-ink-soft">None found yet. Spam and single emojis are left out.</p>}{remarks.length > 8 && !all && <button type="button" onClick={() => setAll(true)} className={cn(soft, "mt-3 w-full")}>Show all {remarks.length}</button>}</Box>
          <Box title="Each post" hint="Newest first">{rows.length ? <ul className="divide-y divide-rule">{rows.slice(0, 30).map(({ p, n }) => <li key={p.id} className="py-3.5"><div className="flex flex-wrap items-baseline justify-between gap-x-4"><Link to={`/app/content/${p.ref_no}`} className="focus-ring min-w-0 rounded text-base font-bold leading-snug hover:underline">{p.title}</Link><span className="text-sm text-ink-soft">Posted {niceDay(new Date(Date.parse(p.posted_at) + 3 * 36e5).toISOString(), today)}</span></div>
            {n.on ? <><p className="num mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-base">{COUNTS.filter((k) => n.now[k] !== undefined).map((k) => <span key={k}><b>{num(n.now[k] ?? 0)}</b> <span className="text-ink-soft">{WORD[k].toLowerCase()}</span><Gain n={n.gained[k]} /></span>)}</p>{n.apps.length > 1 && <p className="num mt-1 text-sm text-ink-soft">{n.apps.map((a) => `${a.platform} ${a.now.views !== undefined ? `${num(a.now.views)} views` : `${num(a.now.likes ?? 0)} likes`}`).join(", ")}</p>}</> : <p className="mt-1 text-[15px] text-ink-soft">{linksOf(p).length ? "Not checked yet." : "No working link, so it cannot be checked."}</p>}</li>)}</ul> : <p className="text-base text-ink-soft">No posts from the last 75 days.</p>}</Box>
        </div>
        <aside className="grid min-w-0 gap-4">
          {r?.working && <Box title="What is working"><p className="text-base leading-relaxed">{r.working}</p></Box>}
          {r?.not_working && <Box title="What is not"><p className="text-base leading-relaxed">{r.not_working}</p></Box>}
          {r?.missed && <Box title="What could not be checked"><p className="text-[15px] text-ink-soft">{r.missed}</p></Box>}
          {reviews.length > 1 && <Box title="Earlier reviews"><ul className="grid gap-1">{reviews.slice(0, 14).map((x) => <li key={x.id}><button type="button" aria-pressed={x === r} onClick={() => setDay(x.on_date)} className={cn("focus-ring w-full rounded-lg p-3 text-left", x === r ? "bg-paper-sunken ring-1 ring-rule-strong" : "hover:bg-paper-sunken")}><span className="block text-sm text-ink-soft">{niceDay(x.on_date, today)}</span><span className="line-clamp-2 text-[15px] font-semibold">{x.headline}</span></button></li>)}</ul></Box>}
        </aside>
      </div>
    </div>
  );
}
/** The same dashboard on a client's own page. */
export function PerformanceTab({ id }: { id: string }) { const q = usePerformance(); return q.data ? <ClientPerformance id={id} d={q.data} /> : <p className="text-base text-ink-soft">{q.error ? "This did not load." : "Loading the numbers."}</p>; }

export default function PerformancePage() {
  const { id } = useParams(), q = usePerformance(), { userId } = useMyRoles(), today = kampalaToday(), d = q.data, one = id ? d?.clients.find((c) => c.id === id) : undefined;
  const list = [...(d?.clients ?? [])].sort((a, b) => Number(b.handler === userId) - Number(a.handler === userId) || a.name.localeCompare(b.name));
  return (
    <AppShell eyebrow="Content">
      <Seo title={`${one?.name ?? "Performance"} · Site 99`} description="How each client's posts are doing and what needs attention." path="/app/performance" noindex />
      {id && <Link to="/app/performance" className="press focus-ring mb-4 inline-flex items-center gap-2 text-sm text-ink-soft max-md:hidden"><ArrowLeft className="h-3.5 w-3.5" aria-hidden />All clients</Link>}
      <PageHeader eyebrow="Content" title={id ? `${one?.name ?? "Client"}.` : "Performance."} lede={id ? undefined : "Checked every evening for every active client."} actions={one?.handler ? <span className="flex items-center gap-2 text-[15px] text-ink-soft">Account manager <Who id={one.handler} /></span> : undefined} />
      {q.error ? <p role="alert" className="surface p-5 font-semibold text-signal">The numbers did not load. {(q.error as Error).message}</p> : !d ? <p className="py-10 text-base text-ink-soft">Loading the numbers.</p> : id ? <ClientPerformance id={id} d={d} /> : list.length ? <ul className="grid gap-3 lg:grid-cols-2">{list.map((c) => { const r = d.reviews.find((x) => x.resident_id === c.id), ids = new Set(d.posts.filter((p) => p.resident_id === c.id).map((p) => p.id)), n = openItems(r), m = d.remarks.filter((x) => ids.has(x.content_id) && !x.handled_at).length; return (
        <li key={c.id}><Link to={`/app/performance/${c.id}`} className="surface press focus-ring flex h-full items-center gap-4 p-5"><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><b className="text-lg font-extrabold tracking-tight">{c.name}</b>{c.handler === userId && <StatusChip value="Yours" tone="violet" />}</span><span className="mt-1 block text-base leading-snug">{r?.headline ?? (ids.size ? "Not checked yet." : "No recent posts in the system.")}</span><span className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-ink-soft">{n > 0 && <StatusChip value={`${n} ${n === 1 ? "thing needs" : "things need"} attention`} tone="amber" />}{m > 0 && <StatusChip value={`${m} ${m === 1 ? "comment" : "comments"} to answer`} tone="blue" />}{r && <span>Checked {niceDay(r.on_date, today)}</span>}</span></span><ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden /></Link></li>); })}</ul> : <p className="surface p-6 text-base text-ink-soft">No client is active right now.</p>}
    </AppShell>
  );
}
