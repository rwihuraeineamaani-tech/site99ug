import { describe, expect, it } from "vitest";
import { alike, looksPaid, monthlyDue, settle, taxNotes, when, type Bill, type OutLine } from "@/lib/payables";
const bill = (id: string, payee: string, left: number, raised: string, category = "subscriptions", what = "Monthly subscriptions"): Bill => ({ id, source: "invoice", from: "Monthly bill", payee, what, number: null, category, total: left, left, raised, due: raised, askedBy: null, approvedBy: null, approver: null, file: null, runLine: null, request: null });
const line = (id: string, who: string, amount: number, date: string, category = "subscriptions"): OutLine => ({ id, who, amount, date, category, note: null, wallet: "w", number: null, tid: null });
describe("bills that look paid already", () => {
  it("finds a misspelt payee and a price that moved", () => {
    const got = looksPaid([bill("a", "Lovable Server Subscription", 99000, "2026-11-02"), bill("b", "Google Workspace", 120000, "2026-11-02")], [line("1", "Loveable", 120000, "2026-11-02"), line("2", "Google Workspace", 145000, "2026-11-03")]);
    expect(got.get("a")?.id).toBe("1"); expect(got.get("b")?.id).toBe("2");
  });
  it("finds the same amount on the same day under another name", () => expect(looksPaid([bill("a", "Calvin Example", 767000, "2026-10-19", "equipment", "Light set up")], [line("1", "Picture Shop", 775000, "2026-10-19", "equipment_purchase")]).get("a")?.id).toBe("1"));
  it("leaves last month's payment alone", () => expect(looksPaid([bill("a", "Google Workspace", 120000, "2026-12-01")], [line("1", "Google Workspace", 145000, "2026-11-03")]).size).toBe(0));
  it("never settles two bills with one line", () => expect(looksPaid([bill("a", "Rent Office", 500, "2026-10-01"), bill("b", "Rent Office", 500, "2026-10-01")], [line("1", "Rent Office", 500, "2026-10-01")]).size).toBe(1));
  it("does not match on amount alone weeks later", () => expect(looksPaid([bill("a", "Printer Shop", 50000, "2026-10-01")], [line("1", "Somebody Else", 50000, "2026-10-25", "transport")]).size).toBe(0));
  it("tells alike words from different ones", () => { expect(alike("lovable", "loveable")).toBeGreaterThan(0.7); expect(alike("google", "lovable")).toBeLessThan(0.4); });
});
describe("dates, part payments and tax notes", () => {
  it("sorts by due date", () => { expect(when("2026-12-01", "2026-12-27")).toBe("Overdue"); expect(when("2026-12-30", "2026-12-27")).toBe("Next 7 days"); expect(when(null, "2026-12-27")).toBe("No date"); expect(monthlyDue("2026-12-01", 31)).toBe("2026-12-28"); });
  it("keeps what is left when only part was paid", () => { expect(settle(1000, 0, [400])).toEqual({ amount_paid_ugx: 400, status: "part_paid" }); expect(settle(1000, 400, [700])).toEqual({ amount_paid_ugx: 1000, status: "paid" }); });
  it("mentions withholding only when it could apply", () => { expect(taxNotes({ left: 900000, category: "rent", from: "Supplier bill" })).toEqual([]); expect(taxNotes({ left: 1200000, category: "rent", from: "Supplier bill" })).toHaveLength(1); });
});
