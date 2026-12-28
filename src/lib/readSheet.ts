import { read, utils, type WorkSheet } from "@e965/xlsx";

export type Cell = { text: string; num: boolean; bold?: boolean; across?: number; down?: number } | null;
export type SheetPage = { name: string; rows: Cell[][]; widths: number[]; moreRows: number; moreCols: number };
export const MAX_ROWS = 1000, MAX_COLS = 60;

function pageOf(name: string, ws: WorkSheet | undefined): SheetPage {
  if (!ws?.["!ref"]) return { name, rows: [], widths: [], moreRows: 0, moreCols: 0 };
  const all = utils.decode_range((ws["!fullref"] as string | undefined) ?? ws["!ref"]), r = utils.decode_range(ws["!ref"]);
  const cols = Math.min(r.e.c + 1, MAX_COLS), lines = Math.min(r.e.r + 1, MAX_ROWS), merged = new Map<string, { across: number; down: number } | null>();
  (ws["!merges"] ?? []).forEach((m) => { if (m.s.r >= lines || m.s.c >= cols) return; for (let y = m.s.r; y <= Math.min(m.e.r, lines - 1); y++) for (let x = m.s.c; x <= Math.min(m.e.c, cols - 1); x++) merged.set(`${y},${x}`, null); merged.set(`${m.s.r},${m.s.c}`, { across: Math.min(m.e.c, cols - 1) - m.s.c + 1, down: Math.min(m.e.r, lines - 1) - m.s.r + 1 }); });
  const rows = Array.from({ length: lines }, (_, y) => Array.from({ length: cols }, (_, x): Cell => {
    const span = merged.get(`${y},${x}`); if (span === null) return null;
    const c = ws[utils.encode_cell({ r: y, c: x })];
    return { text: c ? String(c.w ?? c.v ?? "").trim() : "", num: c?.t === "n", ...(span ?? {}) };
  }));
  const set = ws["!cols"] ?? [];
  const widths = Array.from({ length: cols }, (_, x) => { const w = set[x]?.wpx; if (w) return Math.min(420, Math.max(36, w)); const long = rows.slice(0, 60).reduce((n, l) => Math.max(n, l[x] && !l[x]?.across ? l[x]!.text.length : 0), 0); return Math.min(280, Math.max(64, long * 7.4 + 18)); });
  return { name, rows, widths, moreRows: Math.max(0, all.e.r + 1 - lines), moreCols: Math.max(0, r.e.c + 1 - cols) };
}
/** Reads an Excel, CSV or old Excel file into plain text cells, every sheet, without running anything in it. */
export function readSheets(data: ArrayBuffer, name = ""): SheetPage[] {
  /* CSV files are read as UTF-8 so names with accents stay right. */
  const plain = /\.(csv|tsv|txt)$/i.test(name), opts = { sheetRows: MAX_ROWS, cellFormula: false, cellHTML: false, cellStyles: true } as const;
  const book = plain ? read(new TextDecoder().decode(data), { ...opts, type: "string", raw: true }) : read(data, { ...opts, type: "array" });
  const hidden = book.Workbook?.Sheets ?? [];
  return book.SheetNames.filter((_, i) => !hidden[i]?.Hidden).map((n) => pageOf(n, book.Sheets[n]));
}
export const colName = (i: number) => utils.encode_col(i);
