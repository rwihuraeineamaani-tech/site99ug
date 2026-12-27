import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import ScanField from "@/components/system/ScanField";
import AccountPicker from "@/components/finance/AccountPicker";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { useMyRoles } from "@/hooks/useMyRoles";
import type { Account } from "@/lib/accounts";
import { blankLine, entryProblem, entryRows, lastTime, lookAlikes, today, wholeNumber, type EntryDraft, type EntryLine, type PastEntry } from "@/lib/entries";
import { CAPEX_CATEGORIES, COUNTERPARTY_KINDS, INCOME_CATEGORIES, NON_COST_CATEGORIES, OPEX_CATEGORIES, catLabel, dayLabel, taxRule } from "@/lib/finance";

export type EntryStart = Partial<Omit<EntryDraft, "lines">> & { mode?: "in" | "out" | "move"; amount?: number; note?: string };
export type Pick = { id: string; label: string };
type Contract = { id: string; resident_id: string; label: string };
type Inv = { id: string; number: string | null; resident_id: string | null; resident_contract_id: string | null; total_ugx: number; amount_paid_ugx: number; status: string };
type Props = { start: EntryStart; accounts: Account[]; balances: Record<string, number>; past: PastEntry[]; residents: Pick[]; projects: Pick[]; contracts: Contract[]; invoices: Inv[]; onClose: () => void; onSaved: () => void };

const field = "field mt-1.5 min-h-12 w-full text-base";
const cap = "block text-sm font-semibold text-ink-soft";
const money = (v: number) => Math.round(v).toLocaleString("en-GB");

function Category({ direction, value, onChange }: { direction: "in" | "out"; value: string; onChange: (v: string) => void }) {
  const opts = (l: string[]) => l.filter((c) => c !== "transfer").map((c) => <option key={c} value={c}>{catLabel(c)}</option>);
  return (
    <select className={field} value={value} onChange={(e) => onChange(e.target.value)}>
      {direction === "in" ? opts(INCOME_CATEGORIES) : <><optgroup label="Running costs">{opts(OPEX_CATEGORIES)}</optgroup><optgroup label="Things we keep (capital)">{opts(CAPEX_CATEGORIES)}</optgroup><optgroup label="Not a cost">{opts(NON_COST_CATEGORIES)}</optgroup></>}
    </select>
  );
}

