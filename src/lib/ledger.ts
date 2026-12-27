import { CAPEX_CATEGORIES, catLabel } from "@/lib/finance";
import type { Account } from "@/lib/accounts";

/** The accountant's view: every cashbook line seen as two sides, so the books always balance. */
export type LedgerEntry = { id: string; wallet_id: string; direction: string; amount_ugx: number; entry_date: string; category: string; counterparty_name: string; doc_number?: string | null; note?: string | null; reverses_id?: string | null };
export type Section = "Money we hold" | "Things we own" | "What we owe" | "Owners" | "Income" | "Costs" | "Between accounts";
export type Head = { code: string; name: string; section: Section; key: string };
export type LedgerRow = Head & { opening: number; debit: number; credit: number; balance: number; lines: LedgerEntry[] };

/** Which heading a category belongs under. The same word can mean income coming in and a cost going out. */
export function headFor(category: string, direction: string): Omit<Head, "code"> {
  const c = category;
  if (c === "transfer") return { key: "transfer", name: "Transfers", section: "Between accounts" };
  if (["loan_in", "loan_repayment"].includes(c)) return { key: "loans_owed", name: "Loans we took", section: "What we owe" };
  if (c === "loan") return { key: "loans_given", name: "Money we lent out", section: "Things we own" };
  if (c === "taxes_paid") return { key: c, name: catLabel(c), section: "Costs" };
  if (["owner_capital", "owner_drawings"].includes(c)) return { key: c, name: catLabel(c), section: "Owners" };
  if (CAPEX_CATEGORIES.includes(c)) return { key: c, name: catLabel(c), section: "Things we own" };
  if (c === "refund") return { key: "refund", name: "Refunds to us", section: "Income" };
  if (["client_payment", "event_sales", "project_fee"].includes(c)) return { key: c, name: catLabel(c), section: "Income" };
  if (direction === "in" && ["retainer", "other"].includes(c)) return { key: `${c}_in`, name: c === "retainer" ? "Retainers from clients" : "Other income", section: "Income" };
  return { key: c, name: catLabel(c), section: "Costs" };
}
const START: Record<Section, number> = { "Money we hold": 1000, "Things we own": 1500, "What we owe": 2000, Owners: 3000, Income: 4000, Costs: 5000, "Between accounts": 9000 };

/** Debits minus credits for every heading, up to a day. `from` splits what was there before from what moved in the period. */
export function buildLedger(accounts: Account[], entries: LedgerEntry[], from: string, to: string): { rows: LedgerRow[]; debit: number; credit: number } {
  const map = new Map<string, LedgerRow>();
  const row = (h: Omit<Head, "code">) => { let r = map.get(h.key); if (!r) map.set(h.key, (r = { ...h, code: "", opening: 0, debit: 0, credit: 0, balance: 0, lines: [] })); return r; };
  for (const a of accounts) {
    const r = row({ key: a.id, name: a.name, section: "Money we hold" });
    const v = Number(a.opening_balance_ugx || 0);
    if (v && a.opening_date < to) {
      const eq = row({ key: "opening", name: "Opening balances", section: "Owners" });
      if (a.opening_date < from) { r.opening += v; eq.opening -= v; } else { if (v > 0) { r.debit += v; eq.credit += v; } else { r.credit -= v; eq.debit -= v; } }
    }
  }
  const start = new Map(accounts.map((a) => [a.id, a.opening_date]));
  for (const e of entries) {
    // Lines older than the opening balance are already inside it.
    if (e.entry_date >= to || e.entry_date < (start.get(e.wallet_id) ?? "")) continue;
    const v = Number(e.amount_ugx) || 0, isIn = e.direction === "in";
    const bank = map.get(e.wallet_id), other = row(headFor(e.category, reverseOf(e) ?? e.direction));
    if (!bank) continue;
    if (e.entry_date < from) { bank.opening += isIn ? v : -v; other.opening += isIn ? -v : v; continue; }
    if (isIn) { bank.debit += v; other.credit += v; } else { bank.credit += v; other.debit += v; }
    bank.lines.push(e); other.lines.push(e);
  }
  const rows = [...map.values()].filter((r) => r.opening || r.debit || r.credit || r.section === "Money we hold");
  const count: Partial<Record<Section, number>> = {};
  rows.sort((a, b) => START[a.section] - START[b.section] || (a.section === "Money we hold" ? 0 : a.name.localeCompare(b.name)));
  for (const r of rows) { count[r.section] = (count[r.section] ?? 0) + 1; r.code = String(START[r.section] + (count[r.section] as number) * 10); r.balance = r.opening + r.debit - r.credit; }
  return { rows, debit: rows.reduce((t, r) => t + Math.max(0, r.balance), 0), credit: rows.reduce((t, r) => t + Math.max(0, -r.balance), 0) };
}
/** A reversal sits under the same heading as the line it cancels. */
function reverseOf(e: LedgerEntry) { return e.reverses_id ? (e.direction === "in" ? "out" : "in") : null; }

export type OpenInvoice = { id: string; party_name: string; number: string | null; total_ugx: number; amount_paid_ugx: number; due_date: string | null; issue_date: string; status: string };
export const AGES = ["Not due yet", "1 to 30 days late", "31 to 60 days late", "61 to 90 days late", "Over 90 days late"] as const;
/** Who owes what, and how late it is. */
export function ageing(list: OpenInvoice[], today: string) {
  const by = new Map<string, { name: string; ages: number[]; total: number; items: (OpenInvoice & { left: number; late: number })[] }>();
  for (const i of list) {
    const left = i.total_ugx - i.amount_paid_ugx;
    if (left <= 0 || ["paid", "void", "draft"].includes(i.status)) continue;
    const late = Math.round((Date.parse(today) - Date.parse(i.due_date ?? i.issue_date)) / 864e5), k = late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4;
    const p = by.get(i.party_name.trim().toLowerCase()) ?? { name: i.party_name.trim(), ages: [0, 0, 0, 0, 0], total: 0, items: [] };
    p.ages[k] += left; p.total += left; p.items.push({ ...i, left, late }); by.set(i.party_name.trim().toLowerCase(), p);
  }
  const rows = [...by.values()].sort((a, b) => b.total - a.total);
  return { rows, ages: AGES.map((_, k) => rows.reduce((t, r) => t + r.ages[k], 0)), total: rows.reduce((t, r) => t + r.total, 0) };
}
