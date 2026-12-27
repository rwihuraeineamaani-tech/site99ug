import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Banknote, Check, Hash, Plus, ReceiptText, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import ClockInCard from "@/components/dashboard/ClockInCard";
import PushPromptBanner from "@/components/dashboard/PushPromptBanner";
import { OnboardingSignoffs } from "@/components/residents/OnboardingPanel";
import Scene from "@/components/phone/Scene";
import { ugx } from "@/components/phone/kit";
import { usePersonalTodos } from "@/hooks/usePersonalTodos";
import { balancesNow, everyRow, loadAccounts, type Account } from "@/lib/accounts";
import { addDays, KIND_LABEL, loadCalendar, type CalendarEntry } from "@/lib/calendarFeed";
import { viewsByMonth, type ViewItem } from "@/lib/clientViews";
import { missingReceipts } from "@/lib/receipts";
import { actionErrorWords } from "@/lib/personalTodos";
import { dayWords, kampalaToday } from "@/lib/todoDates";
import type { TodoItem } from "@/lib/todo";
import { buildRows, type Row } from "@/lib/todoList";
import { cn } from "@/lib/utils";

export const Head = ({ children, more, to }: { children: ReactNode; more?: string; to?: string }) => (
  <div className="flex min-h-11 items-center justify-between gap-3">
    <h2 className="text-lg font-extrabold tracking-tight text-ink">{children}</h2>
    {more && (to ? <Link to={to} className="focus-ring inline-flex min-h-11 items-center px-1 text-sm font-bold text-signal">{more}</Link> : <span className="text-sm font-bold text-signal">{more}</span>)}
  </div>
);
const short = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : Math.abs(v) >= 1e5 ? `${Math.round(v / 1e3)}K` : ugx(v));

/* ---- Needs you ---- */
const OPEN: Record<string, string> = { content: "Watch", shoots: "Open", approvals: "Decide", finance: "Open", sales: "Open deal", legal: "Open", strategy: "Open", operations: "Open", leadership: "Open" };
const RANK = { late: 0, today: 1, soon: 2, none: 3, done: 9 } as const;
const when = (r: Row, today: string) => (!r.dueDay ? "" : r.dueDay < today ? `Late, ${dayWords(r.dueDay, today)}` : r.dueDay === today ? "Due today" : `Due ${dayWords(r.dueDay, today)}`);

