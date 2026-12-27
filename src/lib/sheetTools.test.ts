import { describe, expect, it } from "vitest";
import { arrange, choices, pickRows, repeatDates, sift, tally, weeksOf } from "@/lib/sheetTools";
const rows = [{ a: "10", b: "Video" }, { a: "", b: "Poster" }, { a: "9", b: "Video" }, { a: "1,200", b: "" }], get = (r: Record<string, string>, c: string) => r[c];
describe("sheet tools", () => {
  it("orders numbers by size and leaves empty cells last both ways", () => { expect(arrange(rows, { id: "a", down: false }, get).map((r) => r.a)).toEqual(["9", "10", "1,200", ""]); expect(arrange(rows, { id: "a", down: true }, get).map((r) => r.a)).toEqual(["1,200", "10", "9", ""]); });
  it("filters by several columns, and an empty filter shows all", () => { expect(sift(rows, { b: ["Video"], a: ["9"] }, get)).toHaveLength(1); expect(sift(rows, { b: [] }, get)).toHaveLength(4); expect(sift(rows, { b: [""] }, get)).toHaveLength(1); });
  it("counts the values in a column", () => { expect(choices(rows, "b", get)).toEqual([{ v: "Poster", n: 1 }, { v: "Video", n: 2 }, { v: "", n: 1 }]); });
  it("picks rows like a spreadsheet", () => { const ids = ["1", "2", "3", "4"], k = (shift = false, ctrl = false) => ({ shift, ctrl }); expect(pickRows(ids, [], null, "2", k())).toEqual(["2"]); expect(pickRows(ids, ["2"], "2", "4", k(true))).toEqual(["2", "3", "4"]); expect(pickRows(ids, ["2", "3"], "3", "2", k(false, true))).toEqual(["3"]); expect(pickRows(ids, ["2"], "2", "2", k())).toEqual([]); });
  it("adds up picked cells and ignores words", () => { expect(tally(["1,000", "x", "500", "4.5%"])).toEqual({ n: 3, sum: 1504.5, avg: 501.5 }); expect(tally(["a"])).toBeNull(); });
  it("lays out a month from Monday", () => { const w = weeksOf("2026-12"); expect([w.length, w[0][0], w[4][6]]).toEqual([5, "2026-11-30", "2027-01-03"]); expect(weeksOf("2027-02")).toHaveLength(4); });
  it("repeats weekly across a year end", () => { expect(repeatDates("2026-12-24", 7, 2)).toEqual(["2026-12-31", "2027-01-07"]); });
});
