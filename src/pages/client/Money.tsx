import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import MoneyScreen from "@/components/portal/MoneyScreen";
import { useAct, useClient } from "@/components/client/ctx";
import { Card, Dark, Page, Soft, Wait, btn } from "@/components/client/kit";
import { billTotals, realBills } from "@/lib/clientBills";
import { longDay, num, tell } from "@/lib/clientApp";
import { kampalaDay } from "@/lib/portalSchedule";
import { buildFinanceDoc, loadReceipts, receiptDoc } from "@/lib/financeDocs";
import { showFile } from "@/lib/files";
import { readable } from "@/lib/heic";

type Invoice = { id: string; number: string | null; issue_date: string; due_date: string | null; subtotal_ugx: number; vat_ugx: number; total_ugx: number; amount_paid_ugx: number; status: string; period_label: string | null; category: string | null };
type Fund = { id: string; amount_ugx: number; direction: string; received_on: string; note: string | null };
type Spend = { id: string; amount_ugx: number; category: string; note: string | null; spent_on: string };
type Deal = { id: string; title: string; status: string; services: unknown; monthly_retainer_ugx: number | null; ends_on: string | null };
const safe = (s: string) => s.replace(/[^\w.-]+/g, "_"), owed = (i: Invoice) => Math.max(0, Number(i.total_ugx ?? 0) - Number(i.amount_paid_ugx ?? 0));
const nameOf = (i: Invoice) => i.period_label || longDay(i.issue_date, { month: "long", year: "numeric" }), short = (d: string) => longDay(d, { day: "numeric", month: "long", year: "numeric" });

export default function ClientMoney() {
  const { c, base } = useClient();
  return (
    <Page title="Money" sub="What you pay and what you get" back={`${base}/more`} wide>
      <Card className="!p-[18px]"><h2 className="text-[20px] font-extrabold tracking-[-0.02em]">Your money is closed</h2><p className="mb-3.5 mt-1.5">Nothing shows until you open it, so nobody beside you sees a figure by accident.</p><MoneyScreen full label="Open money" title="Money" note={c.name}>{() => <MoneyInside />}</MoneyScreen></Card>
    </Page>
  );
}

