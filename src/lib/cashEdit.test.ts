import { describe, expect, it } from "vitest";
import type { Account } from "@/lib/accounts";
import { planChange, toRow, whyNot, type CashLine } from "@/lib/cashEdit";
const e = (v: Partial<CashLine> = {}): CashLine => ({ id: "1", direction: "out", category: "general", wallet_id: "bank", counterparty_name: "A", tid: null, ...v });
const acc = [{ id: "bank", name: "Bank", kind: "bank", active: true }, { id: "momo", name: "MoMo", kind: "mobile_money", active: true }, { id: "old", name: "Old", kind: "cash", active: false }] as unknown as Account[];
describe("changing cashbook lines in the sheet", () => {
  it("keeps money-in and money-out categories apart", () => { expect(planChange([e(), e({ id: "2", direction: "in", category: "client_payment" })], "category", "transport", acc)).toEqual({ ids: ["1"], left: ["That category is only for money out."] }); });
  it("will not move matched lines, moves, charges, or mobile money with no ID", () => {
    expect([e({ reconciled_at: "x" }), e({ transfer_group_id: "x" }), e({ charge_for_id: "x" }), e()].map((l) => !!whyNot(l, "wallet_id", "momo", acc))).toEqual([true, true, true, true]);
    expect(whyNot(e({ tid: "123" }), "wallet_id", "momo", acc)).toBeNull(); expect(whyNot(e(), "wallet_id", "old", acc)).toBe("Old is closed.");
  });
  it("saves only what was changed", () => { expect(toRow("owner", "r:9")).toEqual({ resident_id: "9", project_id: null }); expect(toRow("owner", "")).toEqual({ resident_id: null, project_id: null }); expect(toRow("note", " ")).toEqual({ note: null }); expect(whyNot(e(), "counterparty_name", " ", acc)).toBe("Say who it was."); expect(whyNot(e({ invoice_id: "i" }), "owner", "r:1", acc)).toBeTruthy(); });
});
