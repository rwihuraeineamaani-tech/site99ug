import { useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { FilterBar, PageHeader, SearchInput, Segmented, SelectFilter } from "@/components/system";
import { MoreFilters } from "@/components/system/FilterBar";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCovers, useStudio, type Item } from "@/hooks/useStudio";
import NewIdea from "@/components/content/NewIdea";
import { PieceCard, PieceRow, type Line } from "@/components/content/PieceCards";
import { red } from "@/components/content/bits";
import { TYPE_NAMES, typeShort } from "@/lib/making";
import { refCode } from "@/lib/contentFlow";
import { STEPS, isMine, lateDays, nextMove, postDay, statusOf, stepDue, stepIndex, stopped, type Step } from "@/lib/studio";
import { cn } from "@/lib/utils";

type View = "mine" | "board" | "list" | "stopped";
const PAGE = 8;
const ROLE = { founder: "a founder", handler: "the handler", team: "the team", editor: "the editor", client: "the client", nobody: "" } as const;
const List = ({ rows, today, hint }: { rows: Line[]; today: string; hint?: boolean }) => <ul className="surface divide-y divide-rule px-3.5 md:px-4">{rows.map((l) => <PieceRow key={l.item.id} l={l} today={today} hint={hint} />)}</ul>;
const Empty = ({ children }: { children: string }) => <p className="surface p-7 text-center text-base text-ink-soft">{children}</p>;

