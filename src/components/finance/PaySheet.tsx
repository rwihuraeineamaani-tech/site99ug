import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import AccountPicker from "@/components/finance/AccountPicker";
import ScanField from "@/components/system/ScanField";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Account } from "@/lib/accounts";
import { today, wholeNumber } from "@/lib/entries";
import { proofLabel, proofText, taxNotes, type Bill, type OutLine } from "@/lib/payables";
import { dayLabel } from "@/lib/finance";

const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", lab = "block text-sm font-semibold text-ink-soft";
const money = (v: number) => v.toLocaleString("en-GB");

/** Pays one approved bill: the account, the proof, any charge, then the PIN. */
export default function PaySheet({ bill, accounts, balances, seconds, limit, twin, mine, onTwin, onClose, onPaid }: { bill: Bill; accounts: Account[]; balances: Record<string, number>; seconds: { user_id: string; name: string }[]; limit: number; twin?: OutLine; mine: boolean; onTwin: () => void; onClose: () => void; onPaid: () => Promise<unknown> | void }) {
  const [v, setV] = useState({ account: "", date: today(), proof: "", charge: "", receipt: "", note: "", pin: "", second: "", secondPin: "" }), [file, setFile] = useState<File | null>(null), [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value })), pinned = (k: "pin" | "secondPin") => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value.replace(/\D/g, "").slice(0, 6) }));
  const a = accounts.find((x) => x.id === v.account), charge = wholeNumber(v.charge), two = bill.left >= limit, short = a ? bill.left + charge - (balances[a.id] ?? 0) : 0, momo = a?.kind === "mobile_money", notes = taxNotes(bill);
  const pay = async () => {
    if (!a) return toast.error("Choose the account the money left.");
    if (!v.proof.trim()) return toast.error(a.kind === "cash" ? "Say who received the cash." : `Enter the ${momo ? "transaction ID from the SMS" : "bank reference"}.`);
    if (!v.date || v.date > today()) return toast.error("The date cannot be in the future.");
    if (!/^\d{6}$/.test(v.pin)) return toast.error("Enter your six-digit payment PIN.");
    if (two && (!v.second || !/^\d{6}$/.test(v.secondPin))) return toast.error("A payment this size needs a second person's PIN.");
    setBusy(true);
    try {
      let path: string | undefined;
      if (file) { path = `invoices/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "-")}`; const up = await supabase.storage.from("finance-files").upload(path, file); if (up.error) throw new Error(up.error.message); }
      /* The method is the account's own name, so a reversal later goes back to the same account. */
      const { data: ref, error } = await supabase.rpc("record_payment", { _source_kind: bill.source, _source_id: bill.id, _method: a.name, _method_reference: proofText(a.kind, v.proof), _invoice_no: v.receipt.trim() || undefined, _invoice_path: path, _note: [bill.what, v.note.trim()].filter(Boolean).join(". "), _paid_on: v.date, _wallet_id: a.id, _pin: v.pin, _second_user: two ? v.second : undefined, _second_pin: two ? v.secondPin : undefined });
      if (error) throw new Error(/ambiguous/.test(error.message) ? "Nothing was saved. Payments need a database fix that is not switched on yet. For now, log it in the cashbook, then choose \"It is already paid\" on the bill." : error.message);
      if (!String(ref).startsWith("TXN-")) throw new Error(ref === "WRONG_SECOND_PIN" ? "The second person's PIN is wrong." : "That PIN is wrong. Three wrong tries lock it for fifteen minutes.");
      if (a.kind !== "cash" || charge) {
        const t = await supabase.from("transactions").select("id").eq("txn_ref", ref as string).maybeSingle();
        const line = t.data ? await supabase.from("cashbook_entries").select("id").eq("transaction_id", t.data.id).maybeSingle() : null;
        const more = line?.data ? await supabase.rpc("set_entry_payment_details", { _id: line.data.id, _tid: a.kind === "cash" ? "" : v.proof.trim(), _charge: charge }) : null;
        if (!more || more.error) toast.warning("Paid and in the cashbook, but the charge or transaction ID was not added. Add it on the cashbook line.");
      }
      toast.success(`${bill.payee} is paid. It is in the cashbook.`);
      onClose(); await onPaid();
    } catch (e) { toast.error((e as Error).message); setV((x) => ({ ...x, pin: "", secondPin: "" })); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="grid max-h-[94dvh] gap-5 overflow-y-auto !bg-paper-raised sm:max-w-2xl md:p-7">
        <div><DialogTitle className="text-2xl font-extrabold">Pay {bill.payee}</DialogTitle><DialogDescription className="mt-1 text-[15px]">{bill.what}{bill.number ? `, ${bill.number}` : ""}</DialogDescription><p className="num mt-2 text-3xl font-extrabold">UGX {money(bill.left)}</p>{bill.approvedBy && <p className="mt-1 text-sm text-ink-soft">Approved by {mine ? "you. It is safer when someone else pays what you approved." : bill.approvedBy}</p>}</div>
        {twin && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-signal/50 bg-signal/5 p-4"><p className="min-w-0 flex-1 basis-60 text-[15px]"><b>This may be paid already.</b> {twin.who}, UGX {money(twin.amount)} on {dayLabel(twin.date)}.</p><button type="button" className="tab-btn focus-ring" onClick={onTwin}>Check it</button></div>}
        <AccountPicker label="Which account did the money leave?" accounts={accounts} balances={balances} value={v.account} onChange={(account) => setV((x) => ({ ...x, account }))} />
        {short > 0 && <p className="-mt-2 text-sm font-semibold text-signal">The book shows UGX {money(short)} too little in {a?.name}. Check its opening balance.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={lab}>{proofLabel(a?.kind)}<input className={f} value={v.proof} onChange={set("proof")} /></label>
          <label className={lab}>Date paid<input type="date" max={today()} className={f} value={v.date} onChange={set("date")} /></label>
          <label className={lab}>Charge (UGX)<input inputMode="numeric" className={f} value={v.charge} placeholder="0" onChange={(e) => setV((x) => ({ ...x, charge: e.target.value ? money(wholeNumber(e.target.value)) : "" }))} /></label>
          <label className={lab}>Their receipt or invoice number<input className={f} value={v.receipt} onChange={set("receipt")} /></label>
          <ScanField label="Receipt" labelClass="text-sm font-semibold text-ink-soft" kind="receipt" name={`receipt ${bill.payee}`} file={file} onChange={setFile} />
          <label className={lab}>Note<input className={f} value={v.note} onChange={set("note")} /></label>
        </div>
        <div className="grid gap-1 text-sm text-ink-soft"><p>Ask for an EFRIS receipt. URA can refuse a cost without one when the supplier has to use EFRIS.</p>{notes.map((n) => <p key={n}>{n} <Link to="/app/finance/filing" className="font-semibold text-signal">See Tax</Link></p>)}</div>
        <div className="grid gap-4 border-t border-rule pt-5 sm:grid-cols-2">
          <label className={lab}>Your payment PIN<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} className={f} value={v.pin} onChange={pinned("pin")} /></label>
          {two && <><p className="self-end pb-3 text-sm text-ink-soft">UGX {money(limit)} and above needs a second person.</p><label className={lab}>Second person<select className={f} value={v.second} onChange={set("second")}><option value="">Choose</option>{seconds.map((s) => <option key={s.user_id} value={s.user_id}>{s.name}</option>)}</select></label><label className={lab}>Their PIN<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} className={f} value={v.secondPin} onChange={pinned("secondPin")} /></label></>}
        </div>
        <div className="flex justify-end gap-2"><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy} onClick={() => void pay()}>{busy ? "Saving" : "Record the payment"}</button></div>
      </DialogContent>
    </Dialog>
  );
}
