import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Label, red, soft } from "@/components/content/bits";
import { area, f } from "@/components/plans/PlanForms";
import type { Plans } from "@/hooks/usePlans";
import { addDays, loadCalendar, type CalendarEntry } from "@/lib/calendarFeed";
import { POST_TYPES, TYPE_NAMES } from "@/lib/making";
import { holidayOn, keptFree, monthFrom, squares } from "@/lib/planner";
import { addIdeas, addShoots, filmingMonths, readIdeas, spread, type Idea, type Plan } from "@/lib/plans";
import { niceDay } from "@/lib/studio";
import { cn } from "@/lib/utils";

/** Paste the ideas from the plan or the board, check them, and they become posts. */
export function AddIdeas({ p, plan, open, onClose }: { p: Plans; plan: Plan; open: boolean; onClose: () => void }) {
  const [text, setText] = useState(""), [type, setType] = useState(TYPE_NAMES[0]), [list, setList] = useState<Idea[] | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setText(""); setList(null); setType(TYPE_NAMES[0]); } }, [open]);
  const found = useMemo(() => readIdeas(text, type, plan.starts_on, plan.ends_on), [text, type, plan.starts_on, plan.ends_on]);
  const have = useMemo(() => new Set(p.st.items.filter((i) => i.resident_id === plan.resident_id).map((i) => i.title.trim().toLowerCase())), [p.st.items, plan.resident_id]);
  const set = (i: number, c: Partial<Idea>) => setList((l) => l && l.map((x, k) => (k === i ? { ...x, ...c } : x)));
  const many = (n: number) => `${n} ${n === 1 ? "idea" : "ideas"}`;
  const save = async () => { if (!list) return; setBusy(true); try { await addIdeas(plan, list, p.st.userId); toast.success(`${many(list.length)} added to the pipeline.`); onClose(); await p.refresh(); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  return (
    <Panel title={list ? `Check ${many(list.length)}` : "Add ideas"} sub={list ? undefined : "One idea on each line. Paste them straight from the plan."} open={open} onClose={() => !busy && onClose()}>
      {list ? (
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <ul className="grid gap-2.5">{list.map((x, i) => (
            <li key={i} className="rounded-lg bg-paper-sunken p-2.5">
              <div className="flex items-center gap-2"><input aria-label={`Name of idea ${i + 1}`} required value={x.title} maxLength={200} onChange={(e) => set(i, { title: e.target.value })} className="field min-h-11 w-full text-base font-semibold" /><button type="button" aria-label={`Take out ${x.title}`} onClick={() => setList(list.length > 1 ? list.filter((_, k) => k !== i) : null)} className="focus-ring grid h-11 w-9 shrink-0 place-items-center rounded-lg"><X className="h-5 w-5" aria-hidden /></button></div>
              <div className="mt-2 grid grid-cols-2 gap-2"><select aria-label={`Type of idea ${i + 1}`} value={x.type} onChange={(e) => set(i, { type: e.target.value })} className="field min-h-11 w-full text-base">{POST_TYPES.map((t) => <option key={t.type} value={t.type}>{t.short}</option>)}</select><input type="date" aria-label={`Post day of idea ${i + 1}`} value={x.date} onChange={(e) => set(i, { date: e.target.value })} className="field min-h-11 w-full text-base" /></div>
              {have.has(x.title.trim().toLowerCase()) && <p className="mt-1.5 text-sm font-semibold text-signal">This client already has a post with this name.</p>}
            </li>))}</ul>
          <button type="submit" disabled={busy || list.some((x) => !x.title.trim())} className={red}>{busy ? "Saving" : `Add ${many(list.length)}`}</button>
          <button type="button" disabled={busy} onClick={() => setList(null)} className={soft}>Back to the list</button>
        </form>
      ) : (
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); setList(found.slice(0, 200)); }}>
          <Label text="Ideas" hint="You can start a line with the day and the type."><textarea autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"5 Feb, Reel: Morning prep\nPoster: Weekend offer\nMeet the team"} className={cn(area, "max-h-[45vh]")} /></Label>
          <Label text="Lines without a type are"><select value={type} onChange={(e) => setType(e.target.value)} className={f}>{POST_TYPES.map((t) => <option key={t.type} value={t.type}>{t.short}</option>)}</select></Label>
          <button type="submit" disabled={!found.length} className={red}>{found.length ? `Check ${many(found.length)}` : "Check them"}</button>
        </form>
      )}
    </Panel>
  );
}

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Pick many shoot days on a calendar that shows holidays, days kept free and who else is filmed. */
export function SetShoots({ p, plan, open, onClose }: { p: Plans; plan: Plan; open: boolean; onClose: () => void }) {
  const today = p.st.today, months = useMemo(() => filmingMonths(plan, today), [plan, today]), lastDay = addDays(monthFrom(plan.ends_on, 1), -1), from = monthFrom(today, 0);
  const [month, setMonth] = useState(months[0]), [picked, setPicked] = useState<string[]>([]), [busy, setBusy] = useState(false), each = plan.targets?.shoots ?? 2;
  useEffect(() => { if (open) { setPicked([]); setMonth(months[0]); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const far = lastDay > addDays(monthFrom(months[months.length - 1], 1), -1) ? lastDay : addDays(monthFrom(months[months.length - 1], 1), -1);
  const q = useQuery({ queryKey: ["plan-days", from, far], enabled: open, staleTime: 30_000, queryFn: () => loadCalendar(from, far) });
  const on = useMemo(() => { const m = new Map<string, CalendarEntry[]>(); q.data?.entries.forEach((e) => m.set(e.date, [...(m.get(e.date) ?? []), e])); return m; }, [q.data]);
  const mine = useMemo(() => new Set(p.s.days.filter((d) => d.resident_id === plan.resident_id && d.shoot_date && d.status !== "cancelled").map((d) => d.shoot_date as string)), [p.s.days, plan.resident_id]);
  const look = (d: string) => { const l = on.get(d) ?? []; return { shoots: l.filter((e) => e.kind === "shoot" && e.residentId !== plan.resident_id), free: keptFree(l).length > 0, holiday: holidayOn(d), mine: mine.has(d) }; };
  const suggest = () => {
    const left = (m: string) => Math.max(0, each - [...mine].filter((d) => d.slice(0, 7) === m.slice(0, 7)).length);
    const busyDay = (d: string) => { const x = look(d); return x.shoots.length > 0 || x.free || !!x.holiday || x.mine; };
    const l = months.flatMap((m) => spread([m], left(m), busyDay, today));
    if (!l.length) return void toast.info("These months already have their shoot days.");
    setPicked(l); setMonth(monthFrom(l[0], 0));
  };
  const save = async () => { setBusy(true); try { const n = await addShoots(plan.id, picked); toast.success(n ? `${n} shoot ${n === 1 ? "day" : "days"} added. Confirm each one when it is sure.` : "Those days are on the plan."); onClose(); await p.refresh(); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  const list = [...picked].sort(), name = new Date(`${month}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <Panel title="Set shoot days" sub="Filming is one month before the posts go out." open={open} onClose={() => !busy && onClose()}>
      <div className="grid gap-4">
        <button type="button" disabled={!q.data} onClick={suggest} className={soft}>{q.isError ? "The calendar did not load" : !q.data ? "Loading the calendar" : `Suggest ${each} a month`}</button>
        <div>
          <div className="mb-2 flex items-center justify-between"><button type="button" aria-label="Month before" disabled={month <= from} onClick={() => setMonth(monthFrom(month, -1))} className="ctl focus-ring grid h-11 w-11 place-items-center rounded-lg disabled:opacity-40"><ChevronLeft className="h-5 w-5" aria-hidden /></button><h3 aria-live="polite" className="text-lg font-extrabold tracking-tight">{name}</h3><button type="button" aria-label="Month after" disabled={monthFrom(month, 1) > far} onClick={() => setMonth(monthFrom(month, 1))} className="ctl focus-ring grid h-11 w-11 place-items-center rounded-lg disabled:opacity-40"><ChevronRight className="h-5 w-5" aria-hidden /></button></div>
          <div className="grid grid-cols-7 gap-1">{DOW.map((d) => <span key={d} aria-hidden className="text-center text-xs font-semibold text-ink-soft">{d}</span>)}
            {squares(month).map((d, i) => { if (!d) return <span key={i} aria-hidden />; const x = look(d), hit = picked.includes(d), old = d < today; return (
              <button key={d} type="button" data-pick={d} disabled={old || x.mine} aria-pressed={hit || x.mine} aria-label={[niceDay(d), x.mine ? "already a shoot day" : "", x.holiday ?? "", x.free ? "kept free" : "", ...x.shoots.map((e) => `${e.title} is filmed`)].filter(Boolean).join(", ")} onClick={() => setPicked((l) => (hit ? l.filter((z) => z !== d) : [...l, d]))} className={cn("focus-ring flex h-[52px] flex-col items-center justify-center gap-1 rounded-md text-base font-bold", x.mine ? "hero-ink" : hit ? "bg-signal !text-white" : x.free ? "bg-rule-strong/50" : "bg-paper-sunken", !hit && !x.mine && x.holiday && "text-signal", old && "opacity-40")}>
                <span className="num leading-none">{Number(d.slice(8))}</span><span aria-hidden className="flex h-1.5 gap-0.5">{x.shoots.slice(0, 3).map((e) => <i key={e.id} className={cn("h-1.5 w-1.5 rounded-full", hit ? "bg-white" : "bg-[#1f6feb]")} />)}</span>
              </button>); })}</div>
          <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft"><span><i aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#1f6feb]" />Another client is filmed</span><span><i aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-rule-strong/70 align-[-1px]" />Kept free</span><span className="text-signal">Red is a holiday</span></p>
        </div>
        {list.length > 0 && <div className="flex flex-wrap gap-2">{list.map((d) => <button key={d} type="button" aria-label={`Take out ${niceDay(d)}`} onClick={() => setPicked(picked.filter((z) => z !== d))} className="tab-btn focus-ring">{niceDay(d)}<X className="h-4 w-4" aria-hidden /></button>)}</div>}
        <button type="button" disabled={busy || !list.length} onClick={() => void save()} className={red}>{busy ? "Saving" : list.length ? `Add ${list.length} shoot ${list.length === 1 ? "day" : "days"}` : "Choose the days"}</button>
      </div>
    </Panel>
  );
}
