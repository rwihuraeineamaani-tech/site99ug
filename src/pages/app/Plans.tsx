import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, LayoutGrid, Map as Route, Plus } from "lucide-react";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { FilterBar, PageHeader, SearchInput } from "@/components/system";
import { StatusChip } from "@/components/system/StatusChip";
import { red } from "@/components/content/bits";
import { NewPlan } from "@/components/plans/PlanForms";
import { useCanPlan, usePlans, type Plans as Data } from "@/hooks/usePlans";
import { monthFrom } from "@/lib/planner";
import { KIND, NOT_SIGNED, period, periodName, progress, STATUS, timing, type Plan, type PlanKind } from "@/lib/plans";
import { cn } from "@/lib/utils";

/** One board or plan: its period, its version, and how much of it is in the system. */
export function PlanLine({ p, plan, client }: { p: Data; plan: Plan; client?: string }) {
  const t = timing(plan, p.st.today), s = STATUS[plan.status], lines = progress(plan, p.plans, p.st.items as never, p.s.days as never).filter((l) => l.want || l.have), Icon = plan.kind === "board" ? LayoutGrid : Route;
  return (
    <li><Link to={`/app/plans/${plan.id}`} className="focus-ring flex min-h-[76px] items-center gap-3.5 rounded-md py-3">
      <span aria-hidden className={cn("grid h-12 w-10 shrink-0 place-items-center rounded-md text-white", plan.kind === "board" ? "bg-signal" : "bg-[#1f6f6b]")}><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.3fr)] md:items-center md:gap-4">
        <span className="block min-w-0"><span className="line-clamp-2 text-base font-bold leading-snug text-ink">{client ? `${client}, ${KIND[plan.kind].toLowerCase()}` : plan.title}</span><span className="block text-sm text-ink-soft">{client ? `${periodName(plan.starts_on, plan.ends_on)}. ${t.text}` : plan.title.includes(periodName(plan.starts_on, plan.ends_on)) ? t.text : `${periodName(plan.starts_on, plan.ends_on)}. ${t.text}`}</span></span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-sm md:mt-0"><b className="num font-bold text-ink">{plan.version ? `Version ${plan.version}` : "No file yet"}</b>{plan.version > 0 && <StatusChip value={s.text} tone={s.tone} />}</span>
        <span className="num mt-1 flex flex-wrap gap-x-3 text-sm text-ink-soft md:mt-0">{lines.length ? lines.map((l) => <span key={l.key}>{l.label} <b className={cn("font-bold", l.want && l.have >= l.want ? "text-emerald-400 [.deck-light_&]:text-emerald-700" : "text-ink")}>{l.have}{l.want ? ` of ${l.want}` : ""}</b></span>) : "Nothing added from it yet"}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />
    </Link></li>
  );
}

