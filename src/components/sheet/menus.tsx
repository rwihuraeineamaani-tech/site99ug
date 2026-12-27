import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDownAZ, ArrowUpAZ, Check, ChevronDown, EyeOff, Filter } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Sort } from "@/lib/sheetTools";
import { cn } from "@/lib/utils";

export type Option = { v: string; label: string; hint?: string; dot?: string; group?: string };
const box = "z-[70] w-64 !bg-paper-raised !p-0 text-ink shadow-xl";
const line = "flex min-h-10 w-full items-center gap-2.5 px-3 py-1.5 text-left text-sm outline-none";

/** A searchable list. Arrows move, Enter chooses, Esc closes. With `multi`, several can be ticked. */
export function OptionList({ options, value, onPick, multi, typed = "", label }: { options: Option[]; value: string | string[]; onPick: (v: string) => void; multi?: boolean; typed?: string; label: string }) {
  const chosen = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v);
  const [q, setQ] = useState(typed), [at, setAt] = useState(0), list = useRef<HTMLUListElement>(null);
  const shown = useMemo(() => { const n = q.trim().toLowerCase(); return n ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(n)) : options; }, [q, options]);
  useEffect(() => { setAt(typed ? 0 : Math.max(0, options.findIndex((o) => chosen(o.v)))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at]);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((n) => Math.max(0, Math.min(shown.length - 1, n + (e.key === "ArrowDown" ? 1 : -1)))); }
    else if (e.key === "Enter" && shown[at]) { e.preventDefault(); onPick(shown[at].v); }
  };
  return (
    <div onKeyDown={keys}>
      <input autoFocus aria-label={`Find in ${label}`} role="combobox" aria-expanded aria-controls="sheet-options" aria-activedescendant={shown[at] ? `opt-${at}` : undefined} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder="Type to find" className={cn("w-full border-b border-rule bg-transparent px-3 py-2.5 text-sm outline-none", options.length < 7 && !q && "!absolute !h-px !min-h-0 !w-px !border-0 !p-0 opacity-0")} />
      <ul ref={list} id="sheet-options" role="listbox" aria-label={label} aria-multiselectable={multi} className="max-h-[336px] overflow-y-auto py-1">
        {shown.map((o, i) => <li key={o.v || "none"} id={`opt-${i}`} role="option" aria-selected={chosen(o.v)} onMouseEnter={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(o.v)} className={cn(line, "cursor-pointer", i === at && "bg-paper-sunken", o.group && o.group !== shown[i - 1]?.group && "border-t border-rule")}>
          {o.dot && <span aria-hidden className={cn("round h-2.5 w-2.5 shrink-0 rounded-full", !o.dot.startsWith("#") && o.dot)} style={o.dot.startsWith("#") ? { background: o.dot } : undefined} />}<span className="min-w-0 flex-1"><span className="block truncate font-semibold">{o.label}</span>{o.hint && <span className="block truncate text-[13px] text-ink-soft">{o.hint}</span>}</span>{chosen(o.v) && <Check className="h-4 w-4 shrink-0 text-signal" strokeWidth={3} aria-hidden />}</li>)}
        {!shown.length && <li className="px-3 py-3 text-sm text-ink-soft">Nothing matches.</li>}
      </ul>
    </div>
  );
}

/** The dropdown that opens over one cell. Put it inside the cell. */
export function CellMenu({ onClose, footer, ...p }: Parameters<typeof OptionList>[0] & { onClose: () => void; footer?: ReactNode }) {
  return <Popover open onOpenChange={(o) => !o && onClose()}><PopoverAnchor asChild><span aria-hidden className="absolute inset-0" /></PopoverAnchor><PopoverContent data-cell-editor align="start" sideOffset={2} className={box} onKeyDown={(e) => e.stopPropagation()} onPaste={(e) => e.stopPropagation()} onCloseAutoFocus={(e) => e.preventDefault()}><OptionList {...p} />{footer}</PopoverContent></Popover>;
}
/** The small arrow that says a cell has choices. */
export const Caret = ({ show }: { show: boolean }) => <ChevronDown aria-hidden className={cn("absolute right-1.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft", !show && "opacity-0 group-hover/cell:opacity-100")} />;

