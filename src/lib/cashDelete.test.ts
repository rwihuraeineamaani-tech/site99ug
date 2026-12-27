import { describe, expect, it } from "vitest";
import { effectOf } from "@/lib/cashDelete";
const l = (wallet_id: string, direction: string, amount_ugx: number) => ({ wallet_id, direction, amount_ugx });
describe("what deleting does to the accounts", () => {
  it("gives money out back and takes money in off", () => expect(effectOf([l("a", "out", 100), l("b", "in", 40)])).toEqual([["a", 100], ["b", -40]]));
  it("undoes a move and its charge", () => expect(effectOf([l("a", "out", 500), l("b", "in", 500), l("a", "out", 5)])).toEqual([["a", 505], ["b", -500]]));
  it("says nothing for a line and its reversal", () => expect(effectOf([l("a", "out", 70), l("a", "in", 70)])).toEqual([]));
});