type Ask = { client?: string; kind?: PlanKind; month?: string } | null;
const SHOW = [["all", "Everyone"], ["signed", "Signed"], ["new", NOT_SIGNED], ["away", "Put away"]] as const;
const rank = { now: 0, next: 1, past: 2 };
/** Clients with their boards and plans, what is missing, and nothing else. */
export function PlanList({ p, only }: { p: Data; /** One client, on their own page. */ only?: string }) {
  const [show, setShow] = useState<(typeof SHOW)[number][0]>("all"), [q, setQ] = useState(""), [ask, setAsk] = useState<Ask>(null), today = p.st.today;
  const [params, setParams] = useSearchParams();
  useEffect(() => { if (!only && params.get("new") && p.write) { setAsk({}); setParams((x) => { x.delete("new"); return x; }, { replace: true }); } }, [params, p.write]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = monthFrom(today, 1), [, nextEnd] = period(next, 0, 1), month = new Date(`${next}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  const groups = useMemo(() => {
    const m = new Map<string, Plan[]>();
    p.plans.filter((x) => (show === "away" ? x.archived_at : !x.archived_at) && (!only || x.resident_id === only)).forEach((x) => m.set(x.resident_id, [...(m.get(x.resident_id) ?? []), x]));
    return [...m].map(([id, l]) => {
      const c = p.st.clients.find((x) => x.id === id), live = l.filter((x) => x.kind === "plan" && x.starts_on <= nextEnd && x.ends_on >= next);
      return { id, name: c?.name ?? "Client", prospect: !!c?.prospect, gap: show !== "away" && live.length > 0 && !l.some((x) => x.kind === "board" && x.starts_on <= nextEnd && x.ends_on >= next),
        list: l.sort((a, b) => rank[timing(a, today).key] - rank[timing(b, today).key] || Number(a.kind === "board") - Number(b.kind === "board") || a.starts_on.localeCompare(b.starts_on)) };
    }).filter((g) => (show === "signed" ? !g.prospect : show === "new" ? g.prospect : true) && (!q.trim() || `${g.name} ${g.list.map((x) => x.title).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => a.name.localeCompare(b.name));
  }, [p.plans, p.st.clients, show, q, only, today, next, nextEnd]);
  const add = p.write && <button type="button" onClick={() => setAsk({ client: only })} className={cn(red, "max-md:w-full")}><Plus className="h-5 w-5" aria-hidden />New plan or board</button>;
  return (
    <>
      {only ? <div className="mb-4">{add}</div> : <><PageHeader eyebrow="Content" title="Plans and boards." lede="Every vision board and content plan, with its period and its versions." actions={add || undefined} />
        <FilterBar><SearchInput value={q} onChange={setQ} placeholder="Search a client" />{SHOW.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={cn("tab-btn focus-ring shrink-0", show === k && "hero-ink")}>{l}</button>)}</FilterBar></>}
      {p.error && <p role="alert" className="surface mt-3 p-4 font-semibold text-signal">The plans did not load. {p.error.message}</p>}
      {p.loading ? <p className="py-10 text-base text-ink-soft">Loading the plans.</p> : groups.length ? <div className="mt-4 grid gap-4">{groups.map((g) => (
        <section key={g.id} aria-label={g.name} className="surface !px-4 !py-3">
          {!only && <div className="flex flex-wrap items-center gap-2.5 border-b border-rule pb-2"><h2 className="min-w-0 text-lg font-extrabold tracking-tight"><Link to={`/app/residents/${g.id}?tab=plans`} className="focus-ring rounded hover:underline">{g.name}</Link></h2>{g.prospect && <StatusChip value={NOT_SIGNED} tone="violet" />}</div>}
          <ul className="divide-y divide-rule">{g.list.map((x) => <PlanLine key={x.id} p={p} plan={x} />)}</ul>
          {g.gap && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-2.5 text-[15px]"><span className="font-semibold text-signal">No vision board for {month} yet.</span>{p.write && <button type="button" onClick={() => setAsk({ client: g.id, kind: "board", month: next })} className="tab-btn focus-ring">Add it</button>}</div>}
        </section>))}</div>
        : !p.error && <p className="surface mt-4 p-6 text-base text-ink-soft">{q || show !== "all" ? "Nothing here matches." : only ? "No board or plan for this client yet." : "No boards or plans yet. Add the first one, even for a client who has not signed."}</p>}
      <NewPlan p={p} open={!!ask} onClose={() => setAsk(null)} client={ask?.client} kind={ask?.kind} month={ask?.month} />
    </>
  );
}
/** The same list on one client's page. */
export function ClientPlans({ id }: { id: string }) { const p = usePlans(); return <PlanList p={p} only={id} />; }

export default function PlansPage() {
  const p = usePlans(), ready = useCanPlan();
  return (
    <AppShell eyebrow="Content">
      <Seo title="Plans and boards · Site 99" description="Vision boards and content plans, with versions and periods." path="/app/plans" noindex />
      {ready || p.plans.length ? <PlanList p={p} /> : <p className="surface p-6 text-base text-ink-soft">{p.loading ? "Loading the plans." : "Plans and boards need the database update first."}</p>}
    </AppShell>
  );
}
