import { useState, type ReactNode } from "react";
import AttachFile from "@/components/system/AttachFile";
import { cn } from "@/lib/utils";
import { PhoneButton, PhoneChips, PhoneEmpty, PhoneHeading, PhoneHero, PhoneTag, ugx } from "./kit";

export type PhoneEntry = { id: string; name: string; detail: string; date: string; dir: string; amount: number; balance: number; matched: boolean; hasReceipt: boolean; needsReceipt: boolean; reversal: boolean; account?: string };
export type PhoneBookFilter = "all" | "in" | "out" | "open" | "norec";

/** The cashbook on a phone: money today, one card for each line, tick to match, add a receipt. */
export default function PhoneCashbook({
  month, onMonth, closing, inn, out, entries, filter, onFilter, counts, canLog, onLog, onMove, onBalances, onEdit, onDelete, account, onMatch, onReceipt, onAttach, calendar,
}: {
  month: string;
  onMonth: (m: string) => void;
  closing: number;
  inn: number;
  out: number;
  entries: PhoneEntry[];
  filter: PhoneBookFilter;
  onFilter: (f: PhoneBookFilter) => void;
  counts: { open: number; norec: number };
  canLog: boolean;
  onLog: () => void;
  onMove: () => void;
  onBalances: () => void;
  onEdit: (id: string) => void;
  /** Missing when lines cannot be deleted. */
  onDelete?: (id: string) => void;
  account?: string;
  onMatch: (id: string, on: boolean) => void;
  onReceipt: (id: string) => void;
  onAttach: (id: string, f: File) => Promise<unknown>;
  /** The month as a calendar. It takes the place of the list when chosen. */
  calendar: ReactNode;
}) {
  const [cal, setCal] = useState(false);
  return (
    <div>
      <PhoneHero label={account ? `${account}, end of this month` : "All accounts, end of this month"} value={`UGX ${ugx(closing)}`} facts={[{ label: "Money in", value: ugx(inn) }, { label: "Money out", value: ugx(out) }]} />
      {canLog && <div className="mt-3 grid grid-cols-2 gap-2"><PhoneButton look="red" onClick={onLog}>Log an entry</PhoneButton><PhoneButton onClick={onMove}>Move money</PhoneButton><div className="col-span-2 grid"><PhoneButton onClick={onBalances}>Set opening or closing balance</PhoneButton></div></div>}
      <div className="mt-3">
        <PhoneChips<PhoneBookFilter> label="Show" value={filter} onChange={onFilter} options={[{ value: "all", label: "All" }, { value: "in", label: "In" }, { value: "out", label: "Out" }, { value: "open", label: `Not matched ${counts.open}` }, { value: "norec", label: `No receipt ${counts.norec}` }]} />
      </div>
      <label className="mt-2 block text-sm font-semibold text-ink-soft">Month<input type="month" value={month} onChange={(e) => e.target.value && onMonth(e.target.value)} className="field mt-1 min-h-12 text-base" /></label>
      <div role="group" aria-label="See it as" className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-paper-sunken p-1">{(["List", "Calendar"] as const).map((k) => <button key={k} type="button" aria-pressed={cal === (k === "Calendar")} onClick={() => setCal(k === "Calendar")} className={`focus-ring min-h-11 rounded-md text-[15px] font-bold ${cal === (k === "Calendar") ? "bg-paper-raised text-signal shadow-sm" : "text-ink"}`}>{k}</button>)}</div>
      {cal ? <div className="surface mt-3 overflow-hidden !p-0">{calendar}</div> : <>
      <PhoneHeading hint={canLog ? "Tick what is on the statement" : undefined}>Entries</PhoneHeading>
      {entries.length ? (
        <ul className="surface divide-y divide-rule px-4">
          {entries.map((e) => (
            <li key={e.id} id={`line-${e.id}`} className="-mx-4 flex items-start gap-3 px-4 py-3.5 transition-colors">
              {canLog && (
                <label className="-ml-2 grid h-11 w-11 shrink-0 cursor-pointer place-items-center">
                  <span className="sr-only">Seen on the statement: {e.name}, {ugx(e.amount)}</span>
                  <input type="checkbox" checked={e.matched} onChange={(x) => onMatch(e.id, x.target.checked)} className="h-6 w-6 accent-[hsl(var(--signal))]" />
                </label>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold leading-snug text-ink">{e.name}</p>
                <p className="text-sm leading-snug text-ink-soft">{e.date}, {e.detail}</p>
                {e.account && <p className="text-sm font-semibold text-ink">{e.account}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {e.reversal && <PhoneTag>Reversal</PhoneTag>}
                  {canLog && <button type="button" onClick={() => onEdit(e.id)} className="focus-ring min-h-11 rounded-md bg-paper-sunken px-3 text-sm font-semibold text-ink" aria-label={`Edit ${e.name}`}>Edit</button>}
                  {onDelete && <button type="button" onClick={() => onDelete(e.id)} className="focus-ring min-h-11 rounded-md bg-paper-sunken px-3 text-sm font-semibold text-signal" aria-label={`Delete ${e.name}, ${ugx(e.amount)}`}>Delete</button>}
                  {e.hasReceipt && <button type="button" onClick={() => onReceipt(e.id)} className="focus-ring min-h-11 rounded-md tag-ok px-3 text-sm font-semibold">See receipt</button>}
                  {canLog && e.needsReceipt && <AttachFile text="Add receipt" title="Scan the receipt" kind="receipt" name={`receipt ${e.name} ${e.date}`} onFile={(f) => onAttach(e.id, f)} className="min-h-11 rounded-md border-0 !bg-signal/10 text-sm text-signal !shadow-none" />}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn("num text-base font-bold", e.dir === "in" ? "money-in" : "text-ink")}>{e.dir === "in" ? "+" : "-"}{ugx(e.amount)}</p>
                {filter === "all" && <p className="num text-sm text-ink-soft">Balance {ugx(e.balance)}</p>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <PhoneEmpty>No entries here.</PhoneEmpty>
      )}</>}
    </div>
  );
}
