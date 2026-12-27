import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Box, Label, red, soft } from "@/components/content/bits";
import { StatusChip } from "@/components/system/StatusChip";
import { supabase } from "@/integrations/supabase/client";
import { addFunds, addSpend, budgetState, dayLabel, dayTotals, loadClientMoney, loadDayFunds, loadDayMoney, PAY_METHODS, potBalance, removeSpend, SPEND_CATEGORIES, todayKampala, ugx, type FundLine, type SpendLine } from "@/lib/clientMoney";
import type { ShootDay } from "@/lib/shoots";
import { cn } from "@/lib/utils";

const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", digits = (t: string) => t.replace(/[^0-9]/g, "");
const plain = (n: number) => Math.round(n).toLocaleString("en-GB");
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const Fact = ({ k, v, late }: { k: string; v: string; late?: boolean }) => <div className="min-w-0"><dt className="text-sm text-ink-soft">{k}</dt><dd className={cn("num break-words text-lg font-extrabold", late && "text-signal")}>{v}</dd></div>;

/** What the day costs. Client money shows only to finance and leadership. */
export default function DayMoney({ day, userId, canSpend, seesClient, canRemove, onSaved }: { day: ShootDay; userId: string | null; canSpend: boolean; seesClient: boolean; canRemove: boolean; onSaved: () => void }) {
  const [spend, setSpend] = useState<SpendLine[]>([]), [funds, setFunds] = useState<FundLine[]>([]), [pot, setPot] = useState<number | null>(null), [ready, setReady] = useState(false);
  const [sheet, setSheet] = useState<"spend" | "budget" | "paid" | null>(null), [busy, setBusy] = useState(false);
  const blank = { amount: "", payer: "studio", category: "transport", method: "mobile money", reference: "", note: "", on: todayKampala() }, [v, setV] = useState(blank);
  const client = seesClient && !!day.resident_id;
  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([loadDayMoney(day.id), client ? loadDayFunds(day.id) : [], client ? loadClientMoney(day.resident_id as string) : null]);
    setSpend(a as SpendLine[]); setFunds(b as FundLine[]); setPot(c ? potBalance(c.funds, c.spend).balance : null); setReady(true);
  }, [day.id, day.resident_id, client]);
  useEffect(() => { void load(); }, [load]);
  const t = dayTotals(spend), b = budgetState(day.budget_ugx ?? 0, t.total), paid = funds.reduce((a, x) => a + (x.direction === "top_up" ? x.amount_ugx : -x.amount_ugx), 0), set = !!day.budget_ugx;
  const start = (k: "spend" | "budget" | "paid") => { setV(k === "budget" ? { ...blank, amount: day.budget_ugx ? String(day.budget_ugx) : "", note: day.budget_note ?? "" } : blank); setSheet(k); };
  const save = async () => {
    const amount = Number(v.amount) || 0;
    if (sheet !== "budget" && amount <= 0) return void toast.error("Type an amount first.");
    setBusy(true);
    try {
      if (sheet === "spend") await addSpend({ shootDayId: day.id, residentId: day.resident_id, payer: v.payer as "studio" | "client", amount, category: v.category, note: v.note.trim() || null, spentOn: v.on });
      if (sheet === "paid") await addFunds({ residentId: day.resident_id as string, direction: "top_up", amount, receivedOn: v.on, method: v.method, reference: v.reference.trim() || null, note: v.note.trim() || null, shootDayId: day.id });
      if (sheet === "budget") { const { data, error } = await supabase.from("shoot_days").update({ budget_ugx: amount, budget_note: v.note.trim() || null } as never).eq("id", day.id).select("id"); if (error) throw new Error(error.message); if (!data?.length) throw new Error("You cannot change this budget."); onSaved(); }
      toast.success("Saved."); setSheet(null); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "That did not save."); } finally { setBusy(false); }
  };
  const row = (id: string, title: ReactNode, sub: string, amount: string, tag?: ReactNode, drop?: () => void) => <li key={id} className="flex min-h-[60px] items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">{title}</span><span className="block break-words text-sm text-ink-soft">{sub}</span></span>{tag}<span className="num shrink-0 text-[15px] font-bold">{amount}</span>{drop && <button type="button" onClick={drop} aria-label="Remove" className="focus-ring grid h-11 w-9 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-signal"><Trash2 className="h-[18px] w-[18px]" aria-hidden /></button>}</li>;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Box title="Costs, UGX" hint={canSpend && <button type="button" onClick={() => start("budget")} className="focus-ring min-h-9 rounded-md font-bold text-signal">{set ? "Change the budget" : "Set a budget"}</button>}>
        <dl className="grid grid-cols-3 gap-3"><Fact k="Spent" v={plain(t.total)} /><Fact k="Budget" v={set ? plain(day.budget_ugx ?? 0) : "Not set"} /><Fact k={b.over ? "Over by" : "Left"} v={set ? plain(Math.abs(b.left)) : "None"} late={set && b.over} /></dl>
        {set && <span className="mt-3 block h-2 overflow-hidden rounded-sm bg-paper-sunken"><span className={cn("block h-full", b.over ? "bg-signal" : "bg-acc-teal")} style={{ width: `${Math.min(100, b.pct)}%` }} /></span>}
        {day.budget_note && <p className="mt-2 whitespace-pre-wrap text-[15px] text-ink-soft">{day.budget_note}</p>}
        <ul className="mt-3 divide-y divide-rule border-t border-rule">{spend.map((x) => row(x.id, cap(x.category), [dayLabel(x.spent_on), x.note].filter(Boolean).join(", "), ugx(x.amount_ugx), x.payer === "client" ? <StatusChip value="Client's money" tone="teal" /> : undefined, canRemove || x.spent_by === userId ? () => void removeSpend(x.id).then(load, (e: Error) => toast.error(e.message)) : undefined))}</ul>
        {ready && !spend.length && <p className="py-3 text-[15px] text-ink-soft">Nothing spent yet.</p>}
        {canSpend && <button type="button" onClick={() => start("spend")} className={cn(soft, "mt-3 w-full")}><Plus className="h-5 w-5" aria-hidden />Add what you spent</button>}
      </Box>
      {client && <Box title="Client's money, UGX">
        <dl className="grid grid-cols-2 gap-3"><Fact k="Paid for this day" v={plain(paid)} /><Fact k="Left in their pot" v={pot === null ? "Loading" : plain(pot)} late={(pot ?? 0) < 0} /></dl>
        <ul className="mt-3 divide-y divide-rule border-t border-rule">{funds.map((x) => row(x.id, x.direction === "top_up" ? "Paid in" : "Paid back", [dayLabel(x.received_on), x.method, x.reference, x.note].filter(Boolean).join(", "), ugx(x.amount_ugx)))}</ul>
        {ready && !funds.length && <p className="py-3 text-[15px] text-ink-soft">They have not paid anything towards this day.</p>}
        <button type="button" onClick={() => start("paid")} className={cn(soft, "mt-3 w-full")}><Plus className="h-5 w-5" aria-hidden />Add a client payment</button>
      </Box>}
      <Panel title={sheet === "budget" ? "Budget for the day" : sheet === "paid" ? "Client payment" : "What did you spend?"} open={!!sheet} onClose={() => setSheet(null)}>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Label text="Amount, UGX"><input autoFocus inputMode="numeric" value={v.amount ? Number(v.amount).toLocaleString("en-GB") : ""} onChange={(e) => setV({ ...v, amount: digits(e.target.value) })} className={cn(f, "num")} /></Label>
          {sheet === "spend" && <><Label text="What for?"><select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} className={f}>{SPEND_CATEGORIES.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</select></Label>
            {day.resident_id && <Label text="Whose money?"><select value={v.payer} onChange={(e) => setV({ ...v, payer: e.target.value })} className={f}><option value="studio">Site 99's</option><option value="client">The client's</option></select></Label>}
            {v.payer === "client" && pot !== null && Number(v.amount) > pot && <p className="text-[15px] font-semibold text-signal">That is more than the client has left.</p>}</>}
          {sheet === "paid" && <><Label text="How did it come in?"><select value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })} className={f}>{PAY_METHODS.map((m) => <option key={m} value={m}>{cap(m)}</option>)}</select></Label><Label text="Transaction ID"><input value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} className={f} /></Label></>}
          {sheet !== "budget" && <Label text="Date"><input type="date" value={v.on} onChange={(e) => setV({ ...v, on: e.target.value })} className={f} /></Label>}
          <Label text={sheet === "budget" ? "What it covers" : "Note"}><input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} className={f} /></Label>
          <button type="submit" disabled={busy} className={red}>Save</button>
        </form>
      </Panel>
    </div>
  );
}
