import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, FileText, Link2, MoreHorizontal, Printer, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { LinkMany, LinkOne } from "@/components/finance/LinkPaid";
import PaySheet from "@/components/finance/PaySheet";
import { printVoucher } from "@/components/finance/voucher";
import { StatusChip } from "@/components/system";
import { useMyRoles } from "@/hooks/useMyRoles";
import { usePayables, type Paid } from "@/hooks/usePayables";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activity";
import { catLabel, dayLabel } from "@/lib/finance";
import { today } from "@/lib/entries";
import { lateBy, when, type Bill, type When } from "@/lib/payables";
import { cn } from "@/lib/utils";

const money = (v: number) => v.toLocaleString("en-GB"), ORDER: When[] = ["Overdue", "Next 7 days", "Later", "No date"];
const row = "focus-ring flex min-h-[52px] w-full items-center gap-3.5 rounded-md px-1 text-left text-base font-semibold text-ink disabled:opacity-50";

/** Everything approved and waiting to be paid, and everything that has gone out. */
export default function PaymentBoardPanel() {
  const { canSeeFinance, has, userId } = useMyRoles(), founder = has("admin", "founder"), { require: requirePin } = useFinanceLock();
  const { data: s, error, refetch } = usePayables(canSeeFinance);
  const [tab, setTab] = useState<"due" | "paid">("due"), [paying, setPaying] = useState<Bill | null>(null), [linking, setLinking] = useState<Bill | null>(null), [many, setMany] = useState(false), [more, setMore] = useState<Bill | null>(null), [undo, setUndo] = useState<Paid | null>(null);
  const [why, setWhy] = useState(""), [busy, setBusy] = useState(false), [month, setMonth] = useState(today().slice(0, 7)), [q, setQ] = useState(""), now = today();
  const groups = useMemo(() => ORDER.map((k) => [k, (s?.due ?? []).filter((b) => when(b.due, now) === k)] as const).filter(([, l]) => l.length), [s, now]);
  if (!canSeeFinance) return null;
  if (!s) return error ? <p className="surface p-5 text-[15px]">The payments did not load. {(error as Error).message} <button type="button" className="focus-ring font-bold text-signal" onClick={() => void refetch()}>Try again</button></p> : <div className="surface h-48 animate-pulse" aria-busy="true" />;
  const total = (l: Bill[]) => l.reduce((a, b) => a + b.left, 0), late = s.due.filter((b) => when(b.due, now) === "Overdue"), have = s.accounts.filter((a) => a.active).reduce((a, x) => a + (s.balances[x.id] ?? 0), 0), pairs = s.due.filter((b) => s.looks.has(b.id)).map((b) => ({ bill: b, line: s.looks.get(b.id)! })), done = () => refetch();
  const words = q.trim().toLowerCase(), paid = s.paid.filter((p) => (words ? [p.counterparty_name, p.note, p.tid, p.reference, p.doc_number, p.amount_ugx, p.bill?.number].join(" ").toLowerCase().includes(words) : p.entry_date.startsWith(month)));
  const openFile = async (path: string) => { const w = window.open("", "_blank"), { data } = await supabase.storage.from("finance-files").createSignedUrl(path, 300); if (data?.signedUrl && w) w.location.href = data.signedUrl; else { w?.close(); toast.error("Could not open that file."); } };
  const cancel = async () => {
    if (!more || !why.trim() || !(await requirePin())) return; setBusy(true);
    try {
      const { data, error: e } = await supabase.from("invoices").update({ status: "void", note: `${more.what}. Cancelled: ${why.trim()}` }).eq("id", more.id).eq("status", "approved").select("id"); if (e || !data?.length) throw new Error(e?.message ?? "Only a bill with nothing paid on it can be cancelled.");
      if (more.runLine) await supabase.from("payment_run_lines").update({ status: "held" }).eq("id", more.runLine);
      await logActivity({ action: "bill_cancelled", summary: `Cancelled the bill for ${more.payee}, UGX ${money(more.left)}: ${why.trim()}`, entityType: "invoice", entityId: more.id }); toast.success("Cancelled. It will not be paid."); setMore(null); setWhy(""); await refetch();
    } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); }
  };
  const reverse = async () => {
    if (!undo?.transaction_id || !why.trim() || !(await requirePin())) return; setBusy(true);
    try {
      const { error: e } = await supabase.rpc("reverse_transaction", { _txn_id: undo.transaction_id, _reason: why.trim() }); if (e) throw new Error(e.message);
      /* The money is back, so the bill is owed again. */
      if (undo.invoice_id) { await supabase.from("invoices").update({ status: "approved", amount_paid_ugx: 0 }).eq("id", undo.invoice_id).eq("status", "paid"); const b = await supabase.from("invoices").select("status").eq("id", undo.invoice_id).maybeSingle(); if (b.data?.status === "paid") toast.warning("Reversed. Its bill still says paid, so open it under Invoices."); }
      toast.success("Reversed. The bill is back under To pay."); setUndo(null); setWhy(""); await refetch();
    } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); }
  };
  const voucher = (p: Paid) => void printVoucher({ number: p.doc_number ?? "", date: dayLabel(p.entry_date), payee: p.counterparty_name || "Not recorded", amount: p.amount_ugx, charge: p.charge, purpose: p.bill?.note || p.note || catLabel(p.category), account: s.accounts.find((a) => a.id === p.wallet_id)?.name ?? "", proof: p.tid || p.reference || "", bill: p.bill?.number, askedBy: p.bill?.askedBy, approvedBy: p.bill?.approvedBy, paidBy: p.paidBy });
  return (
    <section>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["To pay", total(s.due), `${s.due.length} ${s.due.length === 1 ? "bill" : "bills"}`, false], ["Overdue", total(late), late.length ? `${late.length} past the date` : "Nothing late", !!late.length], ["Money we have", have, "All accounts, from the book", have < total(s.due)], ["Two people from", s.limit, "UGX and above", false]] as const).map(([l, v, h, red]) => <div key={l} className="surface p-4"><p className="text-sm text-ink-soft">{l}</p><p className={cn("num mt-1 text-xl font-extrabold md:text-2xl", red && "text-signal")}>{money(v)}</p><p className="text-sm text-ink-soft">{h}</p></div>)}
      </div>
      {pairs.length > 0 && <div className="surface mb-4 flex flex-wrap items-center gap-3 !border-signal/50 p-4"><p className="min-w-0 flex-1 basis-64 text-[15px]"><b>{pairs.length} of these {pairs.length === 1 ? "looks" : "look"} paid already.</b> The money is in the cashbook, but the bill was never closed.</p><button type="button" className="ctl ctl-solid focus-ring min-h-11 px-5 text-sm font-bold" onClick={() => setMany(true)}>Check {pairs.length === 1 ? "it" : "them"}</button></div>}
      {s.waiting.length > 0 && <p className="mb-4 text-[15px]"><b>{s.waiting.length} {s.waiting.length === 1 ? "bill is" : "bills are"} waiting for approval</b>, UGX {money(total(s.waiting))}. <Link to="/app/finance/invoices?tab=in" className="focus-ring font-bold text-signal">Open bills</Link></p>}
      <div className="mb-3 flex gap-2" role="tablist" aria-label="Payments">{([["due", `To pay ${s.due.length}`], ["paid", "Paid"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("tab-btn focus-ring", tab === k && "hero-ink")}>{l}</button>)}</div>

      {tab === "due" ? (groups.length ? groups.map(([k, l]) => <section key={k} className="surface mb-3.5 overflow-hidden !p-0"><header className="flex items-baseline justify-between gap-3 px-4 py-3.5 md:px-5"><h2 className={cn("text-lg font-extrabold tracking-tight", k === "Overdue" && "text-signal")}>{k}</h2><span className="num text-[15px] font-bold">{money(total(l))}</span></header><ul className="divide-y divide-rule border-t border-rule">{l.map((b) => (
        <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5 md:px-5">
          <div className="min-w-0 flex-1 basis-full sm:basis-64"><p className="text-[15px] font-bold leading-snug">{b.payee}</p><p className="text-sm text-ink-soft">{[b.what, b.number, b.askedBy && b.askedBy !== b.payee && `asked by ${b.askedBy}`].filter(Boolean).join(", ")}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2"><StatusChip value={b.from} tone="neutral" />{b.due && <span className={cn("text-sm font-semibold", k === "Overdue" ? "text-signal" : "text-ink-soft")}>{k === "Overdue" ? `${lateBy(b.due, now)} ${lateBy(b.due, now) === 1 ? "day" : "days"} late` : `Due ${dayLabel(b.due)}`}</span>}{b.left < b.total && <span className="text-sm text-ink-soft">{money(b.total - b.left)} of {money(b.total)} paid</span>}{s.looks.has(b.id) && <span className="text-sm font-semibold text-signal">Looks paid</span>}</p></div>
          <span className="num text-lg font-extrabold">{money(b.left)}</span>
          <div className="flex gap-2 max-sm:ml-auto"><button type="button" className="ctl ctl-solid focus-ring min-h-11 px-5 text-sm font-bold" aria-label={`Pay ${b.payee} ${money(b.left)}`} onClick={() => setPaying(b)}>Pay</button><button type="button" aria-label={`More for ${b.payee} ${money(b.left)}`} className="focus-ring grid h-11 w-11 place-items-center rounded-lg bg-paper-sunken" onClick={() => { setWhy(""); setMore(b); }}><MoreHorizontal className="h-5 w-5" aria-hidden /></button></div>
        </li>))}</ul></section>) : <p className="surface p-6 text-[15px] text-ink-soft">Nothing is waiting to be paid. Approved requests, monthly bills and supplier bills land here.</p>)
      : <section className="surface overflow-hidden !p-0"><header className="flex flex-wrap items-center gap-2 p-4 md:p-5"><label className="shrink-0"><span className="sr-only">Month</span><input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="field min-h-11 !w-44 text-sm" /></label><input type="search" aria-label="Find a payment" placeholder="Find in every month" className="field min-h-11 !w-auto min-w-0 flex-1 basis-48 text-sm" value={q} onChange={(e) => setQ(e.target.value)} /><span className="num text-[15px] font-bold max-sm:basis-full">{money(paid.filter((p) => !p.reversedAt).reduce((a, p) => a + p.amount_ugx + p.charge, 0))} out</span></header>
        <ul className="divide-y divide-rule border-t border-rule">{paid.slice(0, 300).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 md:px-5">
            <div className="min-w-0 flex-1 basis-full sm:basis-64"><p className={cn("text-[15px] font-bold leading-snug", p.reversedAt && "line-through opacity-60")}>{p.counterparty_name || "Not recorded"}</p><p className="text-sm text-ink-soft">{[dayLabel(p.entry_date), s.accounts.find((a) => a.id === p.wallet_id)?.name, p.tid || p.reference, p.bill?.number && `bill ${p.bill.number}`].filter(Boolean).join(", ")}</p>{(p.reversedAt || !p.receipt) && <p className="mt-1.5"><StatusChip value={p.reversedAt ? "Reversed" : "No receipt"} tone={p.reversedAt ? "stop" : "amber"} /></p>}</div>
            <span className="num text-right font-extrabold">{money(p.amount_ugx)}{p.charge > 0 && <span className="block text-sm font-medium text-ink-soft">charge {money(p.charge)}</span>}</span>
            <div className="flex flex-wrap gap-2 max-sm:ml-auto"><button type="button" className="tab-btn focus-ring" onClick={() => voucher(p)}><Printer className="h-4 w-4" aria-hidden /> Voucher</button><Link to={`/app/finance/cashbook?month=${p.entry_date.slice(0, 7)}&find=${encodeURIComponent(p.doc_number ?? "")}`} className="tab-btn focus-ring">Open</Link>{founder && p.transaction_id && !p.reversedAt && <button type="button" className="tab-btn focus-ring" onClick={() => { setWhy(""); setUndo(p); }}><Undo2 className="h-4 w-4" aria-hidden /> Reverse</button>}</div>
          </li>))}{!paid.length && <li className="px-5 py-6 text-[15px] text-ink-soft">{words ? "Nothing matches." : "Nothing went out this month."}</li>}</ul></section>}

      {paying && <PaySheet bill={paying} accounts={s.accounts} balances={s.balances} seconds={s.seconds.filter((x) => x.user_id !== userId)} limit={s.limit} twin={s.looks.get(paying.id)} mine={!!paying.approver && paying.approver === userId} onTwin={() => { setLinking(paying); setPaying(null); }} onClose={() => setPaying(null)} onPaid={done} />}
      {linking && <LinkOne bill={linking} lines={s.free} accounts={s.accounts} best={s.looks.get(linking.id)} onClose={() => setLinking(null)} onDone={done} />}
      {many && <LinkMany pairs={pairs} accounts={s.accounts} onClose={() => setMany(false)} onDone={done} />}
      <Panel title={more?.payee ?? ""} sub={more ? `UGX ${money(more.left)}, ${more.what}` : undefined} open={!!more} onClose={() => setMore(null)}>{more && <div className="grid gap-4">
        <div className="divide-y divide-rule">{more.source === "invoice" && <button type="button" className={row} onClick={() => { setLinking(more); setMore(null); }}><Link2 className="h-5 w-5" aria-hidden />It is already paid</button>}{more.file && <button type="button" className={row} onClick={() => void openFile(more.file as string)}><FileText className="h-5 w-5" aria-hidden />See the quote or bill</button>}</div>
        <p className="text-sm text-ink-soft">{[more.askedBy && `Asked for by ${more.askedBy}`, more.approvedBy ? `Approved by ${more.approvedBy}` : "No approver is recorded"].filter(Boolean).join(". ")}.</p>
        {more.source === "invoice" && more.left === more.total && <div className="border-t border-rule pt-4"><label className="block text-sm font-semibold text-ink-soft">Not paying it? Say why.<input className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" value={why} onChange={(e) => setWhy(e.target.value)} /></label><button type="button" disabled={busy || !why.trim()} onClick={() => void cancel()} className="focus-ring mt-2 inline-flex min-h-12 items-center gap-2 rounded-lg px-1 text-[15px] font-bold text-signal disabled:opacity-50"><Ban className="h-5 w-5" aria-hidden />Cancel this bill</button></div>}
      </div>}</Panel>
      <Panel title="Reverse this payment" sub={undo ? `${undo.counterparty_name}, UGX ${money(undo.amount_ugx)}` : undefined} open={!!undo} onClose={() => setUndo(null)}><div className="grid gap-4"><p className="text-[15px]">The money goes back on the same account, and the bill returns to To pay.{undo?.charge ? ` The charge of ${money(undo.charge)} stays, because the bank keeps it.` : ""}</p><label className="block text-sm font-semibold text-ink-soft">Why?<input className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" value={why} onChange={(e) => setWhy(e.target.value)} /></label><button type="button" disabled={busy || !why.trim()} onClick={() => void reverse()} className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold">{busy ? "Saving" : "Reverse it"}</button></div></Panel>
    </section>
  );
}
