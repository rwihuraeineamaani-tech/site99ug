import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Account } from "@/lib/accounts";
import { logActivity } from "@/lib/activity";
import { dayLabel } from "@/lib/finance";
import { likeness, settle, type Bill, type OutLine } from "@/lib/payables";
import { cn } from "@/lib/utils";

const money = (v: number) => v.toLocaleString("en-GB");
/** Ties cashbook lines to the bill they paid. No new money is recorded. If the bill does not save, the lines are let go again. */
async function link(bill: Bill, lines: OutLine[]) {
  const ids = lines.map((l) => l.id), next = settle(bill.total, bill.total - bill.left, lines.map((l) => l.amount));
  const tie = await supabase.from("cashbook_entries").update({ invoice_id: bill.id }).in("id", ids).is("invoice_id", null).select("id");
  const undo = () => supabase.from("cashbook_entries").update({ invoice_id: null }).in("id", (tie.data ?? []).map((x) => x.id)).eq("invoice_id", bill.id);
  if (tie.error || (tie.data?.length ?? 0) < ids.length) { if (tie.data?.length) await undo(); throw new Error(tie.error?.message ?? "One of those lines already belongs to another bill."); }
  const save = await supabase.from("invoices").update(next).eq("id", bill.id).in("status", ["approved", "part_paid"]).select("id");
  /* The database may have closed the bill itself as soon as the lines were tied to it. */
  const now = !save.error && !save.data?.length ? (await supabase.from("invoices").select("amount_paid_ugx").eq("id", bill.id).maybeSingle()).data : null;
  if (save.error || (!save.data?.length && (now?.amount_paid_ugx ?? 0) < next.amount_paid_ugx)) { await undo(); throw new Error(save.error?.message ?? "That bill has changed since. Open the page again."); }
  await logActivity({ action: "bill_linked", summary: `Matched ${bill.payee} ${bill.number ?? ""} to what was already paid`, entityType: "invoice", entityId: bill.id, detail: { lines: ids, ...next } });
}

/** Choose the cashbook line, or lines, that already paid one bill. */
export function LinkOne({ bill, lines, accounts, best, onClose, onDone }: { bill: Bill; lines: OutLine[]; accounts: Account[]; best?: OutLine; onClose: () => void; onDone: () => Promise<unknown> | void }) {
  const { require: requirePin } = useFinanceLock();
  const [on, setOn] = useState<string[]>(best ? [best.id] : []), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  const list = useMemo(() => { const n = q.trim().toLowerCase(); return lines.map((l) => ({ l, s: likeness(bill, l) })).filter(({ l }) => !n || [l.who, l.note, l.number, l.tid, l.amount].join(" ").toLowerCase().includes(n)).sort((a, b) => Number(b.l.id === best?.id) - Number(a.l.id === best?.id) || b.s - a.s || b.l.date.localeCompare(a.l.date)).slice(0, 40).map((x) => x.l); }, [lines, bill, q, best]);
  const picked = lines.filter((l) => on.includes(l.id)), sum = picked.reduce((a, l) => a + l.amount, 0);
  const save = async () => { if (!(await requirePin())) return; setBusy(true); try { await link(bill, picked); toast.success(sum >= bill.left ? "Marked as paid." : `UGX ${money(bill.left - sum)} is still to pay.`); onClose(); await onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-4 !bg-paper-raised sm:max-w-xl md:p-7">
        <div><DialogTitle className="text-2xl font-extrabold">Which line paid {bill.payee}?</DialogTitle><DialogDescription className="mt-1 text-[15px]">UGX {money(bill.left)}, {bill.what}. Pick from the cashbook. Nothing new is added to it.</DialogDescription></div>
        <input type="search" aria-label="Find a line" placeholder="Find by name, amount or ID" className="field min-h-12 w-full text-base" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">{list.map((l) => <li key={l.id}><label className={cn("flex min-h-14 cursor-pointer items-center gap-3 px-1 py-2.5", on.includes(l.id) && "bg-signal/5")}><input type="checkbox" checked={on.includes(l.id)} onChange={() => setOn((x) => (x.includes(l.id) ? x.filter((i) => i !== l.id) : [...x, l.id]))} className="h-5 w-5 shrink-0 accent-[hsl(var(--signal))]" /><span className="min-w-0 flex-1"><b className="block text-[15px]">{l.who || "Not recorded"}</b><span className="block text-sm text-ink-soft">{dayLabel(l.date)}, {l.number}, {accounts.find((a) => a.id === l.wallet)?.name}{l.note ? `. ${l.note.trim()}` : ""}</span></span><span className="num font-bold">{money(l.amount)}</span></label></li>)}{!list.length && <li className="py-4 text-[15px] text-ink-soft">No line fits. Pay the bill instead.</li>}</ul>
        <div className="flex flex-wrap items-center justify-end gap-2"><span className="mr-auto text-sm font-semibold">{on.length ? (sum >= bill.left ? "This settles it" : `UGX ${money(bill.left - sum)} would be left`) : "Pick a line"}</span><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy || !on.length} onClick={() => void save()}>{busy ? "Saving" : "Mark as paid"}</button></div>
      </DialogContent>
    </Dialog>
  );
}

