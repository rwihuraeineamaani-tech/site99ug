import type { Account } from "@/lib/accounts";

export type EntryLine = { category: string; amount: number; residentId: string; projectId: string; contractId: string; invoiceId: string; note: string };
export type EntryDraft = {
  direction: "in" | "out"; accountId: string; date: string; who: string; whoKind: string; reference: string; tid: string; charge: number; attachment: string | null; lines: EntryLine[];
};
export type PastEntry = { id: string; wallet_id: string; direction: string; amount_ugx: number; entry_date: string; category: string; counterparty_name: string; counterparty_kind: string; tid?: string | null; reference?: string | null; reverses_id?: string | null; resident_id?: string | null; charge_for_id?: string | null };

export const blankLine = (direction: "in" | "out"): EntryLine => ({ category: direction === "in" ? "client_payment" : "general", amount: 0, residentId: "", projectId: "", contractId: "", invoiceId: "", note: "" });
export const wholeNumber = (t: string) => Math.round(Number(String(t).replace(/[^\d.]/g, "")) || 0);
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" });

/** The first thing wrong with an entry, in plain words, or null when it can be saved. */
export function entryProblem(d: EntryDraft, accounts: Account[]): string | null {
  const a = accounts.find((x) => x.id === d.accountId);
  if (!a) return d.direction === "in" ? "Choose the account the money came into." : "Choose the account the money left.";
  if (!a.active) return `${a.name} is closed. Choose another account.`;
  if (!d.lines.length || d.lines.some((l) => !(l.amount > 0))) return d.lines.length > 1 ? "Every line needs an amount." : "Enter the amount.";
  if (d.lines.some((l) => l.amount > 2_000_000_000)) return "That amount is too big for one line.";
  if (!d.who.trim()) return d.direction === "in" ? "Who sent the money?" : "Who was paid?";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return "Choose the date.";
  if (a.kind === "mobile_money" && !d.tid.trim()) return `${a.name} needs the transaction ID (TID) from the SMS. Was it cash? Choose the cash account.`;
  return null;
}

/** The rows to save: one for each line, plus the bank or mobile money charge. They are saved together or not at all. */
export function entryRows(d: EntryDraft, account: Account, userId: string, newId: () => string = () => crypto.randomUUID()) {
  const base = { wallet_id: d.accountId, entry_date: d.date, created_by: userId, tid: d.tid.trim() || null };
  const rows = d.lines.map((l, i) => ({
    ...base, id: newId(), direction: d.direction as string, amount_ugx: l.amount, category: l.category, counterparty_name: d.who.trim(), counterparty_kind: d.whoKind,
    resident_id: l.residentId || null, project_id: l.projectId || null, resident_contract_id: l.contractId || null, invoice_id: l.invoiceId || null,
    note: l.note.trim() || null, reference: d.reference.trim() || null, attachment_path: d.attachment, charge_ugx: i === 0 ? d.charge : 0, charge_for_id: null as string | null,
  }));
  if (d.charge > 0) {
    const momo = account.kind === "mobile_money";
    rows.push({
      ...base, id: newId(), direction: "out", amount_ugx: d.charge, category: momo ? "mobile_money_charges" : "bank_charges", counterparty_name: momo ? "Mobile money charges" : "Bank charges", counterparty_kind: "other",
      resident_id: null, project_id: null, resident_contract_id: null, invoice_id: null, note: `Charge on ${d.direction === "in" ? "money from" : "payment to"} ${d.who.trim()}`, reference: null, attachment_path: null, charge_ugx: 0, charge_for_id: rows[0].id,
    });
  }
  return rows;
}

/** Lines already in the book that look like this one: the same TID, or the same amount and direction within three days. */
export function lookAlikes(d: EntryDraft, past: PastEntry[]) {
  const reversed = new Set(past.map((p) => p.reverses_id).filter(Boolean));
  const live = past.filter((p) => !p.reverses_id && !reversed.has(p.id) && !p.charge_for_id);
  const total = d.lines.reduce((t, l) => t + l.amount, 0), tid = d.tid.trim().toLowerCase();
  return live.filter((p) =>
    (tid.length > 3 && p.tid?.trim().toLowerCase() === tid) ||
    (p.direction === d.direction && total > 0 && p.amount_ugx === total && Math.abs(Date.parse(p.entry_date) - Date.parse(d.date)) <= 3 * 864e5));
}

/** What was chosen last time this person or company was paid, so it does not have to be chosen again. */
export function lastTime(who: string, direction: string, past: PastEntry[]) {
  const n = who.trim().toLowerCase();
  if (n.length < 2) return null;
  return past.filter((p) => p.direction === direction && !p.reverses_id && !p.charge_for_id && p.counterparty_name.trim().toLowerCase() === n).sort((a, b) => b.entry_date.localeCompare(a.entry_date))[0] ?? null;
}
