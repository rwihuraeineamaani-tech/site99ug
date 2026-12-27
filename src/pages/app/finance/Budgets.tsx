import { AddFold } from "@/components/phone/PhonePages";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import FinancePage from "@/components/finance/FinancePage";
import { SectionHeading, Money } from "@/components/system";
import { EXPENSE_CATEGORIES, catLabel, monthLabel, todayISO } from "@/lib/finance";

type Budget = { id: string; month: string; category: string; cap_ugx: number };
type Row = { category: string; money_in: number; money_out: number };

const field =
  "mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm outline-none press focus:border-signal focus:ring-4 focus:ring-signal/10";
const solid = "press rounded-full border border-signal bg-signal text-paper px-4 py-2 text-xs font-semibold focus-ring disabled:opacity-50";

export default function Budgets() {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spend, setSpend] = useState<Row[]>([]);
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [capText, setCap] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [b, s] = await Promise.all([
      supabase.from("budgets").select("id, month, category, cap_ugx").eq("month", `${month}-01`),
      supabase.rpc("finance_month_summary", { _month: `${month}-01` }),
    ]);
    setBudgets((b.data as Budget[]) ?? []);
    setSpend((s.data as Row[]) ?? []);
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    const amt = Math.round(Number(capText.replace(/[^\d]/g, "")));
    if (!amt || amt <= 0) return toast.error("Put in a cap first.");
    setBusy(true);
    const { error } = await supabase
      .from("budgets")
      .upsert({ month: `${month}-01`, category, cap_ugx: amt }, { onConflict: "month,category" });
    setBusy(false);
    if (error) return toast.error(error.message);
    setCap("");
    toast.success("Cap saved.");
    load();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("budgets").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  /* Money that came back on the same category, such as a reversal, is taken off. */
  const spentOn = (c: string) => { const r = spend.find((s) => s.category === c); return Math.max(0, Number(r?.money_out ?? 0) - Number(r?.money_in ?? 0)); };
  const loose = spend.map((s) => s.category).filter((c) => c !== "transfer" && !budgets.some((b) => b.category === c) && spentOn(c) > 0).sort((a, b) => spentOn(b) - spentOn(a));
  const cap = budgets.reduce((a, b) => a + b.cap_ugx, 0), usedAll = budgets.reduce((a, b) => a + spentOn(b.category), 0);
  const copyLast = async () => {
    const [y, m] = month.split("-").map(Number), prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
    const { data, error } = await supabase.from("budgets").select("category, cap_ugx").eq("month", prev);
    if (error) return toast.error(error.message);
    const add = (data ?? []).filter((x) => !budgets.some((b) => b.category === x.category));
    if (!add.length) return toast(data?.length ? "This month already has all of last month's caps." : "Last month has no caps to copy.");
    const put = await supabase.from("budgets").insert(add.map((x) => ({ month: `${month}-01`, category: x.category, cap_ugx: x.cap_ugx })));
    if (put.error) return toast.error(put.error.message);
    toast.success(`${add.length} ${add.length === 1 ? "cap" : "caps"} copied.`); load();
  };

  return (
    <FinancePage title="Budgets." lede="A monthly cap per category, and how close you are to it." path="/app/finance/budgets">
      <section className="mb-8">
        <SectionHeading index="01" title="Set a cap" hint={monthLabel(`${month}-01`)} className="max-md:hidden" />
        <AddFold label="Set a cap">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs">
            <span className="eyebrow text-ink-faint">Month</span>
            <input type="month" className={field} value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
          <label className="text-xs">
            <span className="eyebrow text-ink-faint">Category</span>
            <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {catLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="eyebrow text-ink-faint">Cap (UGX)</span>
            <input className={field} inputMode="numeric" value={capText} onChange={(e) => setCap(e.target.value)} />
          </label>
          <button className={solid} onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save cap"}
          </button>
          <button type="button" className="tab-btn focus-ring" onClick={() => void copyLast()}>Copy last month</button>
        </div>
        </AddFold>
      </section>

      <section>
        <SectionHeading index="02" title="How you're tracking" hint={cap ? `${usedAll.toLocaleString("en-GB")} of ${cap.toLocaleString("en-GB")} used` : undefined} />
        <div className="rule-t">
          {budgets.map((b) => {
            const used = spentOn(b.category);
            const pct = Math.min(100, (used / b.cap_ugx) * 100);
            const over = used > b.cap_ugx;
            return (
              <div key={b.id} className="rule-b py-3 flex flex-wrap items-center gap-4">
                <span className="text-sm w-44">{catLabel(b.category)}</span>
                <span className="flex-1 min-w-[140px] h-2 rounded-full bg-paper-sunken overflow-hidden">
                  <span
                    className={`block h-full ${over ? "bg-signal" : "bg-acc-teal"}`}
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <span className="text-xs text-ink-soft">
                  <Money amount={used} /> of <Money amount={b.cap_ugx} />
                </span>
                <button
                  className="press rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs font-semibold focus-ring"
                  onClick={() => remove(b.id)}
                >
                  Remove
                </button>
              </div>
            );
          })}
          {!budgets.length && <p className="py-6 text-sm text-ink-soft">No caps set for this month.</p>}
        </div>
        {loose.length > 0 && <div className="surface mt-6 overflow-hidden !p-0"><h3 className="px-4 py-3.5 text-lg font-extrabold tracking-tight">Spent without a cap</h3><ul className="divide-y divide-rule border-t border-rule">{loose.map((c) => <li key={c} className="flex min-h-12 items-center gap-3 px-4 py-2 text-[15px]"><span className="min-w-0 flex-1 font-semibold">{catLabel(c)}</span><Money amount={spentOn(c)} className="font-bold" /><button type="button" className="tab-btn focus-ring" onClick={() => { setCategory(c); setCap(String(spentOn(c))); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Set a cap</button></li>)}</ul></div>}
      </section>
    </FinancePage>
  );
}
