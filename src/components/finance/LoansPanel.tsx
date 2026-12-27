import { AddFold } from "@/components/phone/PhonePages";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import AccountPicker from "@/components/finance/AccountPicker";
import { balancesNow, loadAccounts, loadMoves, type Account } from "@/lib/accounts";
import { today, wholeNumber } from "@/lib/entries";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { toast } from "sonner";
import { SectionHeading, StatusChip, Money } from "@/components/system";
import { useMyRoles } from "@/hooks/useMyRoles";
import { LOAN_STATUS_LABEL, dayLabel } from "@/lib/finance";

type Loan = {
  id: string;
  direction: string;
  counterparty_kind: string;
  counterparty_name: string;
  principal_ugx: number;
  agreed_total_ugx: number | null;
  purpose: string | null;
  schedule_note: string | null;
  start_on: string;
  status: string;
};

type Repayment = {
  id: string;
  loan_id: string;
  amount_ugx: number;
  due_on: string | null;
  paid_on: string | null;
  note: string | null;
};

const field =
  "mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm outline-none press focus:border-signal focus:ring-4 focus:ring-signal/10";
const pill =
  "press rounded-full border px-3 py-1.5 text-xs font-semibold focus-ring disabled:opacity-50 border-rule bg-paper-raised";

const TONE: Record<string, "amber" | "teal" | "neutral" | "stop"> = {
  pending_approval: "amber",
  active: "teal",
  settled: "neutral",
  written_off: "stop",
};

