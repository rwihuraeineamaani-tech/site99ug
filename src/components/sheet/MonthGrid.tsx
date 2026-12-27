import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { weeksOf } from "@/lib/sheetTools";
import { cn } from "@/lib/utils";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dayName = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** A month from Monday. Each day shows what `cell` draws. Things can be dropped on a day, and an empty space on a day can add something. */
export default function MonthGrid({ month, today, cell, chosen, onDay, onDrop, onAdd, fill, compact }: { month: string; today: string; cell: (day: string) => ReactNode; chosen?: string | null; onDay?: (day: string) => void; onDrop?: (id: string, day: string) => void; onAdd?: (day: string) => void; fill?: boolean; compact?: boolean }) {
  const [over, setOver] = useState<string | null>(null), weeks = weeksOf(month);
  return (
    <div className={cn("grid min-w-0", fill && "min-h-full")} style={{ gridTemplateRows: `auto repeat(${weeks.length}, minmax(${compact ? 56 : 116}px, 1fr))` }}>
      <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-rule bg-paper-sunken">{DAYS.map((d) => <span key={d} className={cn("py-2 text-[13px] font-bold text-ink-soft", compact ? "text-center" : "px-2.5")}>{d}</span>)}</div>
      {weeks.map((w) => <div key={w[0]} className="grid grid-cols-7">{w.map((d) => { const out = d.slice(0, 7) !== month, now = d === today;
        const num = <span className={cn("num inline-grid h-7 min-w-7 place-items-center rounded-md px-1 text-sm font-bold", now ? "hero-red !shadow-none" : out ? "text-ink-faint" : "text-ink")}>{Number(d.slice(8))}</span>;
        return (
          <div key={d} onDragOver={onDrop && ((e) => { e.preventDefault(); if (over !== d) setOver(d); })} onDragLeave={() => setOver((o) => (o === d ? null : o))} onDrop={onDrop && ((e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) onDrop(id, d); })}
            className={cn("group/day relative min-w-0 border-b border-r border-rule", compact ? "p-0.5" : "p-1.5", out && "bg-paper-sunken/50", chosen === d && "bg-signal/10", over === d && "bg-signal/15 shadow-[inset_0_0_0_2px_hsl(var(--signal))]")}>
            {onDay && compact ? <button type="button" aria-pressed={chosen === d} aria-label={dayName(d)} onClick={() => onDay(d)} className="focus-ring flex h-full w-full flex-col items-center gap-1 rounded-md pt-1">{num}{cell(d)}</button>
              : <><div className="mb-1 flex items-center justify-between">{onDay ? <button type="button" aria-label={dayName(d)} onClick={() => onDay(d)} className="focus-ring rounded-md hover:bg-paper-sunken">{num}</button> : num}{onAdd && <button type="button" aria-label={`Add on ${dayName(d)}`} onClick={() => onAdd(d)} className="focus-ring grid h-7 w-7 place-items-center rounded-md text-ink-soft opacity-0 hover:bg-paper-sunken focus:opacity-100 group-hover/day:opacity-100"><Plus className="h-4 w-4" aria-hidden /></button>}</div>{cell(d)}</>}
          </div>); })}</div>)}
    </div>
  );
}