/** Loaded only after the button is pressed. */
export function MoneyInside() {
  const { c, userId, preview } = useClient(), act = useAct(), id = c.id, pick = useRef<HTMLInputElement>(null);
  const [inv, setInv] = useState<Invoice[] | null>(null), [funds, setFunds] = useState<Fund[]>([]), [spend, setSpend] = useState<Spend[]>([]), [pot, setPot] = useState(0), [deal, setDeal] = useState<Deal | null>(null), [sent, setSent] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => {
    let off = false;
    void (async () => {
      const [i, f, s, p, k] = await Promise.all([
        supabase.from("invoices").select("id, number, issue_date, due_date, subtotal_ugx, vat_ugx, total_ugx, amount_paid_ugx, status, period_label, category").eq("resident_id", id).eq("direction", "out").order("issue_date", { ascending: false }).limit(100),
        supabase.from("client_funds").select("id, amount_ugx, direction, received_on, note").eq("resident_id", id).order("received_on", { ascending: false }).limit(60),
        supabase.from("shoot_spend").select("id, amount_ugx, category, note, spent_on").eq("resident_id", id).eq("payer", "client").order("spent_on", { ascending: false }).limit(60),
        supabase.rpc("client_pot_balance", { _resident_id: id }),
        supabase.from("resident_contracts").select("id, title, status, services, monthly_retainer_ugx, ends_on").eq("resident_id", id).in("status", ["active", "renewal_due", "signed"]).order("ends_on", { ascending: false }).limit(1),
      ]);
      if (off) return;
      setFunds((f.data as unknown as Fund[]) ?? []); setSpend((s.data as unknown as Spend[]) ?? []); setPot(Number(p.data ?? 0)); setDeal(((k.data as unknown as Deal[]) ?? [])[0] ?? null); setInv(realBills((i.data as unknown as Invoice[]) ?? []));
    })();
    return () => { off = true; };
  }, [id]);
  if (!inv) return <Wait />;
  const due = inv.filter((i) => owed(i) > 0).sort((a, b) => (a.due_date ?? a.issue_date).localeCompare(b.due_date ?? b.issue_date)), total = billTotals(inv).owed, today = kampalaDay(new Date()), first = due[0], late = !!first?.due_date && first.due_date < today, paid = inv.filter((i) => owed(i) === 0), services = Array.isArray(deal?.services) ? (deal?.services as unknown[]).map(String).filter(Boolean) : [];
  const bill = (i: Invoice) => showFile({ title: `Invoice ${i.number ?? ""}`, filename: `Invoice_${i.number ?? "S99"}_${safe(c.name)}.pdf`, load: async () => (await buildFinanceDoc({ kind: "invoice", number: i.number ?? "INVOICE", partyName: c.name, date: i.issue_date, dueDate: i.due_date, periodLabel: i.period_label, lines: [{ description: i.period_label || "Services", tax: i.vat_ugx, amount: i.subtotal_ugx }], subtotal: i.subtotal_ugx, tax: i.vat_ugx, total: i.total_ugx, vatExempt: !i.vat_ugx, amountPaid: i.amount_paid_ugx, status: i.status })).output("blob") });
  const receipt = async (i: Invoice) => { try { const rows = await loadReceipts(i.id); if (!rows.length) return void bill(i); const r = rows[rows.length - 1]; showFile({ title: `Receipt ${r.doc_number ?? ""}`, filename: `Receipt_${r.doc_number ?? "S99"}_${safe(c.name)}.pdf`, load: async () => (await buildFinanceDoc(receiptDoc({ ...i, vat_rate: null } as never, r, { name: c.name }, rows))).output("blob") }); } catch (e) { toast.error((e as Error).message); } };
  const proof = async (raw: File) => {
    setBusy(true);
    const ok = await act(async () => {
      const f = await readable(raw), path = `${id}/files/other-${Date.now()}-${f.name.replace(/[^\w.-]/g, "_")}`, up = await supabase.storage.from("resident-files").upload(path, f);
      if (up.error) throw new Error(up.error.message);
      const { error } = await supabase.from("client_files" as never).insert({ resident_id: id, category: "other", label: `Payment proof ${first?.number ?? ""}`.trim(), file_path: path, mime_type: f.type, size_bytes: f.size, uploaded_by: userId, uploaded_by_client: true } as never);
      if (error) throw new Error(error.message);
      if (c.ready) await tell("client_ask", { _kind: "paid", _text: `${first?.number ?? "An invoice"}. The proof is in their files.` });
    });
    if (ok) setSent(true); setBusy(false);
  };
  const row = "focus-ring flex min-h-[52px] w-full items-center justify-between gap-3 border-b border-[#ececf0] text-left last:border-0";
  return (
    <div className="flex flex-col gap-[14px] md:grid md:grid-cols-2 md:items-start md:gap-[18px]">
      <div className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
        {first ? <Dark><p className={late ? "font-bold text-[#ffb9b2]" : "text-[#c9cbd4]"}>{first.due_date ? (late ? `Was due ${short(first.due_date)}` : `To pay by ${longDay(first.due_date, { day: "numeric", month: "long" })}`) : "To pay"}</p><b className="num block text-[36px] font-extrabold leading-tight tracking-[-0.03em]">UGX {num(total)}</b><p className="mt-1">{due.length > 1 ? `${due.length} invoices` : `${nameOf(first)}, invoice ${first.number ?? ""}`}</p>
          <input ref={pick} type="file" accept="image/*,application/pdf,.heic,.heif" className="hidden" aria-label="Choose the proof" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void proof(f); }} /><button type="button" disabled={busy} onClick={() => (preview ? void act(async () => undefined) : pick.current?.click())} className={`${btn.red} mt-3.5 w-full`}>{busy ? "Sending" : sent ? "Thank you. We are checking it" : "I have paid, send the proof"}</button></Dark>
          : <Dark green><h2 className="text-[22px] font-extrabold tracking-[-0.02em]">Nothing to pay</h2><p className="mt-1">Everything is settled. Thank you.</p></Dark>}
        {!!due.length && <Card title="To pay">{due.map((i) => <button key={i.id} type="button" onClick={() => bill(i)} className={row}><span>{nameOf(i)}<span className="block text-[13px] text-[#5d6070]">Invoice {i.number}</span></span><b className="num">{num(owed(i))}</b></button>)}</Card>}
        {(services.length > 0 || deal) && <Card title="What you get">{services.length ? <ul className="mt-1.5">{services.map((s) => <li key={s} className="border-b border-[#ececf0] py-2 last:border-0">{s}</li>)}</ul> : <p className="mt-1.5">{deal?.title}</p>}{deal?.ends_on && <Soft className="mt-2 text-[13px]">Your contract runs until {short(deal.ends_on)}.</Soft>}</Card>}
      </div>
      <div className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
        <Card title="Paid">{!paid.length ? <Soft className="mt-1.5">No payments yet.</Soft> : <><div className="mt-1">{paid.slice(0, 12).map((i) => <button key={i.id} type="button" onClick={() => void receipt(i)} className={row}><span>{nameOf(i)}<span className="block text-[13px] text-[#5d6070]">Open the receipt</span></span><b className="num">{num(Number(i.total_ugx))}</b></button>)}</div></>}</Card>
        {(funds.length > 0 || spend.length > 0) && <Card title="Your shoot fund" side={<b className="num">{num(pot)} left</b>}><Soft className="mb-1 mt-1">Money you put in for shoot costs, and where it went.</Soft>{[...funds.map((f) => ({ id: f.id, d: f.received_on, t: f.note || (f.direction === "refund" ? "Given back to you" : "You put in"), n: f.direction === "refund" ? -f.amount_ugx : f.amount_ugx })), ...spend.map((s) => ({ id: s.id, d: s.spent_on, t: s.note || s.category.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()), n: -s.amount_ugx }))].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 20).map((x) => <p key={x.id} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-[#ececf0] last:border-0"><span>{x.t}<span className="block text-[13px] text-[#5d6070]">{short(x.d)}</span></span><b className="num">{x.n < 0 ? `-${num(-x.n)}` : num(x.n)}</b></p>)}</Card>}
      </div>
    </div>
  );
}
