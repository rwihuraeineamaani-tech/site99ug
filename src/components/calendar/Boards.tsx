import { lazy, Suspense } from "react";
import { Faces } from "@/components/content/bits";
import { KindIcon, day } from "@/components/calendar/kit";
import type { Person } from "@/hooks/useStudio";
import { addDays, type CalendarEntry, type EntryKind } from "@/lib/calendarFeed";
import { holidayOn, keptFree, marks, ownerOf, squares, type Mark } from "@/lib/planner";
import { cn } from "@/lib/utils";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type Board = { byDay: Map<string, CalendarEntry[]>; everything: Map<string, CalendarEntry[]>; kind: EntryKind | "all"; color: Map<string, string>; today: string; phone: boolean; loading: boolean; onDay: (d: string) => void };
const shade = (m: Mark, color: Map<string, string>) => (m.owner ? color.get(m.owner) : undefined) ?? (m.kind === "event" ? "#c0267a" : "#4a5568");

/** What a screen reader says for a day. */
function spoken(d: string, p: ReturnType<typeof marks>, off: boolean) {
  const h = holidayOn(d);
  return [day(d, { weekday: "long", day: "numeric", month: "long" }), h, ...p.pills.map((m) => m.full), p.posts ? `${p.posts} ${p.posts === 1 ? "post" : "posts"}` : "", off ? "kept free" : ""].filter(Boolean).join(", ");
}