/** Goes through every bill that looks paid already, in one place. */
export function LinkMany({ pairs, accounts, onClose, onDone }: { pairs: { bill: Bill; line: OutLine }[]; accounts: Account[]; onClose: () => void; onDone: () => Promise<unknown> | void }) {
  const { require: requirePin } = useFinanceLock();
  const [off, setOff] = useState<string[]>([]), [busy, setBusy] = useState(false), take = pairs.filter((p) => !off.includes(p.bill.id));
  const save = async () => {
    if (!(await requirePin())) return; setBusy(true); let n = 0;
    try { for (const p of take) { await link(p.bill, [p.line]); n++; } toast.success(`${n} ${n === 1 ? "bill" : "bills"} matched.`); onClose(); } catch (e) { toast.error(`${n ? `${n} matched, then it stopped. ` : ""}${(e as Error).message}`); } finally { setBusy(false); await onDone(); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-4 !bg-paper-raised sm:max-w-2xl md:p-7">
        <div><DialogTitle className="text-2xl font-extrabold">Were these already paid?</DialogTitle><DialogDescription className="mt-1 text-[15px]">Untick any pair that is wrong. Nothing new goes into the cashbook.</DialogDescription></div>
        <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">{pairs.map(({ bill: b, line: l }) => <li key={b.id}><label className={cn("flex cursor-pointer items-start gap-3 px-1 py-3", off.includes(b.id) && "opacity-55")}><input type="checkbox" checked={!off.includes(b.id)} onChange={() => setOff((x) => (x.includes(b.id) ? x.filter((i) => i !== b.id) : [...x, b.id]))} className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--signal))]" /><span className="grid min-w-0 flex-1 gap-x-4 gap-y-1.5 sm:grid-cols-2"><span><span className="text-sm text-ink-soft">Bill</span><b className="block text-[15px]">{b.payee}</b><span className="block text-sm text-ink-soft">{b.what}, {dayLabel(b.raised)}</span><b className="num text-[15px]">{money(b.left)}</b></span><span><span className="text-sm text-ink-soft">Cashbook</span><b className="block text-[15px]">{l.who}</b><span className="block text-sm text-ink-soft">{l.number}, {accounts.find((a) => a.id === l.wallet)?.name}, {dayLabel(l.date)}</span><b className={cn("num text-[15px]", l.amount < b.left && "text-signal")}>{money(l.amount)}{l.amount < b.left ? `, ${money(b.left - l.amount)} still to pay` : ""}</b></span></span></label></li>)}</ul>
        <div className="flex justify-end gap-2"><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>Not now</button><button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy || !take.length} onClick={() => void save()}>{busy ? "Saving" : `Mark ${take.length} as paid`}</button></div>
      </DialogContent>
    </Dialog>
  );
}
