import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader, Segmented, SelectFilter } from "@/components/system";
import { MoreFilters } from "@/components/system/FilterBar";
import BlockDialog from "@/components/calendar/BlockDialog";
import CalendarItemDialog from "@/components/calendar/CalendarItemDialog";
import { Legend, MonthsBoard, PlanShoot, WeeksBoard } from "@/components/calendar/Boards";
import { CellLine, DayRow, DaySheet, KINDS, KindIcon, day } from "@/components/calendar/kit";
import { PlatformRow } from "@/components/content/PlatformIcons";
import { red } from "@/components/content/bits";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMyRoles } from "@/hooks/useMyRoles";
import { useStudio } from "@/hooks/useStudio";
import { addDays, loadCalendar, monthGridRange, weekStart, type CalendarData, type CalendarEntry, type EntryKind } from "@/lib/calendarFeed";
import type { CalendarItem } from "@/lib/calendar";
import { describeRepeat, timeLabel, type AvailabilityBlock } from "@/lib/recurrence";
import { colorsFor, holidayOn, monthFrom } from "@/lib/planner";
import { kampalaToday } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

type View = "months" | "month" | "weeks" | "list";
const VIEWS: { value: View; label: string }[] = [{ value: "months", label: "Months" }, { value: "month", label: "Month" }, { value: "weeks", label: "Weeks" }, { value: "list", label: "List" }];
const KEEP = "site99:calendar-view";
/** The link decides first, then the page this person used last on this device. */
const firstView = (): View => { const ask = new URLSearchParams(window.location.search).get("view"); let was: string | null = null; try { was = localStorage.getItem(KEEP); } catch { /* private window */ } return VIEWS.find((v) => v.value === ask)?.value ?? VIEWS.find((v) => v.value === was)?.value ?? "month"; };
const NONE: CalendarData = { entries: [], blocks: [], residents: [], people: [], calendarItems: [], undated: [] };
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/* Shoots and posts come first in a square: they are what the company runs on. */
const RANK: EntryKind[] = ["shoot", "post", "event", "task", "personal", "numbers", "busy"];
const words = (d: string, today: string) => (d === today ? `Today, ${day(d, { weekday: "long", day: "numeric" })}` : day(d, { weekday: "long", day: "numeric", month: "long" }).replace(",", ""));

