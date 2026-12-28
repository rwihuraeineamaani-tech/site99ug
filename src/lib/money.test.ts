import { describe, expect, it } from "vitest";
import { accountHint, balanceBefore, type Account } from "./accounts";
import { blankLine, entryProblem, entryRows, lastTime, lookAlikes, type EntryDraft, type PastEntry } from "./entries";
import { pairUp, readAmount, readDate, readStatement } from "./bankStatement";
import { ageing, buildLedger } from "./ledger";
import { buildStatements } from "./statements";

const acc = (id: string, name: string, kind: string, o = 0, active = true): Account => ({ id, name, kind, color: "#000", active, opening_balance_ugx: o, opening_date: "2026-11-01", sort: 1 });
const A = [acc("m", "MTN MoMo", "mobile_money", 1000), acc("a", "Airtel Money", "mobile_money"), acc("c", "Cash", "cash"), acc("b", "Bank", "bank")];
const mv = (w: string, d: string, v: number, day: string) => ({ wallet_id: w, direction: d, amount_ugx: v, entry_date: day });

describe("accounts", () => {
  const moves = [mv("m", "in", 500, "2026-10-01"), mv("m", "in", 300, "2026-11-05"), mv("m", "out", 100, "2026-12-01"), mv("c", "in", 50, "2026-12-01")];
  it("never adds old lines on top of an opening balance", () => {
    expect(balanceBefore(A[0], moves)).toBe(1200);
    expect(balanceBefore(A[0], moves, "2026-12-01")).toBe(1300);
    expect(balanceBefore(A[0], moves, "2026-11-01")).toBe(1000);
    expect(balanceBefore(A[0], moves, "2026-10-15")).toBe(1000);
    expect(balanceBefore(A[0], moves, "2026-10-01")).toBe(500);
    expect(balanceBefore(A[2], moves)).toBe(50);
  });
  it("spots a note that names another account", () => {
    expect(accountHint("Money was paid in cash ", A[0], A)?.id).toBe("c");
    expect(accountHint("money was delivered in cash", A[0], A)?.id).toBe("c");
    expect(accountHint("No transaction ID as money was in cash", A[0], A)?.id).toBe("c");
    expect(accountHint("sent on airtel", A[0], A)?.id).toBe("a");
    expect(accountHint("cashew nuts", A[0], A)).toBeNull();
    expect(accountHint("paid in cash", A[2], A)).toBeNull();
  });
});

const draft = (o: Partial<EntryDraft> = {}): EntryDraft => ({ direction: "out", accountId: "c", date: "2026-12-27", who: "Boda", whoKind: "supplier", reference: "", tid: "", charge: 0, attachment: null, lines: [{ ...blankLine("out"), amount: 5000 }], ...o });
describe("logging an entry", () => {
  it("will not save without an account", () => {
    expect(entryProblem(draft({ accountId: "" }), A)).toMatch(/account the money left/);
    expect(entryProblem(draft({ accountId: "", direction: "in" }), A)).toMatch(/came into/);
    expect(entryProblem(draft(), A)).toBeNull();
    expect(entryProblem(draft({ accountId: "m" }), A)).toMatch(/TID/);
    expect(entryProblem(draft({ accountId: "m", tid: "123" }), A)).toBeNull();
    expect(entryProblem(draft({ lines: [{ ...blankLine("out"), amount: 5 }, blankLine("out")] }), A)).toMatch(/Every line/);
    expect(entryProblem(draft(), [acc("c", "Cash", "cash", 0, false)])).toMatch(/closed/);
  });
  it("saves split lines and the charge on the same account", () => {
    let n = 0;
    const rows = entryRows(draft({ accountId: "m", tid: " T1 ", charge: 500, lines: [{ ...blankLine("out"), amount: 5000 }, { ...blankLine("out"), amount: 7000, category: "transport", residentId: "r" }] }), A[0], "u", () => `n${++n}`);
    expect(rows.map((r) => [r.wallet_id, r.direction, r.amount_ugx, r.category])).toEqual([["m", "out", 5000, "general"], ["m", "out", 7000, "transport"], ["m", "out", 500, "mobile_money_charges"]]);
    expect(rows[2].charge_for_id).toBe("n1");
    expect(rows.every((r) => r.tid === "T1")).toBe(true);
    expect(rows.map((r) => Object.keys(r).sort().join())).toEqual(Array(3).fill(Object.keys(rows[0]).sort().join()));
  });
  const past: PastEntry[] = [
    { id: "1", wallet_id: "a", direction: "out", amount_ugx: 5000, entry_date: "2026-12-25", category: "transport", counterparty_name: "Boda ", counterparty_kind: "supplier", tid: "XYZ9" },
    { id: "2", wallet_id: "a", direction: "in", amount_ugx: 5000, entry_date: "2026-12-25", category: "transport", counterparty_name: "Boda", counterparty_kind: "supplier", reverses_id: "9" },
  ];
  it("warns about a line that may already be in the book, and remembers last time", () => {
    expect(lookAlikes(draft(), past).map((p) => p.id)).toEqual(["1"]);
    expect(lookAlikes(draft({ date: "2026-12-31", tid: "xyz9" }), past)).toHaveLength(1);
    expect(lookAlikes(draft({ date: "2026-12-31" }), past)).toHaveLength(0);
    expect(lookAlikes(draft(), [...past, { ...past[1], id: "3", reverses_id: "1" }])).toHaveLength(0);
    expect(lastTime("boda", "out", past)?.category).toBe("transport");
  });
});

