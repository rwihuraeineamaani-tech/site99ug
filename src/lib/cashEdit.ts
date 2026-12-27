/** What may be changed straight in the cashbook sheet. Amount, date and direction never change: a wrong line is reversed. */
import type { Account } from "@/lib/accounts";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/finance";

export type CashField = "category" | "wallet_id" | "counterparty_name" | "note" | "tid" | "owner" | "matched";
export type CashLine = { id: string; direction: string; category: string; wallet_id: string; tid?: string | null; counterparty_name: string; invoice_id?: string | null; reconciled_at?: string | null; transfer_group_id?: string | null; charge_for_id?: string | null };

export const categoriesFor = (dir: string) => (dir === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).filter((c) => c !== "transfer");
/** Why a line cannot take this change, or null when it can. */
export function whyNot(e: CashLine, field: CashField, value: string, accounts: Account[]): string | null {
  switch (field) {
    case "category": return e.transfer_group_id ? "A move between accounts has no category." : value && value !== e.category && !categoriesFor(e.direction).includes(value) ? `That category is only for money ${e.direction === "in" ? "out" : "in"}.` : null;
    case "wallet_id": {
      if (e.transfer_group_id) return "This is a move between accounts. Reverse it and move the money again.";
      if (e.charge_for_id) return "This charge follows its payment. Change the payment instead.";
      if (e.reconciled_at) return "This line is matched to a statement. Unmatch it first.";
      const a = accounts.find((x) => x.id === value);
      return a && !a.active && value !== e.wallet_id ? `${a.name} is closed.` : a?.kind === "mobile_money" && value !== e.wallet_id && !e.tid?.trim() ? "Mobile money needs its transaction ID first." : null;
    }
    case "counterparty_name": return value.trim() ? null : "Say who it was.";
    case "owner": return e.invoice_id ? "Its invoice decides the client. Change the invoice link instead." : null;
    default: return null;
  }
}
/** The lines that can take the change, and the reasons for the ones that cannot. */
export function planChange(list: CashLine[], field: CashField, value: string, accounts: Account[]) {
  const ids: string[] = [], left: string[] = [];
  list.forEach((e) => { const no = whyNot(e, field, value, accounts); if (no) left.push(no); else ids.push(e.id); });
  return { ids, left };
}
export function toRow(field: Exclude<CashField, "matched" | "wallet_id">, value: string): Record<string, string | null> {
  if (field === "owner") { const [k, id] = value.split(":"); return { resident_id: k === "r" ? id : null, project_id: k === "p" ? id : null }; }
  if (field === "category") return { category: value };
  if (field === "counterparty_name") return { counterparty_name: value.trim() };
  return { [field]: value.trim() || null };
}
