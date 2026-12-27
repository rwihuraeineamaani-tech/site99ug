/** Working out what is owed, when it is due, and which cashbook line may already have paid it. */
export type Bill = {
  id: string; source: "invoice" | "loan_disbursement"; from: "Money request" | "Monthly bill" | "Talent" | "Supplier bill" | "Loan";
  payee: string; what: string; number: string | null; category: string; total: number; left: number; raised: string; due: string | null;
  askedBy: string | null; approvedBy: string | null; approver: string | null; file: string | null; runLine: string | null; request: string | null;
};
export type OutLine = { id: string; date: string; amount: number; who: string; note: string | null; category: string; wallet: string; number: string | null; tid: string | null };

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);
const words = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !["monthly", "subscription", "server", "payment", "site", "limited", "uganda", "company"].includes(w));
const pairs = (w: string) => Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2));
/** How alike two words are, from 0 to 1, so Lovable still finds Loveable. */
export function alike(a: string, b: string): number {
  if (a === b) return 1;
  const left = pairs(b); let hit = 0;
  const all = pairs(a); all.forEach((p) => { const i = left.indexOf(p); if (i >= 0) { hit++; left.splice(i, 1); } });
  return (2 * hit) / (all.length + b.length - 1);
}
const sameName = (a: string, b: string) => words(a).some((x) => words(b).some((y) => alike(x, y) >= 0.7));

/** 0 means nothing in common. 5 and up is worth showing as "this looks paid". */
export function likeness(b: Pick<Bill, "payee" | "what" | "category" | "left" | "raised">, l: OutLine): number {
  const gap = Math.abs(l.amount - b.left) / Math.max(1, b.left), when = days(l.date, b.raised);
  if (gap > 0.3 || when < -7 || when > 45) return 0;
  const name = sameName(b.payee, `${l.who} ${l.note ?? ""}`) || sameName(b.what, `${l.who} ${l.note ?? ""}`);
  return (gap <= 0.02 ? 4 : gap <= 0.1 ? 2 : 1) + (Math.abs(when) <= 3 ? 1 : 0) + (name ? 4 : 0) + (l.category === b.category ? 1 : 0);
}
/** Pairs each bill with at most one line, best first, so one payment never settles two bills. */
export function looksPaid(bills: Bill[], lines: OutLine[]): Map<string, OutLine> {
  const all = bills.filter((b) => b.source === "invoice").flatMap((b) => lines.map((l) => ({ b, l, s: likeness(b, l), far: Math.abs(days(l.date, b.raised)) }))).filter((x) => x.s >= 5).sort((x, y) => y.s - x.s || x.far - y.far);
  const out = new Map<string, OutLine>(), used = new Set<string>();
  all.forEach(({ b, l }) => { if (!out.has(b.id) && !used.has(l.id)) { out.set(b.id, l); used.add(l.id); } });
  return out;
}

export type When = "Overdue" | "Next 7 days" | "Later" | "No date";
export const when = (due: string | null, today: string): When => (!due ? "No date" : due < today ? "Overdue" : days(due, today) <= 7 ? "Next 7 days" : "Later");
/** The day a monthly bill falls due. */
export const monthlyDue = (month: string, day: number | null | undefined) => `${month.slice(0, 7)}-${String(Math.min(28, Math.max(1, day ?? 1))).padStart(2, "0")}`;
export const lateBy = (due: string, today: string) => days(today, due);

/** What a bill's record becomes once these lines are linked to it. */
export function settle(total: number, paidBefore: number, amounts: number[]) {
  const paid = Math.min(total, paidBefore + amounts.reduce((a, b) => a + b, 0));
  return { amount_paid_ugx: paid, status: paid >= total ? ("paid" as const) : ("part_paid" as const) };
}

/** What each kind of account needs as proof, and why a payment cannot go yet. */
export const proofLabel = (kind?: string) => (kind === "cash" ? "Who received the cash" : kind === "mobile_money" ? "Transaction ID (TID)" : "Bank reference");
export const proofText = (kind: string | undefined, t: string) => (kind === "cash" ? `Cash received by ${t.trim()}` : t.trim());
/** Uganda rules worth a look before paying. They inform, and never block. */
export function taxNotes(b: Pick<Bill, "left" | "category" | "from">): string[] {
  const out: string[] = [];
  if (b.from === "Talent" || b.category === "talent") out.push("Payments to public entertainers can carry 6% withholding tax. Ask your accountant whether this one does.");
  else if (b.left > 1_000_000 && b.from !== "Loan") out.push("Over UGX 1 million: hold back 6% withholding tax if URA has named Site 99 a withholding agent.");
  return out;
}
