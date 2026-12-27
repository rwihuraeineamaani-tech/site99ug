/** Reads a bank or mobile money statement (CSV) and pairs its lines with the cashbook. */
export type StatementLine = { key: string; date: string; text: string; ref: string; in: number; out: number; balance: number | null };
export type BookLine = { id: string; date: string; direction: string; amount: number; who: string; tid: string; ref: string; matched: boolean };

/** Splits CSV text into rows, minding quotes, and works out whether commas, semicolons or tabs divide it. */
export function splitCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const first = src.split("\n").slice(0, 15).join("\n");
  const sep = [",", ";", "\t"].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function readAmount(raw: string | undefined): number {
  const t = (raw ?? "").trim();
  if (!t) return 0;
  const minus = /^\(.*\)$/.test(t) || /^-|-$/.test(t.replace(/ugx|ush|shs?|\s/gi, "")) || /\bdr\b/i.test(t);
  const n = Number(t.replace(/[^\d.]/g, "").replace(/\.(?=.*\.)/g, ""));
  return Number.isFinite(n) ? Math.round(minus ? -n : n) : 0;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** Ugandan statements write the day first. Returns 2026-12-27, or "" when it is not a date. */
export function readDate(raw: string | undefined): string {
  const t = (raw ?? "").trim().toLowerCase();
  let y = 0, m = 0, d = 0, x: RegExpExecArray | null;
  if ((x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t))) [y, m, d] = [+x[1], +x[2], +x[3]];
  else if ((x = /^(\d{1,2})[-/. ]([a-z]{3})[a-z]*[-/., ]+(\d{2,4})/.exec(t))) [d, m, y] = [+x[1], MONTHS.indexOf(x[2]) + 1, +x[3]];
  else if ((x = /^([a-z]{3})[a-z]* (\d{1,2}),? (\d{4})/.exec(t))) [m, d, y] = [MONTHS.indexOf(x[1]) + 1, +x[2], +x[3]];
  else if ((x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(t))) [d, m, y] = [+x[1], +x[2], +x[3]];
  if (y && y < 100) y += 2000;
  if (m > 12 && d <= 12) [m, d] = [d, m];
  const made = new Date(Date.UTC(y, m - 1, d));
  return y > 2000 && y < 2100 && made.getUTCMonth() === m - 1 && made.getUTCDate() === d ? made.toISOString().slice(0, 10) : "";
}

const HEAD = {
  date: /date|completion time|posted|\btime\b/i, in: /paid in|money in|credit|deposit|received|\bin\b/i, out: /withdraw|paid out|money out|debit|\bout\b/i, amount: /amount|value \(|^value$/i,
  balance: /balance/i, ref: /receipt|transaction id|trans(action)? ?id|\btid\b|reference|\bref\b|cheque/i, text: /detail|description|narrat|particular|remark|from|to\b|name/i,
};

export function readStatement(text: string): { lines: StatementLine[]; problem?: string } {
  const rows = splitCsv(text);
  const at = rows.findIndex((r) => r.some((c) => HEAD.date.test(c)) && r.some((c) => HEAD.amount.test(c) || HEAD.in.test(c) || HEAD.out.test(c)));
  if (at < 0) return { lines: [], problem: "I could not find the heading row. The file needs a date column and an amount, or money in and money out." };
  const used = new Set<number>();
  const col = (re: RegExp) => { const i = rows[at].findIndex((c, n) => !used.has(n) && re.test(c)); if (i >= 0) used.add(i); return i; };
  const c = { date: col(HEAD.date), balance: col(HEAD.balance), out: col(HEAD.out), in: col(HEAD.in), amount: col(HEAD.amount), ref: col(HEAD.ref), text: col(HEAD.text) };
  const type = rows[at].findIndex((h, n) => !used.has(n) && /type|dr\/cr/i.test(h));
  const lines: StatementLine[] = [];
  rows.slice(at + 1).forEach((r, i) => {
    const date = readDate(r[c.date]);
    if (!date) return;
    let inn = c.in >= 0 ? Math.abs(readAmount(r[c.in])) : 0, out = c.out >= 0 ? Math.abs(readAmount(r[c.out])) : 0;
    if (!inn && !out && c.amount >= 0) { const v = readAmount(r[c.amount]), debit = v < 0 || (type >= 0 && /^d|debit|sent|payment|withdraw/i.test(r[type] ?? "")); if (debit) out = Math.abs(v); else inn = v; }
    if (!inn && !out) return;
    lines.push({ key: `${i}`, date, text: (c.text >= 0 ? r[c.text] : "") || "No description", ref: c.ref >= 0 ? r[c.ref] ?? "" : "", in: inn, out, balance: c.balance >= 0 && r[c.balance] ? readAmount(r[c.balance]) : null });
  });
  return lines.length ? { lines } : { lines, problem: "I found the headings but no money lines under them." };
}

const gap = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
const clean = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Pairs each statement line with one cashbook line: same TID first, then the same amount on the closest day (up to 4 days). */
export function pairUp(statement: StatementLine[], book: BookLine[]) {
  const left = new Map(book.map((b) => [b.id, b])), pairs = new Map<string, { book: BookLine; sure: boolean }>();
  const same = (s: StatementLine, b: BookLine) => (b.direction === "in" ? s.in : s.out) === b.amount;
  for (const s of statement) {
    const id = clean(s.ref);
    if (id.length < 5) continue;
    const hit = [...left.values()].find((b) => same(s, b) && (clean(b.tid) === id || clean(b.ref) === id));
    if (hit) { pairs.set(s.key, { book: hit, sure: true }); left.delete(hit.id); }
  }
  const maybe = statement.filter((s) => !pairs.has(s.key)).flatMap((s) => [...left.values()].filter((b) => same(s, b) && gap(s.date, b.date) <= 4).map((b) => ({ s, b, d: gap(s.date, b.date) }))).sort((a, b) => a.d - b.d);
  for (const { s, b, d } of maybe) {
    if (pairs.has(s.key) || !left.has(b.id)) continue;
    const rivals = maybe.filter((x) => x.s.key === s.key || x.b.id === b.id).length;
    pairs.set(s.key, { book: b, sure: d <= 1 && rivals === 1 });
    left.delete(b.id);
  }
  return { pairs, missing: statement.filter((s) => !pairs.has(s.key)), extra: [...left.values()] };
}
