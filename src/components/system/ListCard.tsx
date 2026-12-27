import { useState, type ReactNode } from "react";
import { StatusChip, type StateTone } from "./StatusChip";

export type ListRow = { key: string; title: ReactNode; find?: string; sub?: ReactNode; tag?: string; tone?: StateTone; tag2?: { value: string; tone?: StateTone } | null; amount?: string; action?: ReactNode; below?: ReactNode };

/** The standard list: a title, a search, a filter per tag, then one row each with its tag, amount and button. */
export default function ListCard({ title, hint, rows, empty, group, className = "" }: { title: string; hint?: string; rows: ListRow[]; empty: string; group?: (r: ListRow) => string | undefined; className?: string }) {
  const [q, setQ] = useState("");
  const [pick, setPick] = useState("");
  const of = group ?? ((r: ListRow) => r.tag);
  const groups = [...new Set(rows.map(of).filter(Boolean) as string[])];
  const on = groups.includes(pick) ? pick : "";
  const words = q.trim().toLowerCase();
  const text = (r: ListRow) => [r.find, typeof r.title === "string" ? r.title : "", typeof r.sub === "string" ? r.sub : "", r.tag, r.amount].join(" ").toLowerCase();
  const seen = rows.filter((r) => (!on || of(r) === on) && (!words || text(r).includes(words)));
  return (
    <section className={`surface mb-3.5 overflow-hidden !p-0 ${className}`}>
      <div className="p-4 md:p-5">
        <div className="flex items-baseline justify-between gap-3"><h2 className="text-lg font-extrabold tracking-tight text-ink">{title}</h2>{hint && <span className="text-sm text-ink-soft">{hint}</span>}</div>
        {rows.length > 4 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <input type="search" aria-label={`Search ${title.toLowerCase()}`} placeholder="Search this list" value={q} onChange={(e) => setQ(e.target.value)} className="field min-h-11 !w-auto min-w-0 flex-1 basis-56" />
            {groups.length > 1 && <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto p-0.5">{["", ...groups].map((g) => <button key={g || "all"} type="button" aria-pressed={on === g} onClick={() => setPick(g)} className={`tab-btn focus-ring shrink-0 ${on === g ? "!border-signal text-signal" : ""}`}>{g || "All"}</button>)}</div>}
          </div>
        )}
      </div>
      {seen.length ? (
        <ul className="divide-y divide-rule border-t border-rule">
          {seen.map((r) => (
            <li key={r.key} className="px-4 py-3.5 md:px-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="min-w-0 flex-1 basis-full sm:basis-52"><div className="text-[15px] font-bold leading-snug text-ink">{r.title}</div>{r.sub && <div className="mt-0.5 text-sm leading-snug text-ink-soft">{r.sub}</div>}</div>
                {r.tag && <StatusChip value={r.tag} tone={r.tone ?? "neutral"} />}
                {r.tag2 && <StatusChip value={r.tag2.value} tone={r.tag2.tone ?? "neutral"} />}
                {r.amount && <span className="num min-w-20 text-right text-[15px] font-bold text-ink max-sm:ml-auto">{r.amount}</span>}
                {r.action && <div className="flex flex-wrap gap-2 max-sm:w-full">{r.action}</div>}
              </div>
              {r.below}
            </li>
          ))}
        </ul>
      ) : <p className="border-t border-rule px-4 py-4 text-[15px] text-ink-soft md:px-5">{rows.length ? "Nothing matches that search." : empty}</p>}
    </section>
  );
}