export function NeedsYou({ rows, today }: { rows: Row[]; today: string }) {
  const list = useMemo(() => rows.filter((r) => r.source === "site" && r.bucket !== "done").sort((a, b) => RANK[a.bucket] - RANK[b.bucket] || (a.dueDay ?? "9").localeCompare(b.dueDay ?? "9")), [rows]);
  if (!list.length)
    return <section className="hero-ink mt-1 p-5"><h2 className="text-xl font-extrabold tracking-tight">Nothing is waiting on you</h2><p className="mt-1 text-[15px]">New work shows here the moment it is yours.</p></section>;
  return (
    <section aria-label="Needs you">
      <Head more={`${list.length} ${list.length === 1 ? "thing" : "things"}`} to="/app/todo?src=site">Needs you</Head>
      <ul className="no-scrollbar -mx-4 -mb-5 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pb-8 pt-1">
        {list.slice(0, 8).map((r, i) => (
          <li key={r.key} className="w-[292px] max-w-[82vw] shrink-0 snap-start">
            <Link to={r.item?.to ?? "/app/todo"} className={cn("focus-ring flex min-h-[155px] gap-3.5 rounded-xl p-3", i ? "pane text-ink" : "hero-red")}>
              <Scene kind={r.kind} seed={r.kind === "content" ? r.key : undefined} className="h-[131px] w-[84px]" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="line-clamp-1 text-sm font-semibold">{r.sub ? r.title : "To do"}</span>
                <strong className="mt-0.5 line-clamp-2 text-lg font-extrabold leading-[1.15]">{r.sub ?? r.title}</strong>
                <span className="mt-1 line-clamp-1 text-sm">{[r.client, when(r, today)].filter(Boolean).join(". ")}</span>
                <span className={cn("mt-auto self-start rounded-[5px] px-3.5 py-2 text-sm font-bold", i ? "hero-ink" : "bg-white text-[#17171b]")}>{OPEN[r.kind] ?? "Open"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---- My to-dos ---- */
function MyTodos({ mine, today }: { mine: ReturnType<typeof usePersonalTodos>; today: string }) {
  const [busy, setBusy] = useState("");
  const open = mine.todos.filter((t) => !t.done_at).sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99"));
  const finish = async (id: string) => {
    setBusy(id);
    try { await mine.complete(id); toast.success("Done."); } catch (e) { toast.error(actionErrorWords(e)); } finally { setBusy(""); }
  };
  return (
    <section aria-label="My to-dos" className="mt-4">
      <Head more={open.length > 3 ? `See all ${open.length}` : "See all"} to="/app/todo?src=mine">My to-dos</Head>
      <ul className="pane divide-y divide-rule rounded-xl px-3.5">
        {open.slice(0, 3).map((t) => (
          <li key={t.id} className="flex items-center gap-1">
            <button type="button" disabled={busy === t.id} onClick={() => finish(t.id)} aria-label={`Finish: ${t.title}`} className="focus-ring -ml-2.5 grid h-12 w-12 shrink-0 place-items-center disabled:opacity-40"><span className="grid h-[22px] w-[22px] place-items-center rounded-[6px] border-2 border-ink-faint"><Check className="h-3.5 w-3.5 text-transparent" aria-hidden /></span></button>
            <Link to="/app/todo?src=mine" className="focus-ring min-w-0 flex-1 py-3"><span className="block truncate text-base font-semibold text-ink">{t.title}</span>{t.due_date && <span className={cn("block text-sm", t.due_date < today ? "font-semibold text-signal" : "text-ink-soft", "first-letter:uppercase")}>{t.due_date < today ? "Late, " : ""}{dayWords(t.due_date, today)}{t.due_time ? `, ${t.due_time.slice(0, 5)}` : ""}</span>}</Link>
          </li>
        ))}
        <li><Link to="/app/todo?new=1" className="focus-ring flex min-h-[54px] items-center gap-3 text-base font-bold text-signal"><Plus className="h-[22px] w-[22px]" strokeWidth={2.4} aria-hidden />Add a to-do</Link></li>
      </ul>
    </section>
  );
}

/* ---- four numbers ---- */
export type Num = { value: string; label: string; to: string; late?: boolean };
export const Numbers = ({ list }: { list: Num[] }) => (
  <section aria-label="Numbers" className="mt-3.5 grid grid-cols-2 gap-2.5">
    {list.map((n) => <Link key={n.label} to={n.to} className="pane focus-ring min-h-[86px] rounded-[10px] px-[17px] py-[15px]"><span className={cn("num block text-[26px] font-extrabold leading-none tracking-tight", n.late ? "text-signal" : "text-ink")}>{n.value}</span><span className="mt-1.5 block text-sm font-medium leading-snug text-ink-soft">{n.label}</span></Link>)}
  </section>
);

/* ---- this week ---- */
export function Week({ today }: { today: string }) {
  const [all, setAll] = useState<CalendarEntry[]>([]);
  const [day, setDay] = useState(today);
  useEffect(() => { let off = false; loadCalendar(today, addDays(today, 6)).then((d) => { if (!off) setAll(d.entries.filter((e) => e.kind !== "busy")); }).catch(() => undefined); return () => { off = true; }; }, [today]);
  const list = all.filter((e) => e.date === day);
  return (
    <section aria-label="This week" className="mt-5">
      <Head more="See calendar" to="/app/calendar">This week</Head>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
          const has = all.some((e) => e.date === d), on = d === day, x = new Date(`${d}T12:00:00Z`);
          return (
            <button key={d} type="button" aria-pressed={on} aria-label={`${x.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}${has ? ", something planned" : ""}`} onClick={() => setDay(d)} className={cn("focus-ring min-h-[72px] rounded-[9px] py-2 text-center", on ? "hero-ink" : "text-ink")}>
              <span className="block text-[13px] font-semibold">{x.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}</span><span className="num block text-lg font-extrabold leading-tight">{Number(d.slice(8))}</span><span aria-hidden className={cn("mx-auto mt-1.5 block h-[7px] w-[7px] rounded-full", has ? (on ? "bg-white" : "bg-signal") : "bg-transparent")} />
            </button>
          );
        })}
      </div>
      <ul className={cn("mt-2", list.length && "pane divide-y divide-rule rounded-xl px-3.5")} aria-live="polite">
        {list.slice(0, 5).map((e) => <li key={e.id}><Link to={e.to ?? "/app/calendar"} className="focus-ring flex min-h-[58px] items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold text-ink">{e.title}</span><span className="block truncate text-sm text-ink-soft">{[KIND_LABEL[e.kind], e.time ?? "", e.note].filter(Boolean).join(", ")}</span></span></Link></li>)}
        {!list.length && <li className="py-1 text-[15px] text-ink-soft">Nothing planned {day === today ? "today" : `on ${dayWords(day, today)}`}.</li>}
      </ul>
    </section>
  );
}

/* ---- views ---- */
export function Views({ items, title }: { items: ViewItem[]; title: string }) {
  const months = useMemo(() => viewsByMonth(items), [items]);
  const [at, setAt] = useState(5);
  const top = Math.max(1, ...months.map((m) => m.views)), m = months[at];
  if (!months.some((x) => x.counted)) return null;
  return (
    <section aria-label="Views" className="mt-5">
      <Head>{title}</Head>
      <p aria-live="polite" className="mb-3"><strong className="num text-[26px] font-extrabold tracking-tight text-ink">{ugx(m.views)}</strong> <span className="text-sm text-ink-soft">on videos posted in {new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" })}{at === 5 ? " so far" : ""}</span></p>
      <div className="flex h-[120px] items-end gap-2">
        {months.map((x, i) => (
          <button key={x.month} type="button" aria-pressed={i === at} aria-label={`${x.label}, ${ugx(x.views)} views`} onClick={() => setAt(i)} className={cn("focus-ring flex h-full min-w-0 flex-1 flex-col justify-end text-[13px]", i === at ? "font-extrabold text-ink" : "font-semibold text-ink-soft")}>
            <span className="vbar block" style={{ height: `${Math.max(4, (x.views / top) * 86)}px`, backgroundColor: i === at ? "#c5281e" : "hsl(var(--rule-strong))" }} /><span className="pt-1.5">{x.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---- the home for most jobs ---- */
type Post = ViewItem & { stage: string; cancelled_at: string | null };
type Deal = { status: string; value_ugx: number; probability: number; next_action_at: string };

export default function PhoneHome({ userId, items, job, canSeeFinance }: { userId: string | null; items: TodoItem[]; job: string; canSeeFinance: boolean }) {
  const mine = usePersonalTodos(userId), today = kampalaToday();
  const rows = useMemo(() => buildRows(items, mine.todos, today), [items, mine.todos, today]);
  if (job === "finance_ops") return <FinanceHome userId={userId} />;
  return (
    <div>
      <OnboardingSignoffs />
      <PushPromptBanner userId={userId} />
      <ClockInCard userId={userId} look="nudge" />
      <NeedsYou rows={rows} today={today} />
      <MyTodos mine={mine} today={today} />
      <JobNumbers job={job} canSeeFinance={canSeeFinance} today={today} />
    </div>
  );
}

function JobNumbers({ job, canSeeFinance, today }: { job: string; canSeeFinance: boolean; today: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [extra, setExtra] = useState<Num[]>([]);
  useEffect(() => {
    let off = false;
    everyRow<Post>((a, b) => supabase.from("content_items").select("stage, posted_at, platforms, metrics, cancelled_at").order("id").range(a, b)).then((p) => { if (!off) setPosts(p); }).catch(() => { if (!off) setPosts([]); });
    (async () => {
      if (job === "sales_head") {
        const [d, k] = await Promise.all([supabase.from("sales_opportunities").select("status, value_ugx, probability, next_action_at"), supabase.from("resident_contracts").select("id, ends_on, approval_state, status")]);
        const open = ((d.data as unknown as Deal[]) ?? []).filter((x) => x.status === "open"), late = open.filter((x) => Date.parse(x.next_action_at) < Date.now()).length;
        const need = ((k.data as { ends_on: string | null; approval_state: string | null; status: string }[]) ?? []).filter((c) => ["active", "renewal_due", "signed"].includes(c.status) && c.ends_on && c.ends_on <= addDays(today, 30)).length;
        return [{ value: String(late), label: "Steps that are late", to: "/app/sales?tab=followups", late: late > 0 }, { value: String(open.length), label: "Open deals", to: "/app/sales?tab=opportunities" }, { value: short(open.reduce((t, x) => t + (x.value_ugx * x.probability) / 100, 0)), label: "Likely to come in", to: "/app/sales?tab=reports" }, { value: String(need), label: "Contracts ending in 30 days", to: "/app/sales?tab=renewals", late: need > 0 }];
      }
      if (job === "operations_manager") {
        const { count } = await supabase.from("cash_requests").select("id", { count: "exact", head: true }).in("status", ["submitted", "md_approved"]);
        return [{ value: String(count ?? 0), label: "Requests open", to: "/app/finance/requests" }];
      }
      if (canSeeFinance && ["founder", "managing_director", "admin"].includes(job)) {
        const [a, m] = await Promise.all([loadAccounts(), import("@/lib/accounts").then((x) => x.loadMoves())]);
        return [{ value: short(a.filter((x) => x.active).reduce((t, x) => t + (balancesNow(a, m)[x.id] ?? 0), 0)), label: "Cash today", to: "/app/finance" }];
      }
      return [];
    })().then((n) => { if (!off) setExtra(n); }).catch(() => undefined);
    return () => { off = true; };
  }, [job, canSeeFinance, today]);

  if (!posts) return <div className="surface mt-3.5 h-44 animate-pulse rounded-xl" aria-busy="true" />;
  const live = posts.filter((p) => !p.cancelled_at), at = (s: string[]) => live.filter((p) => s.includes(p.stage)).length;
  const review = at(["Review"]), ready = at(["Handover"]);
  const base: Num[] = [
    { value: String(review), label: "Waiting for approval", to: "/app/videos?show=approve", late: review > 0 && ["founder", "managing_director", "admin"].includes(job) }, { value: String(ready), label: "Ready to post", to: "/app/videos?show=ready", late: ready > 0 && ["communications", "client_relations"].includes(job) },
    { value: String(at(["Approved", "Crewed", "Scheduled", "Shooting", "Editing"])), label: "Being made", to: "/app/videos?show=making" }, { value: String(live.filter((p) => p.posted_at?.slice(0, 7) === today.slice(0, 7)).length), label: "Posted this month", to: "/app/videos?show=live" },
  ];
  return (
    <>
      <Numbers list={extra.length === 4 ? extra : [...base.slice(0, 4 - extra.length), ...extra]} />
      <Week today={today} />
      <Views items={live} title="Views, all clients" />
    </>
  );
}

/* ---- finance: the money first, then what to do about it ---- */
type Entry = { id: string; wallet_id: string; direction: string; amount_ugx: number; entry_date: string; category: string; counterparty_name: string; note: string | null; reconciled_at: string | null; attachment_path: string | null; transaction_id: string | null; reverses_id: string | null; charge_for_id: string | null; transfer_group_id: string | null };
type Bill = { direction: string; status: string; total_ugx: number; amount_paid_ugx: number; due_date: string | null };

export function FinanceHome({ userId }: { userId: string | null }) {
  const today = kampalaToday();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [rows, setRows] = useState<Entry[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [asks, setAsks] = useState(0);
  const load = useCallback(async () => {
    const [a, e, b, c] = await Promise.all([loadAccounts(), everyRow<Entry>((x, y) => supabase.from("cashbook_entries").select("*").order("entry_date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(x, y)),
      everyRow<Bill>((x, y) => supabase.from("invoices").select("direction, status, total_ugx, amount_paid_ugx, due_date").not("status", "in", "(paid,void,draft)").order("id").range(x, y)), supabase.from("cash_requests").select("id", { count: "exact", head: true }).eq("status", "approved")]);
    setAccounts(a); setRows(e); setBills(b); setAsks(c.count ?? 0);
  }, []);
  useEffect(() => { load().catch((e) => { toast.error((e as Error).message); setAccounts([]); }); }, [load]);
  if (!accounts) return <div className="surface h-80 animate-pulse rounded-xl" aria-busy="true" />;

  const bal = balancesNow(accounts, rows), use = accounts.filter((a) => a.active), total = use.reduce((t, a) => t + (bal[a.id] ?? 0), 0);
  const month = rows.filter((r) => r.entry_date.slice(0, 7) === today.slice(0, 7) && r.category !== "transfer"), sum = (d: string) => month.filter((r) => r.direction === d).reduce((t, r) => t + r.amount_ugx, 0);
  const pay = bills.filter((b) => b.direction === "in" && ["approved", "part_paid"].includes(b.status)), late = bills.filter((b) => b.direction === "out" && b.due_date && b.due_date < today), left = (l: Bill[]) => l.reduce((t, b) => t + b.total_ugx - b.amount_paid_ugx, 0);
  const none = missingReceipts(rows as never, {}).size, open = rows.filter((r) => !r.reconciled_at).length;
  const todo = [
    { t: "Pay or record bills", s: `${pay.length} approved, UGX ${ugx(left(pay))}`, n: pay.length, to: "/app/finance/payments" }, { t: "Requests cleared for payment", s: "A founder has said yes", n: asks, to: "/app/finance/requests" }, { t: "Add missing receipts", s: "Scan them, they become PDFs", n: none, to: "/app/finance/cashbook?show=norec" },
    { t: "Match to the statement", s: "Tick what you see on it", n: open, to: "/app/finance/match" }, { t: "Chase late invoices", s: `UGX ${ugx(left(late))} is past its date`, n: late.length, to: "/app/finance/invoices" },
  ].filter((x) => x.n > 0);
  const quick: [string, LucideIcon, string][] = [["Log", Hash, "/app/finance/cashbook?new=1"], ["Pay", Banknote, "/app/finance/payments"], ["Transfer", ArrowLeftRight, "/app/finance/cashbook?new=move"], ["Invoice", ReceiptText, "/app/finance/invoices"]];
  return (
    <div>
      <PushPromptBanner userId={userId} />
      <ClockInCard userId={userId} look="nudge" />
      <p className="text-sm font-semibold text-ink-soft">Cash today, UGX</p>
      <p className="num text-[44px] font-black leading-[1.05] tracking-[-0.03em] text-ink">{ugx(total)}</p>
      <p className="num mt-1.5 text-sm font-semibold"><span className="money-in">In {ugx(sum("in"))}</span><span className="ml-3 text-ink">Out {ugx(sum("out"))}</span><span className="ml-3 text-ink-soft">this month</span></p>
      <ul className="no-scrollbar -mx-4 -mb-3 flex gap-2.5 overflow-x-auto px-4 pb-6 pt-4">
        {use.map((a) => <li key={a.id} className="shrink-0"><Link to={`/app/finance/cashbook?account=${a.id}`} className="hero-ink focus-ring block min-w-[126px] px-4 py-3.5"><span className="block text-[13px] font-semibold">{a.name}</span><strong className="num mt-0.5 block text-[17px] font-extrabold">{ugx(bal[a.id] ?? 0)}</strong></Link></li>)}
      </ul>
      <ul className="grid grid-cols-4 gap-2 pt-1">{quick.map(([l, I, to]) => <li key={l}><Link to={to} className="pane focus-ring flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-[9px] text-[13px] font-bold text-ink"><I className="h-[22px] w-[22px]" aria-hidden />{l}</Link></li>)}</ul>
      <h2 className="mb-2 mt-6 text-lg font-extrabold tracking-tight">To do today</h2>
      {todo.length ? <ul className="pane divide-y divide-rule rounded-[10px] px-3.5">{todo.map((x) => <li key={x.t}><Link to={x.to} className="focus-ring flex min-h-16 items-center gap-3.5 py-2"><span className="min-w-0 flex-1"><strong className="block text-base font-bold text-ink">{x.t}</strong><span className="text-sm text-ink-soft">{x.s}</span></span><strong className="num text-xl font-extrabold text-signal">{x.n}</strong></Link></li>)}</ul> : <p className="pane rounded-xl p-4 text-[15px] text-ink-soft">Everything is paid, matched and has its receipt.</p>}
      <div className="mt-4"><Head more="Open cashbook" to="/app/finance/cashbook">Latest entries</Head></div>
      <ul className="pane divide-y divide-rule rounded-[10px] px-3.5">
        {rows.slice(0, 6).map((r) => <li key={r.id} className="flex items-center gap-3 py-3"><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold text-ink">{r.counterparty_name || "Not recorded"}</span><span className="block truncate text-sm text-ink-soft first-letter:uppercase">{dayWords(r.entry_date, today)}, {accounts.find((a) => a.id === r.wallet_id)?.name}</span></span><span className={cn("num shrink-0 text-base font-bold", r.direction === "in" ? "money-in" : "text-ink")}>{r.direction === "in" ? "+" : "-"}{ugx(r.amount_ugx)}</span></li>)}
        {!rows.length && <li className="py-4 text-[15px] text-ink-soft">No entries yet. Press Log to add the first.</li>}
      </ul>
    </div>
  );
}
