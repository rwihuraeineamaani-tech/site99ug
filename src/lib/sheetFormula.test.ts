import { describe, expect, it } from "vitest";
import { calculate } from "./sheetFormula";
const g: Record<string, number | string | null> = { G2: 1000000, G3: 400000, G4: null, H4: 950000, H5: 400000, C2: "Michael" };
const f = (t: string) => calculate(t, (c, r) => g[c + r] ?? null);
describe("the cashbook formula bar", () => {
  it("adds, averages, counts and does arithmetic", () => {
    expect(f("=SUM(G2:G5)-SUM(H2:H5)")).toBe(50000);
    expect(f("=average(g2:g4)")).toBe(700000);
    expect(f("=COUNT(G2:H5)")).toBe(4);
    expect(f("=MAX(H2:H9)")).toBe(950000);
    expect(f("=G2*6%")).toBe(60000);
    expect(f("=1,000,000+2*(3+4)")).toBe(1000014);
    expect(f("=SUM(G2,G3,1)")).toBe(1400001);
    expect(f("=-G3")).toBe(-400000);
  });
  it("says no to anything it cannot read", () => {
    for (const t of ["=", "=SUM(G2:G5", "=alert(1)", "=G2+", "=C2+1", "=G2/G4", "=constructor(G2)"]) expect(() => f(t)).toThrow();
  });
});