export default function LoansPanel({ onChanged }: { onChanged?: () => void }) {
  const { require: requirePin } = useFinanceLock();
  const { userId, canSeeFinance, isLeadership } = useMyRoles();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [busy, setBusy] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [paying, setPaying] = useState<{ loan: Loan; account: string; amount: string; date: string; tid: string } | null>(null);

  const [direction, setDirection] = useState("out");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("team");
  const [principal, setPrincipal] = useState("");
  const [agreed, setAgreed] = useState("");
  const [purpose, setPurpose] = useState("");
  const [schedule, setSchedule] = useState("");
  const [startOn, setStartOn] = useState(new Date().toISOString().slice(0, 10));

  const load = useCallback(async () => {
    const [{ data: ls }, { data: rs }] = await Promise.all([
      supabase.from("loans").select("*").order("created_at", { ascending: false }),
      supabase.from("loan_repayments").select("*").order("created_at", { ascending: false }),
    ]);
    setLoans((ls as Loan[]) ?? []);
    setRepayments((rs as Repayment[]) ?? []);
    const [a, m] = await Promise.all([loadAccounts(), loadMoves()]);
    setAccounts(a);
    setBalances(balancesNow(a, m));
  }, []);

  useEffect(() => {
    load().catch((x) => toast.error((x as Error).message));
  }, [load]);

  const add = async () => {
    const value = Number(principal.replace(/[^\d]/g, ""));
    if (!name.trim() || !value) return toast.error("Enter who and how much.");
    setBusy(true);
    const { error } = await supabase.from("loans").insert({
      direction,
      counterparty_kind: kind,
      counterparty_name: name.trim(),
      principal_ugx: value,
      agreed_total_ugx: agreed ? Number(agreed.replace(/[^\d]/g, "")) : null,
      purpose: purpose || null,
      schedule_note: schedule || null,
      start_on: startOn,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setName("");
    setPrincipal("");
    setAgreed("");
    setPurpose("");
    setSchedule("");
    toast.success("Loan recorded, a founder still has to approve it.");
    load();
    onChanged?.();
  };

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("loans").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else load();
  };

  const paidFor = (id: string) =>
    repayments.filter((r) => r.loan_id === id && r.paid_on).reduce((s, r) => s + r.amount_ugx, 0);

  const repay = async () => {
    if (!paying) return;
    const value = wholeNumber(paying.amount), a = accounts.find((x) => x.id === paying.account), lent = paying.loan.direction === "out";
    if (!a) return toast.error(lent ? "Choose the account the money came into." : "Choose the account the money left.");
    if (!value) return toast.error("Enter the amount.");
    if (a.kind === "mobile_money" && !paying.tid.trim()) return toast.error("Mobile money needs the transaction ID (TID) from the SMS.");
    if (!userId || !(await requirePin())) return;
    setBusy(true);
    // The repayment is saved first because it can be taken back if the cashbook line fails.
    const rep = await supabase.from("loan_repayments").insert({ loan_id: paying.loan.id, amount_ugx: value, paid_on: paying.date, note: paying.tid.trim() ? `TID ${paying.tid.trim()}` : null }).select("id").single();
    if (rep.error || !rep.data) { setBusy(false); return toast.error(rep.error?.message ?? "The repayment was not saved."); }
    const line = await supabase.from("cashbook_entries").insert({ wallet_id: a.id, direction: lent ? "in" : "out", amount_ugx: value, entry_date: paying.date, category: "loan_repayment", counterparty_name: paying.loan.counterparty_name, counterparty_kind: "other", tid: paying.tid.trim() || null, note: paying.loan.purpose ? `Loan: ${paying.loan.purpose}` : "Loan repayment", created_by: userId }).select("id");
    if (line.error || !line.data?.length) {
      await supabase.from("loan_repayments").delete().eq("id", rep.data.id);
      setBusy(false);
      return toast.error(line.error?.message ?? "The cashbook line was not saved, so nothing was recorded.");
    }
    if (paidFor(paying.loan.id) + value >= (paying.loan.agreed_total_ugx ?? paying.loan.principal_ugx)) await supabase.from("loans").update({ status: "settled" }).eq("id", paying.loan.id);
    setBusy(false);
    setPaying(null);
    toast.success(`Repayment saved on ${a.name}.`);
    load();
    onChanged?.();
  };

  if (!canSeeFinance && !isLeadership) return null;

  return (
    <section className="space-y-10">
      <div>
        <SectionHeading index="01" title="Record a loan" hint="Money lent out, or borrowed" className="max-md:hidden" />
        <AddFold label="Record a loan">
        <div className="surface rounded-2xl p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">Direction</span>
            <select className={field} value={direction} onChange={(e) => setDirection(e.target.value)}>
              <option value="out">We are lending</option>
              <option value="in">We are borrowing</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">Who</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
          </label>
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">Type</span>
            <select className={field} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="team">Team member</option>
              <option value="client">Client</option>
              <option value="external">Outside party</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">Amount (UGX)</span>
            <input className={field} inputMode="numeric" value={principal} onChange={(e) => setPrincipal(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">Total to be repaid (optional)</span>
            <input className={field} inputMode="numeric" value={agreed} onChange={(e) => setAgreed(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">What for</span>
            <input className={field} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="eyebrow text-ink-faint">Repayment plan</span>
            <input className={field} value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="200,000 a month for 5 months" />
          </label>
          <div className="grid grid-cols-2 gap-3 items-end">
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Starts</span>
              <input className={field} type="date" value={startOn} onChange={(e) => setStartOn(e.target.value)} />
            </label>
            <button className="ctl ctl-solid eyebrow px-4 py-2.5 focus-ring" disabled={busy} onClick={add}>
              Save
            </button>
          </div>
        </div>
        </AddFold>
      </div>

      <div>
        <SectionHeading index="02" title="Loans" hint={`${loans.length} on the books`} />
        <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
          {loans.map((l) => {
            const target = l.agreed_total_ugx ?? l.principal_ugx;
            const paid = paidFor(l.id);
            return (
              <li key={l.id} className="px-4 py-3 flex flex-wrap items-center gap-3">
                <span className="text-base font-bold max-md:basis-full">{l.counterparty_name}</span>
                <StatusChip value={l.direction === "out" ? "lent out" : "borrowed"} tone={l.direction === "out" ? "amber" : "blue"} />
                <Money amount={l.principal_ugx} className="font-semibold" />
                <span className="text-[11px] text-ink-faint">
                  Repaid <Money amount={paid} /> of <Money amount={target} />, from {dayLabel(l.start_on)}
                  {l.schedule_note ? `, ${l.schedule_note}` : ""}
                </span>
                <StatusChip value={LOAN_STATUS_LABEL[l.status] ?? l.status} tone={TONE[l.status] ?? "neutral"} />
                <div className="ml-auto flex items-center gap-2">
                  {l.status === "active" && (
                    <button className={pill} disabled={busy} onClick={() => setPaying({ loan: l, account: "", amount: "", date: today(), tid: "" })}>
                      Record repayment
                    </button>
                  )}
                  {l.status === "active" && paid >= target && (
                    <button className={pill} onClick={() => setStatus(l.id, "settled")}>
                      Settle
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {loans.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">No loans on the books.</li>}
        </ul>
      </div>
      {paying && (
        <Dialog open onOpenChange={(o) => { if (!o && !busy) setPaying(null); }}>
          <DialogContent className="max-h-[94dvh] overflow-y-auto !bg-paper-raised sm:max-w-xl md:p-7">
            <DialogTitle className="display text-2xl">{paying.loan.direction === "out" ? `${paying.loan.counterparty_name} paid us back` : `Pay back ${paying.loan.counterparty_name}`}</DialogTitle>
            <DialogDescription>UGX {Math.max(0, (paying.loan.agreed_total_ugx ?? paying.loan.principal_ugx) - paidFor(paying.loan.id)).toLocaleString("en-GB")} left on this loan.</DialogDescription>
            <AccountPicker label={paying.loan.direction === "out" ? "Which account did it come into?" : "Which account did it leave?"} accounts={accounts} balances={balances} value={paying.account} onChange={(account) => setPaying({ ...paying, account })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-ink-soft">Amount (UGX)<input className="field num mt-1.5 min-h-12 w-full text-base font-bold" inputMode="numeric" value={paying.amount} onChange={(e) => setPaying({ ...paying, amount: e.target.value ? wholeNumber(e.target.value).toLocaleString("en-GB") : "" })} /></label>
              <label className="text-sm font-semibold text-ink-soft">Date<input type="date" max={today()} className="field mt-1.5 min-h-12 w-full text-base" value={paying.date} onChange={(e) => setPaying({ ...paying, date: e.target.value })} /></label>
              <label className="text-sm font-semibold text-ink-soft sm:col-span-2">Transaction ID (TID)<input className="field mt-1.5 min-h-12 w-full text-base" value={paying.tid} onChange={(e) => setPaying({ ...paying, tid: e.target.value })} /></label>
            </div>
            <div className="flex justify-end gap-2"><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={() => setPaying(null)}>Cancel</button><button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy} onClick={repay}>{busy ? "Saving…" : "Save repayment"}</button></div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