/** Log money in, money out, or a move between our own accounts. The account comes first and must be chosen. */
export default function EntryForm({ start, accounts, balances, past, residents, projects, contracts, invoices, onClose, onSaved }: Props) {
  const { require: requirePin } = useFinanceLock();
  const { userId } = useMyRoles();
  const [mode, setMode] = useState<"in" | "out" | "move">(start.mode ?? start.direction ?? "out");
  const direction = mode === "in" ? "in" : "out";
  const [d, setD] = useState<EntryDraft>(() => ({ direction, accountId: start.accountId ?? "", date: start.date ?? today(), who: start.who ?? "", whoKind: start.whoKind ?? (mode === "in" ? "client" : "supplier"), reference: start.reference ?? "", tid: start.tid ?? "", charge: 0, attachment: null, lines: [{ ...blankLine(direction), amount: start.amount ?? 0, note: start.note ?? "" }] }));
  const [to, setTo] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState("");
  const [more, setMore] = useState(false);
  const set = (p: Partial<EntryDraft>) => { setProblem(""); setD((x) => ({ ...x, ...p })); setChecked(false); };
  const line = (i: number, p: Partial<EntryLine>) => set({ lines: d.lines.map((l, n) => (n === i ? { ...l, ...p } : l)) });
  const swap = (m: "in" | "out" | "move") => { setMode(m); if (m !== "move") set({ direction: m, whoKind: m === "in" ? "client" : "supplier", lines: d.lines.map((l) => ({ ...l, category: blankLine(m).category, invoiceId: "", contractId: "" })) }); };

  const account = accounts.find((a) => a.id === d.accountId), target = accounts.find((a) => a.id === to);
  const total = d.lines.reduce((t, l) => t + l.amount, 0);
  const after = account ? (balances[account.id] ?? 0) + (mode === "in" ? total : -total) - d.charge : 0;
  const twins = useMemo(() => (mode === "move" ? [] : lookAlikes(d, past)), [d, past, mode]);
  const names = useMemo(() => [...new Set(past.filter((p) => p.direction === d.direction && !p.charge_for_id).map((p) => p.counterparty_name.trim()).filter(Boolean))].sort(), [past, d.direction]);
  const momo = account?.kind === "mobile_money" || (mode === "move" && target?.kind === "mobile_money");
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
  useEffect(() => { if (momo) setMore(true); }, [momo]);

  const remember = () => {
    const p = lastTime(d.who, d.direction, past);
    if (!p || d.lines.length > 1) return;
    set({ whoKind: p.counterparty_kind || d.whoKind, lines: [{ ...d.lines[0], category: d.lines[0].category === blankLine(d.direction).category ? p.category : d.lines[0].category, residentId: d.lines[0].residentId || (p.resident_id ?? "") }] });
  };

  const save = async () => {
    setProblem("");
    if (mode === "move") {
      if (!account || !target) return setProblem("Choose the account the money left and the one it went to.");
      if (!(total > 0)) return setProblem("Enter the amount.");
      if (momo && !d.tid.trim()) return setProblem("Mobile money needs the transaction ID (TID) from the SMS.");
    } else {
      const wrong = entryProblem(d, accounts);
      if (wrong) return setProblem(wrong);
      if (twins.length && !checked) return setProblem("This may already be in the book. Check the lines shown, then tick the box.");
    }
    if (!(await requirePin())) return;
    setBusy(true);
    try {
      if (mode === "move") {
        const { error } = await supabase.rpc("transfer_between_accounts", { _from: d.accountId, _to: to, _amount: total, _entry_date: d.date, _note: d.lines[0].note || null, _tid: d.tid || null, _charge: d.charge } as never);
        if (error) throw new Error(error.message);
        toast.success(`Moved to ${nameOf(to)}. It shows on both accounts.`);
      } else {
        if (!userId || !account) throw new Error("Sign in again, then save.");
        let attachment: string | null = null;
        if (file) {
          attachment = `${new Date().getFullYear()}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "-")}`;
          const up = await supabase.storage.from("cashbook-receipts").upload(attachment, file);
          if (up.error) throw new Error(up.error.message);
        }
        const { data, error } = await supabase.from("cashbook_entries").insert(entryRows({ ...d, attachment }, account, userId)).select("id");
        if (error || !data?.length) {
          if (attachment) await supabase.storage.from("cashbook-receipts").remove([attachment]);
          throw new Error(error?.message ?? "The entry was not saved.");
        }
        toast.success(`Saved to ${account.name}.`);
      }
      onSaved();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rule = d.lines.length === 1 ? taxRule(d.lines[0].category) : null;
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[94dvh] gap-0 overflow-y-auto !bg-paper-raised !p-0 sm:max-w-2xl" onInteractOutside={(e) => e.preventDefault()}>
        <div className="p-5 md:p-7">
          <DialogTitle className="display text-2xl">Log an entry</DialogTitle>
          <DialogDescription className="mt-1 text-sm">Start with the account the money touched.</DialogDescription>
          <div className="mt-4 grid grid-cols-3 gap-2" role="tablist" aria-label="Kind of entry">
            {([["out", "Money out"], ["in", "Money in"], ["move", "Move money"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => swap(k)} className={`tab-btn focus-ring justify-center ${mode === k ? "hero-ink" : ""}`}>{l}</button>)}
          </div>

          <div className="mt-5 space-y-5">
            <AccountPicker label={mode === "in" ? "Which account did it come into?" : "Which account did it leave?"} accounts={accounts} balances={balances} value={d.accountId} onChange={(id) => { set({ accountId: id }); if (id === to) setTo(""); }} />
            {mode === "move" && <AccountPicker label="Where did it go?" accounts={accounts} balances={balances} value={to} onChange={setTo} not={d.accountId} />}

            <div className="grid gap-4 sm:grid-cols-2">
              {(mode === "move" || d.lines.length === 1) && <label className={cap}>Amount (UGX)<input className={`${field} num text-lg font-bold`} inputMode="numeric" value={d.lines[0].amount ? money(d.lines[0].amount) : ""} onChange={(e) => line(0, { amount: wholeNumber(e.target.value) })} /></label>}
              <label className={cap}>Date<input type="date" className={field} max={today()} value={d.date} onChange={(e) => set({ date: e.target.value })} /></label>
              {mode !== "move" && (
                <>
                  <label className={cap}>{mode === "in" ? "Received from" : "Paid to"}<input className={field} list="known-names" autoComplete="off" value={d.who} onChange={(e) => set({ who: e.target.value })} onBlur={remember} /><datalist id="known-names">{names.map((n) => <option key={n} value={n} />)}</datalist></label>
                  <label className={cap}>They are a<select className={field} value={d.whoKind} onChange={(e) => set({ whoKind: e.target.value })}>{[...new Set([...COUNTERPARTY_KINDS, d.whoKind])].map((k) => <option key={k} value={k}>{catLabel(k)}</option>)}</select></label>
                </>
              )}
            </div>

            {mode !== "move" && d.lines.map((l, i) => {
              const deals = contracts.filter((c) => c.resident_id === l.residentId), bills = invoices.filter((v) => v.resident_id === l.residentId && v.status !== "void" && (!l.contractId || v.resident_contract_id === l.contractId));
              return (
                <div key={i} className={d.lines.length > 1 ? "rounded-xl border border-rule p-4" : ""}>
                  {d.lines.length > 1 && <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Line {i + 1}</h3><button type="button" className="focus-ring min-h-11 text-sm font-bold text-signal" onClick={() => set({ lines: d.lines.filter((_, n) => n !== i) })}>Remove</button></div>}
                  <div className="grid gap-4 sm:grid-cols-2">
                    {d.lines.length > 1 && <label className={cap}>Amount (UGX)<input className={`${field} num font-bold`} inputMode="numeric" value={l.amount ? money(l.amount) : ""} onChange={(e) => line(i, { amount: wholeNumber(e.target.value) })} /></label>}
                    <label className={cap}>What is it for?<Category direction={d.direction} value={l.category} onChange={(category) => line(i, { category })} /></label>
                    <label className={cap}>Client or project (optional)
                      <select className={field} value={l.residentId ? `r:${l.residentId}` : l.projectId ? `p:${l.projectId}` : ""} onChange={(e) => { const [k, id = ""] = e.target.value.split(":"); line(i, { residentId: k === "r" ? id : "", projectId: k === "p" ? id : "", contractId: "", invoiceId: "" }); }}>
                        <option value="">None</option><optgroup label="Clients">{residents.map((r) => <option key={r.id} value={`r:${r.id}`}>{r.label}</option>)}</optgroup><optgroup label="Projects">{projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.label}</option>)}</optgroup>
                      </select>
                    </label>
                    {!!deals.length && <label className={cap}>Contract (optional)<select className={field} value={l.contractId} onChange={(e) => line(i, { contractId: e.target.value, invoiceId: "" })}><option value="">No contract</option>{deals.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
                    {d.direction === "in" && !!bills.length && <label className={cap}>Invoice it pays (optional)<select className={field} value={l.invoiceId} onChange={(e) => { const v = invoices.find((x) => x.id === e.target.value); line(i, { invoiceId: e.target.value, contractId: v?.resident_contract_id ?? l.contractId }); }}><option value="">No invoice</option>{bills.map((v) => <option key={v.id} value={v.id}>{v.number ?? "Draft"}, {money(v.total_ugx - v.amount_paid_ugx)} left</option>)}</select></label>}
                    <label className={`${cap} sm:col-span-2`}>Note<input className={field} value={l.note} onChange={(e) => line(i, { note: e.target.value })} /></label>
                  </div>
                </div>
              );
            })}
            {mode === "move" && <label className={cap}>Note<input className={field} value={d.lines[0].note} onChange={(e) => line(0, { note: e.target.value })} /></label>}
            {mode !== "move" && <button type="button" className="tab-btn focus-ring" onClick={() => set({ lines: [...d.lines, blankLine(d.direction)] })}>Split it into another line</button>}

            {momo && <label className={cap}>Transaction ID (TID) from the SMS<input className={field} value={d.tid} onChange={(e) => set({ tid: e.target.value })} /></label>}
            {mode !== "move" && <ScanField label="Receipt" labelClass="text-sm font-semibold text-ink-soft" kind="receipt" name={`receipt ${d.who}`} file={file} onChange={setFile} />}

            <div>
              <button type="button" className="focus-ring min-h-11 text-sm font-bold text-signal" aria-expanded={more} onClick={() => setMore((v) => !v)}>{more ? "Hide" : "Show"} charges and reference</button>
              {more && (
                <div className="mt-2 grid gap-4 sm:grid-cols-2">
                  <label className={cap}>Bank or mobile money charge (UGX)<input className={`${field} num`} inputMode="numeric" value={d.charge ? money(d.charge) : ""} onChange={(e) => set({ charge: wholeNumber(e.target.value) })} /></label>
                  {mode !== "move" && <label className={cap}>Reference, invoice or EFRIS number<input className={field} value={d.reference} onChange={(e) => set({ reference: e.target.value })} /></label>}
                  {!momo && <label className={cap}>Bank reference<input className={field} value={d.tid} onChange={(e) => set({ tid: e.target.value })} /></label>}
                </div>
              )}
            </div>
            {rule && mode !== "move" && <details className="rounded-lg bg-paper-sunken px-4 py-3 text-sm text-ink-soft"><summary className="focus-ring cursor-pointer font-semibold text-ink">How tax treats this</summary><p className="mt-2">{rule.treatment}</p><p className="mt-1">VAT: {rule.vat}</p><p className="mt-1">Withholding: {rule.wht}</p></details>}

            {!!twins.length && (
              <div role="alert" className="rounded-xl border border-signal/50 bg-signal/5 p-4">
                <h3 className="font-bold">This may already be in the book</h3>
                <ul className="mt-1 text-sm">{twins.slice(0, 3).map((t) => <li key={t.id}>{dayLabel(t.entry_date)}: {t.counterparty_name || "Not recorded"}, {money(t.amount_ugx)}, {nameOf(t.wallet_id)}{t.tid ? `, TID ${t.tid}` : ""}</li>)}</ul>
                <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-[hsl(var(--signal))]" checked={checked} onChange={(e) => setChecked(e.target.checked)} /> I checked. This is a different payment.</label>
              </div>
            )}
          </div>
        </div>
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-rule bg-paper-raised px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 md:px-7">
          <p className="min-w-0 flex-1 basis-full text-sm text-ink-soft sm:basis-0">{account ? <>{account.name} after this: <strong className={`num ${after < 0 ? "text-signal" : "text-ink"}`}>UGX {money(after)}</strong>{after < 0 && " That is below zero. Check the account."}</> : "Choose an account to save."}{d.lines.length > 1 && <span className="num block font-semibold text-ink">Total {money(total)}</span>}</p>
          {problem && <p role="alert" className="order-first basis-full rounded-lg bg-signal/10 px-4 py-3 text-sm font-semibold text-signal">{problem}</p>}
          <button type="button" className="tab-btn focus-ring" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" onClick={save} disabled={busy}>{busy ? "Saving…" : mode === "move" ? "Move it" : "Save entry"}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
