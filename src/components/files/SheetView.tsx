import { useEffect, useState } from "react";
import { colName, readSheets, type SheetPage } from "@/lib/readSheet";
import { cn } from "@/lib/utils";

/** An Excel file as a sheet, with its tabs along the bottom. */
export default function SheetView({ blob, name, zoom, onFail, onNote }: { blob: Blob; name: string; zoom: number; onFail: (m: string) => void; onNote: (t: string) => void }) {
  const [pages, setPages] = useState<SheetPage[] | null>(null), [at, setAt] = useState(0);
  useEffect(() => {
    let off = false;
    blob.arrayBuffer().then((b) => { const p = readSheets(b, name); if (off) return; setPages(p); setAt(Math.max(0, p.findIndex((x) => x.rows.length))); onNote(p.length === 1 ? "1 sheet" : `${p.length} sheets`); })
      .catch((e: Error) => { if (!off) onFail(/password|encrypt/i.test(e.message) ? "This Excel file has a password. Download it to open it." : "This Excel file could not be shown. Download it to open it in Excel."); });
    return () => { off = true; };
  }, [blob, name]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = pages?.[at];
  if (!p) return <p className="p-6 text-[15px]">Opening</p>;
  const cell = "border-b border-r border-rule px-2 py-1.5";
  return (
    <div className="flex h-full flex-col bg-paper-raised">
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label={p.name}>
        {p.rows.length ? <table className="border-separate border-spacing-0 text-[13px] text-ink" style={{ tableLayout: "fixed", width: 44 + p.widths.reduce((a, b) => a + b, 0), zoom } as React.CSSProperties}>
          <colgroup><col style={{ width: 44 }} />{p.widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
          <thead><tr><th className={cn(cell, "sticky left-0 top-0 z-[2] bg-paper-sunken")} />{p.widths.map((_, i) => <th key={i} className={cn(cell, "sticky top-0 z-[1] bg-paper-sunken text-center text-xs font-semibold text-ink-soft")}>{colName(i)}</th>)}</tr></thead>
          <tbody>{p.rows.map((r, y) => <tr key={y}><th className={cn(cell, "num sticky left-0 z-[1] bg-paper-sunken text-center text-xs font-medium text-ink-soft")}>{y + 1}</th>{r.map((c, x) => c && <td key={x} colSpan={c.across} rowSpan={c.down} title={c.text} className={cn(cell, "overflow-hidden text-ellipsis align-top", c.num ? "num whitespace-nowrap text-right" : c.text.length > 40 ? "whitespace-pre-wrap break-words" : "whitespace-nowrap")}>{c.text}</td>)}</tr>)}</tbody>
        </table> : <p className="p-6 text-[15px] text-ink-soft">This sheet is empty.</p>}
        {(p.moreRows > 0 || p.moreCols > 0) && <p className="sticky left-0 p-4 text-sm font-semibold">{[p.moreRows > 0 && `${p.moreRows.toLocaleString("en-GB")} more rows`, p.moreCols > 0 && `${p.moreCols} more columns`].filter(Boolean).join(" and ")} not shown. Download it to see everything.</p>}
      </div>
      {pages.length > 1 && <div role="tablist" aria-label="Sheets" className="no-scrollbar flex shrink-0 overflow-x-auto border-t border-rule bg-paper-sunken">{pages.map((x, i) => <button key={i} type="button" role="tab" aria-selected={i === at} onClick={() => setAt(i)} className={cn("focus-ring min-h-11 shrink-0 border-r border-t-2 border-r-rule px-4 text-sm font-bold", i === at ? "border-t-signal bg-paper-raised text-signal" : "border-t-transparent text-ink")}>{x.name}</button>)}</div>}
    </div>
  );
}
