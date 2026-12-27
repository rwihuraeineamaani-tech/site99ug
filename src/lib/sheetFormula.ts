/** A small, safe calculator for the cashbook's formula bar: =SUM(G2:G9)-SUM(H2:H9), =G2*0.06, =AVERAGE(H2:H20). Nothing is saved. */
export type CellReader = (column: string, row: number) => number | string | null;

const FNS: Record<string, (v: (number | string | null)[]) => number> = {
  SUM: (v) => nums(v).reduce((a, b) => a + b, 0),
  AVERAGE: (v) => { const n = nums(v); if (!n.length) throw new Error("There are no amounts to average."); return n.reduce((a, b) => a + b, 0) / n.length; },
  COUNT: (v) => nums(v).length,
  COUNTA: (v) => v.filter((x) => x !== null && x !== "").length,
  MAX: (v) => { const n = nums(v); return n.length ? n.reduce((a, b) => Math.max(a, b)) : 0; },
  MIN: (v) => { const n = nums(v); return n.length ? n.reduce((a, b) => Math.min(a, b)) : 0; },
};
const nums = (v: (number | string | null)[]) => v.filter((x): x is number => typeof x === "number");

export function calculate(text: string, cell: CellReader): number {
  const src = text.trim().replace(/^=/, "").toUpperCase().replace(/(\d),(?=\d{3})/g, "$1").replace(/\s+/g, "");
  if (!src) throw new Error("Type a sum, for example =SUM(G2:G9).");
  if (src.length > 200) throw new Error("That sum is too long.");
  let i = 0;
  const bad = () => new Error("That sum is not one I can read. Try =SUM(G2:G9).");
  const eat = (re: RegExp) => { const m = re.exec(src.slice(i)); if (!m) return null; i += m[0].length; return m; };
  const sum = (): number => { let v = product(); for (let m; (m = eat(/^[+-]/)); ) v = m[0] === "+" ? v + product() : v - product(); return v; };
  const product = (): number => {
    let v = one();
    for (let m; (m = eat(/^[*/]/)); ) { const b = one(); if (m[0] === "/" && !b) throw new Error("You cannot divide by zero."); v = m[0] === "*" ? v * b : v / b; }
    return v;
  };
  const args = () => {
    const out: (number | string | null)[] = [];
    do {
      const r = eat(/^([A-M])(\d{1,5}):([A-M])(\d{1,5})(?=[,)])/);
      if (r) {
        const a = r[1].charCodeAt(0), b = r[3].charCodeAt(0), x = +r[2], y = +r[4];
        for (let c = Math.min(a, b); c <= Math.max(a, b); c++) for (let n = Math.min(x, y); n <= Math.min(Math.max(x, y), Math.min(x, y) + 5000); n++) out.push(cell(String.fromCharCode(c), n));
      } else {
        const s = eat(/^([A-M])(\d{1,5})(?=[,)])/);
        out.push(s ? cell(s[1], +s[2]) : sum());
      }
    } while (eat(/^,/));
    return out;
  };
  const one = (): number => {
    if (eat(/^-/)) return -one();
    let m = eat(/^([A-Z]+)\(/);
    if (m) { const f = FNS[m[1]]; if (!f) throw bad(); const v = f(args()); if (!eat(/^\)/)) throw bad(); return v; }
    if (eat(/^\(/)) { const v = sum(); if (!eat(/^\)/)) throw bad(); return v; }
    if ((m = eat(/^([A-M])(\d{1,5})/))) { const v = cell(m[1], +m[2]); if (typeof v === "string") throw new Error(`${m[0]} is words, not an amount.`); return v ?? 0; }
    if ((m = eat(/^\d+(\.\d+)?/))) { const v = Number(m[0]); return eat(/^%/) ? v / 100 : v; }
    throw bad();
  };
  const v = sum();
  if (i !== src.length || !Number.isFinite(v)) throw bad();
  return Math.round(v * 100) / 100;
}