export default function CalendarPage() {
  const { userId, isLeadership } = useMyRoles();
  const s = useStudio(), phone = useIsMobile(), today = kampalaToday();
  const [view, setView] = useState<View>(firstView), [anchor, setAnchor] = useState(today), [data, setData] = useState<CalendarData>(NONE), [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<EntryKind | "all">("all"), [person, setPerson] = useState("all"), [client, setClient] = useState("all"), [picked, setPicked] = useState<string | null>(null), [max, setMax] = useState(10);
  const [planOn, setPlanOn] = useState<string | null>(null);
  const [itemOpen, setItemOpen] = useState(false), [editingItem, setEditingItem] = useState<CalendarItem | null>(null), [itemDate, setItemDate] = useState(today);
  const [blockOpen, setBlockOpen] = useState(false), [editingBlock, setEditingBlock] = useState<AvailabilityBlock | null>(null);
  const range = useMemo(() => (view === "weeks" ? { from: weekStart(anchor), to: addDays(weekStart(anchor), 27) } : view === "months" ? { from: monthFrom(anchor, 0), to: addDays(monthFrom(anchor, 6), -1) } : view === "list" ? { from: today, to: addDays(today, 60) } : monthGridRange(anchor)), [view, anchor, today]);
  const refresh = useCallback(async () => { setLoading(true); setData(await loadCalendar(range.from, range.to)); setLoading(false); }, [range.from, range.to]);
  useEffect(() => { void refresh(); }, [refresh]);

  const shown = useMemo(() => data.entries.filter((e) => (kind === "all" || e.kind === kind) && (client === "all" || e.residentId === client) && (person === "all" || e.userId === person || e.people?.includes(person))), [data.entries, kind, client, person]);
  const byDay = useMemo(() => { const m = new Map<string, CalendarEntry[]>(); shown.forEach((e) => m.set(e.date, [...(m.get(e.date) ?? []), e])); m.forEach((l) => l.sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind) || (a.time ?? "99").localeCompare(b.time ?? "99"))); return m; }, [shown]);
  const days = useMemo(() => { const out: string[] = []; for (let d = range.from; d <= range.to; d = addDays(d, 1)) out.push(d); return out; }, [range]);
  const month = anchor.slice(0, 7), undated = data.undated.filter((u) => client === "all" || u.residentId === client);
  const title = view === "list" ? "Next 60 days" : view === "weeks" ? `${day(range.from, { day: "numeric", month: "short" })} to ${day(range.to, { day: "numeric", month: "short" })}` : view === "months" ? `${day(range.from, { month: "long", ...(range.from.slice(0, 4) === range.to.slice(0, 4) ? {} : { year: "numeric" }) })} to ${day(range.to, { month: "long", year: "numeric" })}` : day(anchor, { month: "long", year: "numeric" });
  const step = (n: 1 | -1) => setAnchor((c) => { return view === "weeks" ? addDays(c, n * 28) : monthFrom(c, view === "months" ? n * 6 : n); });
  const look = (v: View) => { setView(v); try { localStorage.setItem(KEEP, v); } catch { /* private window */ } };
  const wide = view === "months" || view === "weeks", color = useMemo(() => colorsFor([...data.residents].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id)).map((r) => r.id)), [data.residents]);
  const everything = useMemo(() => { const m = new Map<string, CalendarEntry[]>(); data.entries.forEach((e) => m.set(e.date, [...(m.get(e.date) ?? []), e])); return m; }, [data.entries]);
  const legend = useMemo(() => { const m = new Map<string, number>(); data.entries.filter((e) => e.kind === (kind === "post" ? "post" : "shoot") && e.residentId && e.date >= range.from && e.date <= range.to).forEach((e) => m.set(e.residentId as string, (m.get(e.residentId as string) ?? 0) + 1)); return data.residents.filter((r) => m.has(r.id)).map((r) => ({ id: r.id, name: r.name, n: m.get(r.id) as number })); }, [data, kind, range]);
  const board = { byDay, everything, kind, color, today, phone, loading, onDay: setPicked };
  const add = (d: string) => { setPicked(null); setEditingItem(null); setItemDate(d); setItemOpen(true); };
  const edit = (e: CalendarEntry) => { const i = e.calendarItem; if (!i || i.owner_user_id !== userId) return; setPicked(null); setEditingItem(i); setItemDate(i.start_date); setItemOpen(true); };
  const block = (b: AvailabilityBlock | null) => { setEditingBlock(b); setBlockOpen(true); };
  const mine = data.blocks.filter((b) => b.owner_user_id === userId), theirs = data.blocks.filter((b) => b.owner_kind === "resident");
  const say = (d: string) => `${day(d, { weekday: "long", day: "numeric", month: "long" })}, ${(byDay.get(d) ?? []).length || "no"} ${(byDay.get(d) ?? []).length === 1 ? "thing" : "things"}`;
  /* On a phone the month is followed by what is coming, so it is useful before any tap. */
  const from = month === today.slice(0, 7) || view === "list" ? today : range.from, listed = days.filter((d) => d >= from && (view === "list" || d.slice(0, 7) === month) && byDay.get(d)?.length);

  return (
    <AppShell eyebrow="Calendar">
      <Seo title="Calendar · Site 99" description="Shoots, posts, work and your own plans." path="/app/calendar" noindex />
      <PageHeader title="Calendar" actions={<button type="button" onClick={() => add(today)} className={cn(red, "max-md:hidden")}><CalendarPlus className="h-5 w-5" aria-hidden />Add to my calendar</button>} />
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <h2 className="w-full text-[22px] font-extrabold tracking-tight md:w-auto md:pr-2 md:text-2xl" aria-live="polite">{title}</h2>
        {view !== "list" && <div className="flex items-center gap-1.5 max-md:flex-1"><button type="button" onClick={() => step(-1)} aria-label={view === "weeks" ? "4 weeks before" : view === "months" ? "6 months before" : "Month before"} className="tab-btn focus-ring !px-3"><ChevronLeft className="h-5 w-5" aria-hidden /></button><button type="button" onClick={() => setAnchor(today)} className="tab-btn focus-ring">Today</button><button type="button" onClick={() => step(1)} aria-label={view === "weeks" ? "4 weeks after" : view === "months" ? "6 months after" : "Month after"} className="tab-btn focus-ring !px-3"><ChevronRight className="h-5 w-5" aria-hidden /></button></div>}
        <Segmented<View> className="md:ml-auto" value={view} onChange={look} options={VIEWS} />
      </div>
      <div className="mb-4 grid gap-2.5">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Show">
          <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} className={cn("tab-btn focus-ring", kind === "all" && "hero-ink")}>All</button>
          {KINDS.map((k) => <button key={k.key} type="button" aria-pressed={kind === k.key} onClick={() => setKind(kind === k.key ? "all" : k.key)} className={cn("tab-btn focus-ring", kind === k.key && "hero-ink")}><k.icon className="h-4 w-4" aria-hidden />{k.label}</button>)}
        </div>
        <div className="flex flex-wrap gap-2"><MoreFilters inUse={Number(client !== "all") + Number(person !== "all")}>
          <SelectFilter label="Client" value={client} onChange={setClient} options={[{ value: "all", label: "Every client" }, ...data.residents.map((r) => ({ value: r.id, label: r.name }))]} />
          <SelectFilter label="Person" value={person} onChange={setPerson} options={[{ value: "all", label: "Everyone" }, ...(userId ? [{ value: userId, label: "Me" }] : []), ...s.people.filter((p) => p.id !== userId).map((p) => ({ value: p.id, label: p.name }))]} />
        </MoreFilters></div>
      </div>

      {wide && <Legend clients={legend} color={color} value={client} onPick={setClient} />}
      {view === "months" && <MonthsBoard {...board} months={Array.from({ length: 6 }, (_, i) => monthFrom(anchor, i))} />}
      {view === "weeks" && <WeeksBoard {...board} weeks={Array.from({ length: 4 }, (_, i) => addDays(range.from, i * 7))} person={s.person} />}
      {view === "month" && (
        <div className={cn("surface overflow-hidden !p-0 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
          <div className="grid grid-cols-7 border-b border-rule">{DOW.map((d) => <div key={d} className="py-2 text-center text-[13px] font-semibold text-ink-soft">{phone ? d.slice(0, 1) : d}</div>)}</div>
          <div className="grid grid-cols-7">{days.map((d, i) => {
            const l = byDay.get(d) ?? [], out = d.slice(0, 7) !== month, fit = phone ? 4 : 3;
            const apps = [...new Set(l.filter((e) => e.kind === "post").flatMap((e) => (e.platforms?.length ? e.platforms : ["Post"])))], rest = l.filter((e) => e.kind !== "post"), dots = [...rest.filter((e) => e.kind === "shoot").slice(0, 1), ...rest.filter((e) => e.kind !== "shoot")];
            return (
              <button key={d} type="button" aria-label={say(d)} onClick={() => setPicked(d)} className={cn("focus-ring flex min-w-0 flex-col items-stretch border-rule p-1 text-left align-top transition-colors hover:bg-paper-sunken/70 md:min-h-[132px] md:p-1.5", i % 7 !== 6 && "border-r", i < 35 && "border-b", phone ? "min-h-[82px] items-center" : "", out && "opacity-40")}>
                <span className={cn("num round mb-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold", d === today ? "bg-signal text-white" : "text-ink")}>{Number(d.slice(8))}</span>
                {holidayOn(d) && <span className={cn("font-semibold leading-tight text-signal", phone ? "sr-only" : "mb-1 truncate px-1 text-[13px]")}>{holidayOn(d)}</span>}
                {phone ? <span className="grid grid-cols-2 gap-[3px]">{dots.slice(0, apps.length ? 2 : fit).map((e) => <KindIcon key={e.id} e={e} className="!h-[18px] !w-[18px] !rounded-[5px]" />)}{apps.slice(0, fit - Math.min(dots.length, 2)).map((p) => <KindIcon key={p} e={{ kind: "post", platforms: p === "Post" ? [] : [p] } as CalendarEntry} className="!h-[18px] !w-[18px] !rounded-[5px]" />)}</span>
                  : <span className="grid grid-cols-1 gap-1">{l.slice(0, l.length > fit ? fit - 1 : fit).map((e) => <CellLine key={e.id} e={e} person={s.person} />)}{l.length > fit && <span className="px-1 text-[13px] font-bold text-signal">{l.length - fit + 1} more</span>}</span>}
              </button>
            );
          })}</div>
        </div>
      )}

      {(view === "list" || (phone && view === "month")) && (
        <div className="mt-5 grid gap-5">
          {listed.slice(0, max).map((d) => <section key={d}><button type="button" onClick={() => setPicked(d)} className="focus-ring mb-1.5 flex min-h-9 w-full items-center justify-between rounded-md text-left text-lg font-extrabold tracking-tight">{words(d, today)}<ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></button><ul className="surface divide-y divide-rule px-3.5 md:px-4">{(byDay.get(d) ?? []).map((e) => <DayRow key={e.id} e={e} person={s.person} onEdit={edit} />)}</ul></section>)}
          {!listed.length && !loading && <p className="surface p-7 text-center text-base text-ink-soft">{view === "list" ? "Nothing planned in the next 60 days." : "Nothing more this month."}</p>}
          {listed.length > max && <button type="button" onClick={() => setMax(max + 14)} className="focus-ring min-h-12 rounded-lg text-base font-bold text-signal">Show later days</button>}
        </div>
      )}

      {(kind === "all" || kind === "post") && undated.length > 0 && (
        <details className="surface group mt-5 !p-0"><summary className="focus-ring flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 text-base font-bold [&::-webkit-details-marker]:hidden"><span>No posting day yet<span className="num ml-2 text-ink-soft">{undated.length}</span></span><ChevronDown className="h-5 w-5 text-ink-faint transition-transform group-open:rotate-180" aria-hidden /></summary>
          <p className="px-4 pb-2 text-[15px] text-ink-soft">Press a day in the calendar to put one of these on it.</p>
          <ul className="max-h-[420px] divide-y divide-rule overflow-y-auto border-t border-rule px-4">{undated.map((u) => <li key={u.id}><Link to={`/app/content/${u.ref_no}`} className="focus-ring flex min-h-[56px] items-center gap-3 rounded-md py-2"><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{u.title}</span><span className="block truncate text-sm text-ink-soft">{u.client}</span></span><PlatformRow list={u.platforms} /></Link></li>)}</ul>
        </details>
      )}
      {(isLeadership || mine.length > 0) && (
        <details className="surface group mt-3 !p-0"><summary className="focus-ring flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 text-base font-bold [&::-webkit-details-marker]:hidden">Days people are not free<ChevronDown className="h-5 w-5 text-ink-faint transition-transform group-open:rotate-180" aria-hidden /></summary>
          <div className="border-t border-rule px-4 pb-4"><ul className="divide-y divide-rule">{[...mine, ...(isLeadership ? theirs : [])].map((b) => <li key={b.id}><button type="button" onClick={() => block(b)} className="focus-ring flex min-h-[56px] w-full items-center gap-3 rounded-md py-2 text-left"><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{b.owner_kind === "resident" ? `${data.residents.find((r) => r.id === b.resident_id)?.name ?? "Client"}, ` : ""}{b.title}</span><span className="block truncate text-sm text-ink-soft">{describeRepeat(b)}, {timeLabel(b)}</span></span><ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></button></li>)}</ul>
            {!mine.length && !theirs.length && <p className="py-3 text-[15px] text-ink-soft">Nobody has blocked a day.</p>}
            {isLeadership && <button type="button" onClick={() => block(null)} className="tab-btn focus-ring mt-2">Block a day for a client</button>}</div>
        </details>
      )}
      <DaySheet date={picked} entries={picked ? byDay.get(picked) ?? [] : []} person={s.person} undated={undated} canPlan={s.content && !!picked && picked >= today} onShoot={s.content && !!picked && picked >= today ? (d) => { setPicked(null); setPlanOn(d); } : undefined} onClose={() => setPicked(null)} onAdd={add} onEdit={edit} onSaved={() => { void refresh(); void s.refresh(); }} />
      {planOn && <PlanShoot date={planOn} client={client === "all" ? undefined : `r:${client}`} onClose={() => setPlanOn(null)} onSaved={() => { setPlanOn(null); void refresh(); }} />}
      <CalendarItemDialog open={itemOpen} onOpenChange={setItemOpen} onSaved={refresh} defaultDate={itemDate} editing={editingItem} />
      <BlockDialog open={blockOpen} onOpenChange={setBlockOpen} onSaved={refresh} userId={userId} residents={data.residents} canBlockClients={isLeadership} defaultDate={itemDate} editing={editingBlock} />
    </AppShell>
  );
}
