import { describe, expect, it } from "vitest";
import { balanceBefore, type Account } from "./accounts";
import { closedMonthsMoved, nextMonth, openingLines, typedAmount, workOut } from "./openingBalance";

const a = (o = 0, d = "2026-11-01"): Account => ({ id: "m", name: "MoMo", kind: "mobile_money", color: "", active: true, opening_balance_ugx: o, opening_date: d, sort: 1 });
const mv = (dir: string, v: number, day: string, name = "") => ({ wallet_id: "m", direction: dir, amount_ugx: v, entry_date: day, counterparty_name: name });
/* Two old salary lines with nothing before them, then a month of in and out. */
const moves = [mv("out", 960, "2026-03-11"), mv("out", 500, "2026-03-11"), mv("in", 3400, "2026-10-03"), mv("out", 3224, "2026-10-20"), mv("in", 2000, "2026-11-05")];

describe("opening and closing balances", () => {
  it("old lines never leak into a month once its start is set", () => {
    const set = a(700, "2026-10-01");
    expect(balanceBefore(set, moves, "2026-10-01")).toBe(700); expect(balanceBefore(set, moves, "2026-11-01")).toBe(876); expect(balanceBefore(set, moves)).toBe(2876);
  });
  it("one month's end is always the next month's start, also before the date it was set for", () => {
    const set = a(876); expect(balanceBefore(set, moves, "2026-10-01")).toBe(700); expect(workOut(set, moves, "2026-10", null, null).end).toBe(balanceBefore(set, moves, "2026-11-01"));
  });
  it("works from the start", () => expect(workOut(a(), moves, "2026-10", 700, null)).toMatchObject({ start: 700, end: 876, gap: null, moneyIn: 3400, moneyOut: 3224 }));
  it("works back from the end", () => expect(workOut(a(), moves, "2026-10", null, 876)).toMatchObject({ start: 700, end: 876, gap: null }));
  it("shows what is missing when both are given", () => { expect(workOut(a(), moves, "2026-10", 700, 826).gap).toBe(-50); expect(workOut(a(), moves, "2026-10", 700, 876).gap).toBe(0); });
  it("changes nothing when nothing is typed", () => expect(workOut(a(), moves, "2026-10", null, null).start).toBeNull());
  it("protects months that are signed off", () => { expect(closedMonthsMoved(a(), a(700, "2026-10-01"), moves, ["2026-11"])).toEqual(["2026-11"]); expect(closedMonthsMoved(a(876), a(700, "2026-10-01"), moves, ["2026-11"])).toEqual([]); });
  it("finds a line standing in for an opening balance", () => { const l = [...moves, mv("in", 5, "2026-10-02", "Opening Balance")]; expect(openingLines(a(), l, "2026-10-01")).toHaveLength(1); expect(openingLines(a(), l, "2026-11-01")).toHaveLength(0); });
  it("reads amounts as people type them", () => { expect(typedAmount("1,250,000")).toBe(1250000); expect(typedAmount("-500")).toBe(-500); expect(typedAmount("0")).toBe(0); expect(typedAmount(" ")).toBeNull(); expect(nextMonth("2026-12")).toBe("2027-01-01"); });
});
