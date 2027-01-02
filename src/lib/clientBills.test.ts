import { describe, expect, it } from "vitest";
import { billTotals, realBills } from "./clientBills";

const bills = [
  { status: "void", total_ugx: 472000, amount_paid_ugx: 0 },
  { status: "draft", total_ugx: 90000, amount_paid_ugx: 0 },
  { status: "sent", total_ugx: 400000, amount_paid_ugx: 150000 },
  { status: "paid", total_ugx: 1500000, amount_paid_ugx: 1500000 },
];

describe("what a client owes", () => {
  it("never counts a cancelled invoice or a draft", () => expect(billTotals(bills)).toEqual({ billed: 1900000, paid: 1650000, owed: 250000 }));
  it("does not list them either", () => expect(realBills(bills).map((b) => b.status)).toEqual(["sent", "paid"]));
  it("does not let an overpaid invoice hide another that is owed", () =>
    expect(billTotals([{ status: "paid", total_ugx: 100, amount_paid_ugx: 200 }, { status: "sent", total_ugx: 100, amount_paid_ugx: 0 }]).owed).toBe(100));
});