/* The squares are small, so the labels in them use a narrower font: more of each name fits. */
/** Six months on one page. Every client filmed has one colour, holidays are red, and days kept free are darker. */
export function MonthsBoard({ months, ...b }: Board & { months: string[] }) {
  return (
    <div className={cn("grid gap-3.5 transition-opacity md:grid-cols-2 xl:grid-cols-3", b.loading && "opacity-60")} aria-busy={b.loading}>
      {months.map((m) => (
        <section key={m} aria-label={day(m, { month: "long", year: "numeric" })} className="surface !p-2.5">
          <h3 className="mb-2 px-1 text-lg font-extrabold tracking-tight">{day(m, { month: "long" })}{m.slice(5, 7) === "01" || m === months[0] ? <span className="num ml-1.5 font-semibold text-ink-soft">{m.slice(0, 4)}</span> : null}</h3>
          <div className="mb-1 grid grid-cols-7 gap-[2px]">{DOW.map((d) => <span key={d} aria-hidden className="truncate px-1 text-xs font-semibold text-ink-soft">{b.phone ? d.slice(0, 1) : d}</span>)}</div>
          <div className="grid grid-cols-7 gap-[2px]">
            {squares(m).map((d, i) => {
              if (!d) return <span key={i} aria-hidden />;
              const p = marks(b.byDay.get(d) ?? [], b.kind), off = keptFree(b.everything.get(d) ?? []).length > 0, h = holidayOn(d), fit = h ? 1 : 2, more = p.pills.length - fit;
              return (
                <button key={d} type="button" data-day={d} aria-label={spoken(d, p, off)} onClick={() => b.onDay(d)} className={cn("focus-ring flex min-h-[64px] min-w-0 flex-col items-stretch gap-[2px] rounded-md px-[2px] pb-[2px] pt-1 text-left transition-colors hover:ring-1 hover:ring-rule-strong", off ? "bg-rule-strong/45" : "bg-paper-sunken", d === b.today && "ring-2 ring-signal hover:ring-2 hover:ring-signal", d < b.today && "opacity-60")}>
                  <span className={cn("num px-0.5 pb-[1px] text-[13px] font-bold leading-none", d === b.today ? "text-signal" : "text-ink")}>{Number(d.slice(8))}</span>
                  {h && <span className="line-clamp-3 px-0.5 text-[10.5px] font-semibold leading-[1.15] tracking-tight text-signal [font-family:Arial,Helvetica,sans-serif]">{h.replace("(expected)", "(exp.)").replace("Liberation Day", "Liber\u00adation Day")}</span>}
                  {p.pills.slice(0, more > 1 ? fit - 1 || 1 : fit).map((x) => <span key={x.key} title={x.full} className="block overflow-hidden whitespace-nowrap rounded px-[3px] py-[2px] text-[11px] font-bold leading-[1.35] tracking-tight [font-family:Arial,Helvetica,sans-serif] text-white ring-1 ring-white/10" style={{ background: shade(x, b.color) }}>{x.text}</span>)}
                  {p.pills.length > (more > 1 ? fit - 1 || 1 : fit) && <span className="text-[11px] font-bold leading-none text-ink">+{p.pills.length - (more > 1 ? fit - 1 || 1 : fit)}</span>}
                  {p.posts > 0 && p.pills.length + (h ? 1 : 0) < 2 && <span className="truncate text-[11px] font-medium leading-tight text-ink-soft">{p.posts} {b.phone ? "" : p.posts === 1 ? "post" : "posts"}{b.phone && <i aria-hidden className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-[#1f6feb]" />}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Four weeks on one page, with the details a crew needs: when, where, who and whether it is confirmed. */
export function WeeksBoard({ weeks, person, ...b }: Board & { weeks: string[]; person: (id: string) => Person | null }) {
  const card = (e: CalendarEntry) => {
    const c = e.kind === "shoot" ? b.color.get(ownerOf(e)) ?? "#4a5568" : null;
    const line = [e.kind === "shoot" && e.time ? `Call ${e.time.slice(0, 5)}` : e.time?.slice(0, 5), e.kind === "post" ? e.client : e.kind === "shoot" ? e.note : ""].filter(Boolean).join(", ");
    if (c) return <span key={e.id} className="block overflow-hidden rounded-md text-white" style={{ background: c }}><span className="block p-2"><span className="line-clamp-2 break-words text-sm font-bold leading-snug">{e.title}</span>{line && <span className="mt-0.5 line-clamp-2 break-words text-[13px] leading-snug">{line}</span>}{(e.status || !!e.people?.length) && <span className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">{e.status && <span className="rounded bg-white/20 px-1.5 py-0.5 text-xs font-bold">{e.status.text}</span>}<Faces people={(e.people ?? []).map(person)} max={3} size="h-5 w-5 text-[9px] !ring-1" /></span>}</span></span>;
    return <span key={e.id} className="block rounded-md bg-paper-raised p-2"><span className="flex items-start gap-1.5"><KindIcon e={e} className="!h-[18px] !w-[18px] !rounded-[5px]" /><span className="line-clamp-2 min-w-0 break-words text-[13px] font-semibold leading-snug text-ink">{e.title}</span></span>{line && <span className="mt-0.5 line-clamp-1 text-[13px] text-ink-soft">{line}</span>}</span>;
  };
  return (
    <div className={cn("grid gap-3.5 transition-opacity", b.loading && "opacity-60")} aria-busy={b.loading}>
      {weeks.map((w) => {
        const days = Array.from({ length: 7 }, (_, i) => addDays(w, i)), end = days[6], shoots = days.reduce((n, d) => n + (b.byDay.get(d) ?? []).filter((e) => e.kind === "shoot").length, 0);
        return (
          <section key={w} aria-label={`Week of ${day(w, { day: "numeric", month: "long" })}`} className="surface !p-3 md:!p-3.5">
            <div className="mb-2 flex items-baseline justify-between gap-3 px-0.5"><h3 className="text-lg font-extrabold tracking-tight">{day(w, w.slice(0, 7) === end.slice(0, 7) ? { day: "numeric" } : { day: "numeric", month: "long" })} to {day(end, { day: "numeric", month: "long" })}{days.includes(b.today) && <span className="ml-2 align-middle text-sm font-bold text-signal">This week</span>}</h3><span className="shrink-0 text-sm text-ink-soft">{shoots ? `${shoots} ${shoots === 1 ? "shoot" : "shoots"}` : "No shoots"}</span></div>
            <div className="grid gap-[3px] md:grid-cols-7">
              {days.map((d) => {
                const l = b.byDay.get(d) ?? [], off = keptFree(b.everything.get(d) ?? []), h = holidayOn(d), seen = l.filter((e) => !off.includes(e)), max = b.phone ? 6 : 4;
                return (
                  <button key={d} type="button" data-day={d} aria-label={spoken(d, marks(l, b.kind), off.length > 0)} onClick={() => b.onDay(d)} className={cn("focus-ring flex min-w-0 gap-3 rounded-md p-2 text-left transition-colors hover:ring-1 hover:ring-rule-strong max-md:min-h-[52px] max-md:items-start md:min-h-[150px] md:flex-col md:gap-1.5", off.length ? "bg-rule-strong/45" : "bg-paper-sunken", d === b.today && "ring-2 ring-signal hover:ring-2 hover:ring-signal", d < b.today && "opacity-60")}>
                    <span className="flex shrink-0 items-baseline gap-1.5 max-md:w-[3.9rem] md:justify-between"><span className="text-[13px] font-semibold text-ink-soft">{day(d, { weekday: "short" })}</span><span className={cn("num text-base font-extrabold", d === b.today ? "text-signal" : "text-ink")}>{Number(d.slice(8))}</span></span>
                    <span className="grid min-w-0 flex-1 content-start gap-1.5">
                      {h && <span className="text-[13px] font-bold leading-snug text-signal">{h}</span>}
                      {off.length > 0 && <span className="line-clamp-2 text-[13px] leading-snug text-ink">{[...new Set(off.map((e) => person(e.userId as string)?.name.split(" ")[0] ?? "Someone"))].join(", ")} not free</span>}
                      {seen.slice(0, max).map(card)}
                      {seen.length > max && <span className="text-[13px] font-bold text-signal">{seen.length - max} more</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Whose colour is whose. Pressing a name shows only that client. */
export function Legend({ clients, color, value, onPick }: { clients: { id: string; name: string; n: number }[]; color: Map<string, string>; value: string; onPick: (id: string) => void }) {
  return (
    <div className="mb-3.5 grid gap-2">
      {clients.length > 0 && <div role="group" aria-label="Clients" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">{clients.map((c) => <button key={c.id} type="button" aria-pressed={value === c.id} onClick={() => onPick(value === c.id ? "all" : c.id)} className={cn("tab-btn focus-ring shrink-0", value === c.id && "!border-signal !text-signal")}><i aria-hidden className="h-3.5 w-3.5 shrink-0 rounded" style={{ background: color.get(c.id) ?? "#4a5568" }} />{c.name}<span className="num text-ink-soft">{c.n}</span></button>)}</div>}
      <p className="text-sm text-ink-soft">Darker days are kept free: someone marked the whole day "Do not schedule". Red names are public holidays.</p>
    </div>
  );
}

const PlanOnDay = lazy(() => import("@/components/calendar/PlanOnDay"));
/** Loads the shoot planner only when somebody asks for it. */
export const PlanShoot = (p: { date: string; client?: string; onClose: () => void; onSaved: () => void }) => <Suspense fallback={null}><PlanOnDay {...p} /></Suspense>;
