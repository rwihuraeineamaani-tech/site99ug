import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { SheetLine } from "@/components/finance/CashbookSheet";
import MonthGrid, { dayName } from "@/components/sheet/MonthGrid";
import { kampalaToday } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

const full = (n: number) => n.toLocaleString("en-GB"), brief = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
/** The cashbook as a month: what came in and went out each day. Press a day to see its lines. */
export default function CashMonth({ month, lines, compact, canLog, onNew, onEdit }: { month: string; lines: SheetLine[]; compact?: boolean; canLog: boolean; onNew: (day: string) => void; onEdit: (id: string) => void }) {
  const today = kampalaToday(), [day, setDay] = useState<string | null>(today.startsWith(month) ? today : null);
  const by = useMemo(() => { const m = new Map<string, SheetLine[]>(); lines.forEach((l) => m.set(l.iso, [...(m.get(l.iso) ?? []), l])); return m; }, [lines]);
  const sum = (d: string) => (by.get(d) ?? []).reduce((a, l) => ({ i: a.i + (l.in ?? 0), o: a.o + (l.out ?? 0) }), { i: 0, o: 0 }), list = (day && by.get(day)) || [], t = day ? sum(day) : { i: 0, o: 0 };
  const open = day?.startsWith(month) ? day : null;
  return (
    <div className={cn("min-h-0", compact ? "" : "flex flex-1 max-lg:flex-col")}>
      <div className="min-w-0 flex-1 overflow-auto"><MonthGrid month={month} today={today} compact={compact} chosen={open} onDay={setDay} cell={(d) => { const s = sum(d), n = by.get(d)?.length ?? 0; if (!n) return null; return compact
        ? <span className="num block w-full text-center text-[12px] font-bold leading-tight">{s.i > 0 && <span className="money-in block">{brief(s.i)}</span>}{s.o > 0 && <span className="block">{brief(s.o)}</span>}</span>
        : <button type="button" onClick={() => setDay(d)} className="focus-ring block w-full rounded-md p-1 text-left hover:bg-paper-sunken">{s.i > 0 && <span className="num money-in block text-sm font-bold">+{full(s.i)}</span>}{s.o > 0 && <span className="num block text-sm font-bold">-{full(s.o)}</span>}<span className="block text-[13px] text-ink-soft">{n} {n === 1 ? "line" : "lines"}</span></button>; }} /></div>
      <aside aria-label="Lines on this day" className={cn("shrink-0 overflow-y-auto p-4", compact ? "border-t border-rule" : "border-rule lg:w-80 lg:border-l max-lg:border-t")}>
        {open ? <><h3 className="text-base font-extrabold">{dayName(open)}</h3><p className="num text-sm text-ink-soft">In {full(t.i)}, out {full(t.o)}</p>
          <ul className="mt-2 divide-y divide-rule">{list.map((l) => <li key={l.id}><button type="button" onClick={() => onEdit(l.id)} className="focus-ring flex min-h-14 w-full items-center gap-3 rounded-md py-2 text-left"><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-bold">{l.who}</span><span className="block truncate text-sm text-ink-soft">{[l.category, l.account].filter(Boolean).join(", ")}</span></span><span className={cn("num shrink-0 text-[15px] font-bold", l.in !== null && "money-in")}>{l.in !== null ? `+${full(l.in)}` : `-${full(l.out ?? 0)}`}</span></button></li>)}</ul>
          {!list.length && <p className="py-3 text-[15px] text-ink-soft">No money moved.</p>}
          {canLog && open <= today && <button type="button" onClick={() => onNew(open)} className="tab-btn focus-ring mt-2 w-full"><Plus className="h-4 w-4" aria-hidden />Log on this day</button>}</> : <p className="text-[15px] text-ink-soft">Press a day to see its lines.</p>}
      </aside>
    </div>
  );
}
