import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { balancesNow, everyRow, loadAccounts, type Account } from "@/lib/accounts";
import { looksPaid, monthlyDue, type Bill, type OutLine } from "@/lib/payables";
import { liveEntries } from "@/lib/statements";

type Line = { id: string; wallet_id: string; direction: string; amount_ugx: number; entry_date: string; category: string; counterparty_name: string; note: string | null; doc_number: string | null; tid: string | null; reference: string | null; invoice_id: string | null; transaction_id: string | null; charge_for_id: string | null; reverses_id: string | null; transfer_group_id: string | null; attachment_path: string | null; created_by: string | null };
export type Paid = Line & { bill: { number: string | null; note: string | null; askedBy: string | null; approvedBy: string | null } | null; charge: number; receipt: boolean; reversedAt: boolean; paidBy: string | null };
const must = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

async function load() {
  const [bills, runs, loans, out, accounts, cash, team, roles, settings, repeats, requests, runLines] = await Promise.all([
    supabase.from("invoices").select("id, number, status, party_name, category, total_ugx, amount_paid_ugx, issue_date, due_date, note, file_path, cash_request_id, payment_run_line_id, talent_booking_id, approved_by").eq("direction", "in"),
    supabase.from("payment_runs").select("id, month, approved_by"),
    supabase.from("loans").select("id, counterparty_name, principal_ugx, purpose, start_on, direction, status, founder_approved_by, founder_approved_at").eq("status", "active").eq("direction", "out"),
    supabase.from("transactions").select("id, source_kind, source_id, invoice_path, reverses_txn_id, paid_by").limit(5000),
    loadAccounts(),
    everyRow<Line>((a, b) => supabase.from("cashbook_entries").select("id, wallet_id, direction, amount_ugx, entry_date, category, counterparty_name, note, doc_number, tid, reference, invoice_id, transaction_id, charge_for_id, reverses_id, transfer_group_id, attachment_path, created_by").order("id").range(a, b)),
    supabase.from("team_members").select("user_id, display_name, email"),
    supabase.from("user_roles").select("user_id, role").in("role", ["admin", "founder", "managing_director"]),
    supabase.from("finance_settings").select("dual_pin_threshold_ugx").eq("id", 1).maybeSingle(),
    supabase.from("recurring_payments").select("id, day_of_month"),
    supabase.from("cash_requests").select("id, requester, needed_on, founder_approved_by, md_approved_by, attachment_path"),
    supabase.from("payment_run_lines").select("id, run_id, recurring_id"),
  ]);
  const names: Record<string, string> = Object.fromEntries(must(team).filter((t) => t.user_id).map((t) => [t.user_id as string, t.display_name || t.email || "Team member"])), name = (id: string | null | undefined) => (id ? names[id] ?? "Someone who left" : null);
  const txns = must(out), undone = new Set(txns.map((t) => t.reverses_txn_id).filter(Boolean)), req = new Map(must(requests).map((r) => [r.id, r])), rl = new Map(must(runLines).map((r) => [r.id, r])), run = new Map(must(runs).map((r) => [r.id, r])), day = new Map(must(repeats).map((r) => [r.id, r.day_of_month]));
  const all: (Bill & { status: string })[] = must(bills).map((b) => {
    const r = b.cash_request_id ? req.get(b.cash_request_id) : undefined, l = b.payment_run_line_id ? rl.get(b.payment_run_line_id) : undefined, m = l ? run.get(l.run_id) : undefined, by = r?.founder_approved_by ?? r?.md_approved_by ?? m?.approved_by ?? b.approved_by;
    return { id: b.id, source: "invoice" as const, from: b.cash_request_id ? "Money request" : l ? "Monthly bill" : b.talent_booking_id ? "Talent" : "Supplier bill", payee: b.party_name, what: b.note || b.category.replace(/_/g, " "), number: b.number, category: b.category, total: b.total_ugx, left: Math.max(0, b.total_ugx - (b.amount_paid_ugx ?? 0)), raised: b.issue_date, due: b.due_date ?? r?.needed_on ?? (m ? monthlyDue(m.month, l?.recurring_id ? day.get(l.recurring_id) : 1) : null), askedBy: name(r?.requester), approvedBy: name(by), approver: by ?? null, file: b.file_path ?? r?.attachment_path ?? null, runLine: b.payment_run_line_id, request: b.cash_request_id, status: b.status };
  });
  /* A loan stays active after it is paid out, so one with a payment that still stands is not owed again. */
  const sent = new Set(txns.filter((t) => t.source_kind === "loan_disbursement" && !undone.has(t.id)).map((t) => t.source_id));
  const lend: Bill[] = must(loans).filter((l) => !sent.has(l.id) && l.founder_approved_at).map((l) => ({ id: l.id, source: "loan_disbursement", from: "Loan", payee: l.counterparty_name, what: l.purpose || "Loan to pay out", number: null, category: "loan", total: l.principal_ugx, left: l.principal_ugx, raised: l.start_on, due: l.start_on, askedBy: null, approvedBy: name(l.founder_approved_by), approver: l.founder_approved_by, file: null, runLine: null, request: null }));
  const due = [...all.filter((b) => ["approved", "part_paid"].includes(b.status) && b.left > 0), ...lend].sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || a.payee.localeCompare(b.payee));
  const live = liveEntries(cash), spent = live.filter((l) => l.direction === "out" && !l.charge_for_id), free: OutLine[] = spent.filter((l) => !l.invoice_id && !l.transaction_id).map((l) => ({ id: l.id, date: l.entry_date, amount: l.amount_ugx, who: l.counterparty_name, note: l.note, category: l.category, wallet: l.wallet_id, number: l.doc_number, tid: l.tid || l.reference }));
  const byBill = new Map(all.map((b) => [b.id, b])), txn = new Map(txns.map((t) => [t.id, t])), reversed = new Set(cash.map((l) => l.reverses_id).filter(Boolean));
  const paid: Paid[] = cash.filter((l) => l.direction === "out" && !l.charge_for_id && !l.reverses_id && !l.transfer_group_id && l.category !== "transfer").sort((a, b) => b.entry_date.localeCompare(a.entry_date)).map((l) => {
    const b = l.invoice_id ? byBill.get(l.invoice_id) : undefined, t = l.transaction_id ? txn.get(l.transaction_id) : undefined;
    return { ...l, bill: b ? { number: b.number, note: b.what, askedBy: b.askedBy, approvedBy: b.approvedBy } : null, charge: cash.filter((c) => c.charge_for_id === l.id).reduce((s, c) => s + c.amount_ugx, 0), receipt: !!(l.attachment_path || t?.invoice_path), reversedAt: reversed.has(l.id) || (t ? undone.has(t.id) : false), paidBy: name(t?.paid_by ?? l.created_by) };
  });
  return {
    due, free, paid, accounts, looks: looksPaid(due, free), waiting: all.filter((b) => b.status === "draft"), balances: balancesNow(accounts, cash), limit: settings.data?.dual_pin_threshold_ugx || 1_000_000,
    seconds: [...new Set(must(roles).map((r) => r.user_id))].map((id) => ({ user_id: id, name: names[id] ?? "Leadership" })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}
export type Payables = Awaited<ReturnType<typeof load>> & { accounts: Account[] };
export const usePayables = (on = true) => useQuery({ queryKey: ["payables"], enabled: on, staleTime: 15_000, queryFn: load });
