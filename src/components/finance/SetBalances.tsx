import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import type { EntryStart } from "@/components/finance/EntryForm";
import { supabase } from "@/integrations/supabase/client";
import { balanceBefore, type Account, type Move } from "@/lib/accounts";
import { logActivity } from "@/lib/activity";
import { dayLabel, todayISO } from "@/lib/finance";
import { closedMonthsMoved, nextMonth, openingLines, typedAmount, workOut } from "@/lib/openingBalance";
import { cn } from "@/lib/utils";

type Line = Move & { counterparty_name?: string | null; note?: string | null };
const money = (v: number) => v.toLocaleString("en-GB");
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const box = "field num mt-1 min-h-12 w-full text-right text-base font-bold";

/** Say what each account really held at the start or the end of a month. Every balance after it follows from that. */
export default function SetBalances({ accounts, moves, month: first, accountId, onClose, onDone, onLog }: { accounts: Account[]; moves: Line[]; month: string; accountId: string; onClose: () => void; onDone: () => Promise<unknown> | void; onLog: (e: EntryStart) => void }) {
  const { require: requirePin } = useFinanceLock();
  const [month, setMonth] = useState(first), [typed, setTyped] = useState<Record<string, { start: string; end: string }>>({}), [busy, setBusy] = useState(false);
  const { data: closed, error } = useQuery({ queryKey: ["closed-months"], staleTime: 0, queryFn: async () => { const { data, error } = await supabase.from("period_closes").select("month, locked").eq("locked", true); if (error) throw new Error(error.message); return (data ?? []).map((x) => String(x.month).slice(0, 7)); } });
  const from = `${month}-01`, isNow = todayISO().slice(0, 7) === month, endWord = isNow ? "now" : "at the end";
  const list = accounts.filter((a) => (accountId ? a.id === accountId : a.active || moves.some((m) => m.wallet_id === a.id))).map((a) => {
    const t = typed[a.id] ?? { start: "", end: "" }, w = workOut(a, moves, month, typedAmount(t.start), typedAmount(t.end));
    const after: Account = w.start === null ? a : { ...a, opening_balance_ugx: w.start, opening_date: from };
    return { a, t, w, after, today: balanceBefore(after, moves), shut: w.start === null ? [] : closedMonthsMoved(a, after, moves, closed ?? []), twice: w.start === null ? [] : openingLines(a, moves, from), old: Number(a.opening_balance_ugx) !== 0 && a.opening_date !== from };
  });
  const changed = list.filter((x) => x.w.start !== null), stopped = changed.some((x) => x.shut.length), type = (id: string, k: "start" | "end", v: string) => setTyped((s) => ({ ...s, [id]: { ...(s[id] ?? { start: "", end: "" }), [k]: v } }));
  const save = async (then?: EntryStart) => {
    if (!changed.length || stopped || !closed || !(await requirePin())) return;
    setBusy(true);
    let n = 0;
    try {
      for (const { a, w } of changed) {
        const { error } = await supabase.rpc("save_finance_account", { _id: a.id, _name: a.name, _kind: a.kind, _color: a.color, _opening: w.start, _opening_date: from, _account_number: a.account_number ?? null, _active: a.active } as never);
        if (error) throw new Error(`${a.name}: ${error.message}`);
        n++;
        await logActivity({ action: "opening_balance_set", summary: `Set ${a.name} to ${money(w.start as number)} at the start of ${monthName(month)}`, entityType: "wallet", detail: { account: a.id, from: { amount: a.opening_balance_ugx, date: a.opening_date }, to: { amount: w.start, date: from } } });
      }
      toast.success(changed.length === 1 ? "Balance set." : `${changed.length} balances set.`);
      onClose(); await onDone(); if (then) onLog(then);
    } catch (e) { toast.error((e as Error).message); if (n) await onDone(); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-4 !bg-paper-raised sm:max-w-2xl md:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 pr-8"><div className="min-w-0 flex-1 basis-64"><DialogTitle className="text-2xl font-extrabold">Set balances</DialogTitle><DialogDescription className="mt-1 text-[15px]">Type what the account really held at the start of the month or {endWord}. One is enough, and the book works out the other.</DialogDescription></div>
          <label className="block text-sm font-semibold text-ink-soft max-sm:w-full"><span className="block">Month</span><input type="month" value={month} onChange={(e) => { if (e.target.value) { setMonth(e.target.value); setTyped({}); } }} className="field mt-1 min-h-11 text-base sm:!w-48" /></label></div>
        <ul className="-mx-1 min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule px-1">
          {list.map(({ a, t, w, today, shut, twice, old }) => <li key={a.id} className="py-4">
            <h3 className="flex items-center gap-2 text-base font-extrabold"><span aria-hidden className="h-5 w-1.5 rounded" style={{ background: a.color }} />{a.name}</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
              <label className="text-sm font-semibold text-ink-soft">At the start, {dayLabel(from)}<input inputMode="text" aria-label={`${a.name} at the start of ${monthName(month)}`} value={t.start} placeholder={money(t.end && w.start !== null ? w.start : w.bookStart)} onChange={(e) => type(a.id, "start", e.target.value)} onBlur={() => { const v = typedAmount(t.start); if (v !== null) type(a.id, "start", money(v)); }} className={box} /></label>
              <dl className="grid content-end gap-1 text-[15px] sm:pb-1.5"><div className="flex justify-between gap-3"><dt className="text-ink-soft">In</dt><dd className="num font-semibold">{money(w.moneyIn)}</dd></div><div className="flex justify-between gap-3"><dt className="text-ink-soft">Out</dt><dd className="num font-semibold">{money(w.moneyOut)}</dd></div></dl>
              <label className="text-sm font-semibold text-ink-soft">{isNow ? "Now" : `At the end, ${dayLabel(new Date(Date.parse(nextMonth(month)) - 864e5).toISOString().slice(0, 10))}`}<input inputMode="text" aria-label={`${a.name} ${endWord} of ${monthName(month)}`} value={t.end} placeholder={money(w.end)} onChange={(e) => type(a.id, "end", e.target.value)} onBlur={() => { const v = typedAmount(t.end); if (v !== null) type(a.id, "end", money(v)); }} className={box} /></label>
            </div>
            {w.start !== null && <div className="mt-2.5 grid gap-1 text-[15px]" role="status">
              {w.gap === null ? <p>{t.start ? <>It ends the month with <b className="num">{money(w.end)}</b>.</> : <>So it started the month with <b className="num">{money(w.start)}</b>.</>}{!isNow && <> Today it shows <b className="num">{money(today)}</b>.</>}</p>
                : w.gap === 0 ? <p className="font-bold">The start, the lines and the end all agree.</p>
                : <div className="flex flex-wrap items-center gap-3"><p className="min-w-0 flex-1 basis-60"><b className="num text-signal">{money(Math.abs(w.gap))} {w.gap > 0 ? "more" : "less"} than the lines add up to.</b> Some money {w.gap > 0 ? "in" : "out"} is not in the book.</p><button type="button" disabled={busy || stopped} className="tab-btn focus-ring" onClick={() => void save({ mode: (w.gap as number) > 0 ? "in" : "out", accountId: a.id, date: isNow ? todayISO() : new Date(Date.parse(nextMonth(month)) - 864e5).toISOString().slice(0, 10), amount: Math.abs(w.gap as number), note: `Found when the ${monthName(month)} balance was counted` })}>Save, then log it</button></div>}
              {w.start < 0 && a.kind !== "bank" && <p className="font-semibold text-signal">{a.name} cannot start below zero. Money in is missing, or a figure is wrong.</p>}
              {old && <p className="text-ink-soft">This takes the place of {money(Number(a.opening_balance_ugx))} set for {dayLabel(a.opening_date)}.</p>}
              {twice.map((l, i) => <p key={i} className="font-semibold text-signal">A line called "{l.counterparty_name || l.note}" for {money(l.amount_ugx)} on {dayLabel(l.entry_date)} also counts. Reverse it, or that money is counted twice.</p>)}
              {shut.length > 0 && <p className="font-semibold text-signal">{shut.map(monthName).join(", ")} {shut.length === 1 ? "is" : "are"} signed off, and this would change {shut.length === 1 ? "it" : "them"}. A co-founder must reopen {shut.length === 1 ? "it" : "them"} first.</p>}
            </div>}
          </li>)}
        </ul>
        {error && <p role="alert" className="text-[15px] font-semibold text-signal">The signed-off months did not load. Close this and try again.</p>}
        <p className="text-sm text-ink-soft">Lines from before {dayLabel(from)} stay in the book, but no longer change these balances.</p>
        <div className="flex justify-end gap-2"><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className={cn("ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold")} disabled={busy || !changed.length || stopped || !closed} onClick={() => void save()}>{busy ? "Saving" : "Save"}</button></div>
      </DialogContent>
    </Dialog>
  );
}