/** Everything in production. It opens on what is waiting on you, then the whole board. */
export default function ContentPipeline() {
  const s = useStudio(), phone = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [chosen, setView] = useState<View | null>(null);
  const [q, setQ] = useState(""), [person, setPerson] = useState("all"), [type, setType] = useState("all"), [late, setLate] = useState(false), [step, setStep] = useState<Step | "all">("all"), [more, setMore] = useState<Record<string, number>>({});
  const [adding, setAdding] = useState(params.get("new") === "1");
  const owner = params.get("owner") ?? "all";
  const setOwner = (v: string) => setParams((p) => { if (v === "all") p.delete("owner"); else p.set("owner", v); return p; }, { replace: true });
  useEffect(() => { if (params.get("new")) { setAdding(true); setParams((p) => { p.delete("new"); return p; }, { replace: true }); } }, [params, setParams]);

  const lines = useMemo(() => s.items.map((item: Item): Line => {
    const a = s.around(item), move = nextMove(item, a), handler = s.person(a.handler), who = move.who.map((u) => s.person(u)?.name.split(" ")[0]).filter(Boolean);
    return { item, owner: s.ownerName(item), status: statusOf(item, a), move, mine: isMine(item, a, s.meFor(item)), late: lateDays(item, s.today), due: stepDue(item, a.crew), day: postDay(item), team: [...a.crew.map((c) => s.person(c.user_id)), handler], next: move.role === "nobody" ? move.what : `With ${who.length ? who.slice(0, 2).join(" and ") : ROLE[move.role]}`, ids: [...a.crew.map((c) => c.user_id), a.handler].filter(Boolean) as string[] };
  }), [s.items, s.around, s.meFor, s.people, s.ownerName, s.today]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = q.trim().toLowerCase();
  /* Ideas for clients who have not signed stay out of the day-to-day board until you choose that client. */
  const early = useMemo(() => new Set(s.clients.filter((c) => c.prospect).map((c) => c.id)), [s.clients]);
  const seen = useMemo(() => lines.filter((l) => {
    const i = l.item;
    if (words && !`${refCode(i.ref_no)} ${i.title} ${i.notes ?? ""} ${l.owner}`.toLowerCase().includes(words)) return false;
    if (owner === "all" && early.has(i.resident_id ?? "")) return false;
    if (owner !== "all" && owner !== (i.resident_id ? `r:${i.resident_id}` : i.project_id ? `p:${i.project_id}` : "none")) return false;
    if (person !== "all" && !l.ids.includes(person)) return false;
    if (type !== "all" && i.content_type !== type) return false;
    return !late || l.late > 0;
  }), [lines, words, owner, person, type, late, early]);
  const going = seen.filter((l) => !stopped(l.item)), off = seen.filter((l) => stopped(l.item)), mine = going.filter((l) => l.mine);
  const order = (a: Line, b: Line) => Number(a.item.stage === "Archived") - Number(b.item.stage === "Archived") || Number(b.mine) - Number(a.mine) || b.late - a.late || (a.item.posted_at && b.item.posted_at ? b.item.posted_at.localeCompare(a.item.posted_at) : (a.day ?? "9").localeCompare(b.day ?? "9")) || b.item.ref_no - a.item.ref_no;
  const by = (k: Step) => going.filter((l) => STEPS[stepIndex(l.item.stage)]?.key === k).sort(order);
  const view: View = chosen ?? (lines.some((l) => l.mine && !stopped(l.item)) ? "mine" : "board");
  const paths = useMemo(() => Object.values(s.video).map((v) => v.path), [s.video]), covers = useCovers(paths);
  const pic = (l: Line): Line => { const v = s.video[l.item.id]; return v && covers[v.path] ? { ...l, cover: covers[v.path] } : l; };
  const cut = (k: string, l: Line[]) => l.slice(0, more[k] ?? PAGE).map(pic);
  const Rest = ({ k, n }: { k: string; n: number }) => { const at = more[k] ?? PAGE; return n > at ? <button type="button" onClick={() => setMore({ ...more, [k]: at + 24 })} className="focus-ring min-h-11 w-full rounded-lg text-[15px] font-bold text-signal">Show {Math.min(24, n - at)} more</button> : null; };
  /* "My move" is grouped by the job, so ten cuts to watch sit together. */
  const jobs = [...new Set(mine.slice().sort((a, b) => stepIndex(b.item.stage) - stepIndex(a.item.stage)).map((l) => l.move.what))];
  const lateN = lines.filter((l) => l.late > 0).length, inUse = [owner !== "all", person !== "all", late].filter(Boolean).length;
  const add = s.content, rank = (t: string) => (TYPE_NAMES.includes(t) ? TYPE_NAMES.indexOf(t) : 99), kinds = [...new Set(s.items.map((i) => i.content_type))].sort((a, b) => rank(a) - rank(b));

  /* Older links use ?ref=. The post has its own page now. */
  const old = params.get("ref");
  if (old) return <Navigate to={`/app/content/${old}`} replace />;
  return (
    <AppShell eyebrow="Content">
      <Seo title="Content · Site 99" description="Every piece of content, from idea to numbers." path="/app/content" noindex />
      <PageHeader title="Content pipeline" actions={add ? <button type="button" onClick={() => setAdding(true)} className={cn(red, "max-md:w-full")}><Plus className="h-5 w-5" aria-hidden />New content</button> : undefined} />
      <div className="mb-4 grid gap-3">
        <Segmented<View> value={view} onChange={setView} options={[{ value: "mine", label: "My move", count: mine.length }, { value: "board", label: phone ? "All" : "Board", count: going.length }, ...(phone ? [] : [{ value: "list" as View, label: "List" }]), { value: "stopped", label: "Stopped", count: off.length }]} />
        <FilterBar className="mb-0">
          <SearchInput value={q} onChange={setQ} placeholder="Search by name, client or number" />
          <MoreFilters inUse={inUse}>
            <SelectFilter label="Client" value={owner} onChange={setOwner} options={[{ value: "all", label: "Every client" }, ...s.clients.map((c) => ({ value: `r:${c.id}`, label: c.prospect ? `${c.name} (not signed yet)` : c.name })), ...s.projects.map((p) => ({ value: `p:${p.id}`, label: `${p.title}, project` })), { value: "none", label: "No client yet" }]} />
            <SelectFilter label="Person" value={person} onChange={setPerson} options={[{ value: "all", label: "Everyone" }, ...s.staff.map((p) => ({ value: p.id, label: p.name }))]} />
            {(lateN > 0 || late) && <button type="button" aria-pressed={late} onClick={() => setLate((v) => !v)} className={cn("tab-btn focus-ring", late ? "hero-ink" : "text-signal")}>Late {lateN}</button>}
          </MoreFilters>
        </FilterBar>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 md:mx-0 md:px-0" role="group" aria-label="Type">{[["all", "Every type"], ...kinds.map((t) => [t, typeShort(t)])].map(([k, l]) => <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={cn("tab-btn focus-ring shrink-0", type === k && "hero-ink")}>{l}{k !== "all" && <span className="num font-semibold">{lines.filter((x) => x.item.content_type === k && !stopped(x.item) && (owner !== "all" || !early.has(x.item.resident_id ?? ""))).length}</span>}</button>)}</div>
      </div>

      {!s.ready ? (s.error ? <Empty>This could not load. Check your internet.</Empty> : <div className="grid gap-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="surface h-24 animate-pulse" />)}</div>)
        : view === "mine" ? (jobs.length ? <div className="grid gap-6">{jobs.map((j) => { const l = mine.filter((x) => x.move.what === j).sort(order); return <section key={j}><h2 className="mb-2 flex items-baseline justify-between gap-3 text-lg font-extrabold tracking-tight">{j}<span className="num text-sm font-semibold text-ink-soft">{l.length}</span></h2><List rows={cut(`m${j}`, l)} today={s.today} /><Rest k={`m${j}`} n={l.length} /></section>; })}</div> : <Empty>{inUse || words || type !== "all" ? "Nothing here matches." : "Nothing is waiting on you. Open the board to see everyone's work."}</Empty>)
        : view === "stopped" ? (off.length ? <><List rows={cut("off", off)} today={s.today} /><Rest k="off" n={off.length} /></> : <Empty>Nothing has been stopped.</Empty>)
        : view === "list" || phone ? (
          <>
            <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Step">{[{ key: "all" as const, label: "Every step" }, ...STEPS].map((x) => <button key={x.key} type="button" aria-pressed={step === x.key} onClick={() => setStep(x.key)} className={cn("tab-btn focus-ring", step === x.key && "hero-ink")}>{x.label}{x.key !== "all" && <span className="num font-semibold">{by(x.key).length}</span>}</button>)}</div>
            <div className="grid gap-6">{STEPS.filter((x) => (step === "all" || step === x.key) && by(x.key).length).map((x) => { const l = by(x.key); return <section key={x.key}><h2 className="mb-2 flex items-baseline justify-between gap-3 text-lg font-extrabold tracking-tight">{x.label}<span className="text-sm font-medium text-ink-soft">{x.note}</span></h2><List rows={cut(x.key, l)} today={s.today} hint /><Rest k={x.key} n={l.length} /></section>; })}</div>
            {!STEPS.some((x) => (step === "all" || step === x.key) && by(x.key).length) && <Empty>Nothing here matches.</Empty>}
          </>
        ) : (
          <div className="-mx-1 overflow-x-auto px-1 pb-3"><div className="grid min-w-[1064px] grid-cols-6 items-start gap-3">{STEPS.map((x) => { const l = by(x.key); return (
            <section key={x.key} aria-label={x.label} className="min-w-0 rounded-xl bg-paper-sunken p-2.5">
              <header className="mb-2.5 px-1"><h2 className="flex items-baseline justify-between text-[17px] font-extrabold tracking-tight">{x.label}<span className="num text-sm font-bold text-ink-soft">{l.length}</span></h2><p className="text-[13px] text-ink-soft">{x.note}</p></header>
              <ul className="grid grid-cols-1 gap-2.5">{cut(x.key, l).map((i) => <PieceCard key={i.item.id} l={i} today={s.today} />)}</ul>
              {!l.length && <p className="px-1 pb-2 text-sm text-ink-soft">Nothing here.</p>}
              <Rest k={x.key} n={l.length} />
            </section>
          ); })}</div></div>
        )}
      <NewIdea open={adding && add} onClose={() => setAdding(false)} clients={s.clients} projects={s.projects} userId={s.userId} owner={owner.includes(":") ? owner : undefined} onSaved={s.refresh} />
    </AppShell>
  );
}