describe("a bank or mobile money statement", () => {
  it("reads dates and amounts the Ugandan way", () => {
    expect(readDate("05/12/2026")).toBe("2026-12-05"); expect(readDate("27-Dec-26 14:00")).toBe("2026-12-27"); expect(readDate("2026-12-27T10:00")).toBe("2026-12-27"); expect(readDate("Total")).toBe(""); expect(readDate("31/02/2026")).toBe("");
    expect(readAmount("UGX 1,250,000.00")).toBe(1250000); expect(readAmount("(5,000)")).toBe(-5000); expect(readAmount("-300")).toBe(-300); expect(readAmount("")).toBe(0);
  });
  it("finds the headings, and pairs lines by TID, then amount and day", () => {
    const s = readStatement('MTN statement\nAccount,0770\n\nDate,Transaction ID,Details,Paid In,Withdrawn,Balance\n03/12/2026,16294753,"Springs, Ltd","1,000,000",,1000000\n04/12/2026,777123,Boda,,20500,979500\n10/12/2026,888123,Unknown,,9000,970500\nTotal,,,,,\n');
    expect(s.lines).toHaveLength(3);
    expect(s.lines[0]).toMatchObject({ date: "2026-12-03", in: 1000000, out: 0, text: "Springs, Ltd", balance: 1000000 });
    const b = (id: string, date: string, direction: string, amount: number, tid = "") => ({ id, date, direction, amount, who: "", tid, ref: "", matched: false });
    const p = pairUp(s.lines, [b("x", "2026-12-08", "in", 1000000, "16294753"), b("y", "2026-12-03", "out", 20500), b("z", "2026-12-03", "out", 400)]);
    expect(p.pairs.get(s.lines[0].key)).toMatchObject({ sure: true, book: { id: "x" } });
    expect(p.pairs.get(s.lines[1].key)).toMatchObject({ sure: true, book: { id: "y" } });
    expect(p.missing.map((m) => m.out)).toEqual([9000]);
    expect(p.extra.map((m) => m.id)).toEqual(["z"]);
  });
  it("reads one amount column with a debit or credit word, and says when it cannot", () => {
    const s = readStatement("Date;Narration;Amount;DR/CR\n01.12.2026;Fee;500;DR\n02.12.2026;Pay;900;CR");
    expect(s.lines.map((l) => [l.in, l.out])).toEqual([[0, 500], [900, 0]]);
    expect(readStatement("hello,world\n1,2").problem).toBeTruthy();
  });
});

describe("the accountant's books", () => {
  const e = (id: string, w: string, d: string, v: number, c: string, day: string, x = {}) => ({ id, wallet_id: w, direction: d, amount_ugx: v, category: c, entry_date: day, counterparty_name: "", ...x });
  const E = [e("0", "m", "in", 99, "client_payment", "2026-10-01"), e("1", "m", "in", 900, "client_payment", "2026-11-03"), e("2", "m", "out", 200, "general", "2026-12-02"), e("3", "m", "out", 300, "transfer", "2026-12-03"), e("4", "c", "in", 300, "transfer", "2026-12-03"), e("5", "c", "out", 50, "equipment_purchase", "2026-12-04"), e("6", "m", "in", 200, "general", "2026-12-05", { reverses_id: "2" }), e("7", "b", "in", 400, "loan_in", "2026-12-06"), e("8", "b", "in", 70, "other", "2026-12-06")];
  it("always balances, and agrees with the account balances", () => {
    const l = buildLedger(A, E, "2026-12-01", "2027-01-01");
    expect(l.debit).toBe(l.credit);
    const get = (k: string) => l.rows.find((r) => r.key === k)?.balance;
    expect(get("m")).toBe(balanceBefore(A[0], E)); expect(get("c")).toBe(250); expect(get("transfer")).toBe(0); expect(get("general")).toBe(0); expect(get("loans_owed")).toBe(-400); expect(get("equipment_purchase")).toBe(50); expect(get("other_in")).toBe(-70);
    expect(l.rows.find((r) => r.key === "client_payment")).toMatchObject({ opening: -900, credit: 0 });
  });
  it("sorts what is owed by how late it is", () => {
    const i = (id: string, p: string, t: number, paid: number, due: string, status = "sent") => ({ id, party_name: p, number: id, total_ugx: t, amount_paid_ugx: paid, due_date: due, issue_date: due, status });
    const a = ageing([i("1", "Springs", 500, 100, "2026-12-31"), i("2", "springs ", 300, 0, "2026-12-01"), i("3", "Old", 100, 0, "2026-01-01"), i("4", "Old", 100, 0, "2026-01-01", "void"), i("5", "Old", 100, 0, "2026-01-01", "draft")], "2026-12-27");
    expect(a.total).toBe(800); expect(a.ages).toEqual([400, 300, 0, 0, 100]); expect(a.rows).toHaveLength(2);
  });
  it("does not call money we lent coming home income", () => {
    const s = buildStatements([{ id: "1", direction: "in", amount_ugx: 100, category: "loan_repayment" }]);
    expect(s.revenue).toBe(0); expect(s.netCash).toBe(100);
  });
});