/** A toolbar button that opens a list of choices. */
export function PickButton({ label, options, onPick, className, children }: { label: string; options: Option[]; onPick: (v: string) => void; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" className={cn("tab-btn focus-ring", className)}>{children ?? label}<ChevronDown className="h-4 w-4" aria-hidden /></button></PopoverTrigger><PopoverContent data-cell-editor align="start" className={box} onKeyDown={(e) => e.stopPropagation()}><OptionList label={label} options={options} value="" onPick={(v) => { setOpen(false); onPick(v); }} /></PopoverContent></Popover>;
}

/** The menu on a column heading: order the rows, show only some values, or hide the column. */
export function ColumnMenu({ label, sort, id, onSort, values, filter, onFilter, onHide, right }: { label: string; id: string; sort: Sort; onSort: (s: Sort) => void; values: Option[]; filter: string[]; onFilter: (l: string[]) => void; onHide?: () => void; right?: boolean }) {
  const [open, setOpen] = useState(false), on = sort?.id === id ? sort : null, b = cn(line, "font-semibold hover:bg-paper-sunken focus-visible:bg-paper-sunken");
  const order = (down: boolean) => { onSort(on && on.down === down ? null : { id, down }); setOpen(false); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild><button type="button" aria-label={`${label}: order and filter${filter.length ? ", filtered" : ""}`} className={cn("focus-ring flex w-full items-center gap-1 rounded text-left font-bold", right && "justify-end", (on || filter.length > 0) && "text-signal")}><span className="truncate">{label}</span>{filter.length > 0 ? <Filter className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden /> : on ? on.down ? <ArrowUpAZ className="h-3.5 w-3.5 shrink-0" aria-hidden /> : <ArrowDownAZ className="h-3.5 w-3.5 shrink-0" aria-hidden /> : <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-faint" aria-hidden />}</button></PopoverTrigger>
      <PopoverContent data-cell-editor align="start" className={box} onKeyDown={(e) => e.stopPropagation()} onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="border-b border-rule py-1"><button type="button" aria-pressed={!!on && !on.down} onClick={() => order(false)} className={b}><ArrowDownAZ className="h-4 w-4" aria-hidden />Smallest or A first{on && !on.down && <Check className="ml-auto h-4 w-4 text-signal" aria-hidden />}</button><button type="button" aria-pressed={!!on?.down} onClick={() => order(true)} className={b}><ArrowUpAZ className="h-4 w-4" aria-hidden />Largest or Z first{on?.down && <Check className="ml-auto h-4 w-4 text-signal" aria-hidden />}</button>{onHide && <button type="button" onClick={() => { setOpen(false); onHide(); }} className={b}><EyeOff className="h-4 w-4" aria-hidden />Hide this column</button>}</div>
        <p className="flex items-baseline justify-between px-3 pt-2.5 text-[13px] font-semibold text-ink-soft">Show only{filter.length > 0 && <button type="button" onClick={() => onFilter([])} className="focus-ring rounded font-bold text-signal">Show all</button>}</p>
        <OptionList label={label} multi options={values} value={filter} onPick={(v) => onFilter(filter.includes(v) ? filter.filter((x) => x !== v) : [...filter, v])} />
      </PopoverContent>
    </Popover>
  );
}

/** Sits above a sheet when rows are picked. */
export function PickedBar({ n, one, many, children, onClear }: { n: number; one: string; many: string; children: ReactNode; onClear: () => void }) {
  return <div role="region" aria-label="Picked rows" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-rule bg-signal/5 px-3 py-2"><span className="pr-1 text-sm font-bold">{n} {n === 1 ? one : many}</span>{children}<button type="button" onClick={onClear} className="focus-ring ml-auto min-h-10 rounded-md px-2 text-sm font-bold text-signal">Clear</button></div>;
}
