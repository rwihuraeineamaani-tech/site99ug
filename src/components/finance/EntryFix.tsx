import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import AccountPicker from "@/components/finance/AccountPicker";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { accountHint, everyRow, type Account } from "@/lib/accounts";
import { logActivity } from "@/lib/activity";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, catLabel, dayLabel } from "@/lib/finance";
import type { Pick } from "./EntryForm";

export type FixEntry = { id: string; wallet_id: string; direction: string; amount_ugx: number; entry_date: string; category: string; counterparty_name: string; note: string | null; reference: string | null; tid?: string | null; resident_id: string | null; project_id: string | null; invoice_id?: string | null; doc_number?: string | null; reconciled_at?: string | null; transaction_id: string | null; transfer_group_id?: string | null; charge_for_id?: string | null; reverses_id?: string | null };
const money = (v: number) => v.toLocaleString("en-GB");
const field = "field mt-1.5 min-h-12 w-full text-base";
const cap = "block text-sm font-semibold text-ink-soft";

/** Why the account on a line cannot be changed here, or null when it can. */
export const stuck = (e: FixEntry) => (e.transfer_group_id ? "This is a move between accounts. Reverse it and move the money again." : e.charge_for_id ? "This charge follows its payment. Change the payment instead." : e.reconciled_at ? "This line is matched to a statement. Unmatch it first." : null);

/** Moves lines, and any charge that belongs to them, to another account. Everything in one go is saved together. */
export async function moveLines(ids: string[], wallet: string) {
  const list = ids.join(",");
  const { data, error } = await supabase.from("cashbook_entries").update({ wallet_id: wallet }).or(`id.in.(${list}),charge_for_id.in.(${list})`).select("id");
  if (error || (data?.length ?? 0) < ids.length) throw new Error(error?.message ?? "Some lines were not changed. Only Finance and Co-founders can do this.");
}

/** Correct what an entry says. The amount, date and direction never change: reverse the line for those. */
export function EditEntry({ entry: e, accounts, balances, residents, projects, onClose, onSaved, onDelete }: { onDelete?: () => void; entry: FixEntry; accounts: Account[]; balances: Record<string, number>; residents: Pick[]; projects: Pick[]; onClose: () => void; onSaved: () => void }) {
  const { require: requirePin } = useFinanceLock();
  const [f, setF] = useState({ wallet: e.wallet_id, who: e.counterparty_name, category: e.category, note: e.note ?? "", reference: e.reference ?? "", tid: e.tid ?? "", owner: e.resident_id ? `r:${e.resident_id}` : e.project_id ? `p:${e.project_id}` : "" });
  const [busy, setBusy] = useState(false);
  const why = stuck(e), cats = e.direction === "in" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const save = async () => {
    if (!f.who.trim()) return toast.error("Say who it was.");
    if (!why && f.wallet !== e.wallet_id && accounts.find((a) => a.id === f.wallet)?.kind === "mobile_money" && !f.tid.trim()) return toast.error("Mobile money needs the transaction ID (TID) from the SMS.");
    if (!(await requirePin())) return;
    setBusy(true);
    try {
      const [k, id] = f.owner.split(":");
      const next = { counterparty_name: f.who.trim(), category: f.category, note: f.note.trim() || null, reference: f.reference.trim() || null, tid: f.tid.trim() || null, resident_id: k === "r" ? id : null, project_id: k === "p" ? id : null };
      const { data, error } = await supabase.from("cashbook_entries").update(next).eq("id", e.id).select("id");
      if (error || !data?.length) throw new Error(error?.message ?? "Only Finance and Co-founders can change an entry.");
      if (!why && f.wallet !== e.wallet_id) await moveLines([e.id], f.wallet);
      await logActivity({ action: "entry_edited", summary: `Changed cashbook line ${e.doc_number ?? ""}`, entityType: "cashbook_entry", entityId: e.id, detail: { before: { wallet_id: e.wallet_id, counterparty_name: e.counterparty_name, category: e.category, note: e.note, reference: e.reference, tid: e.tid }, after: { ...next, wallet_id: f.wallet } } });
      toast.success("Entry updated.");
      onSaved();
    } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto !bg-paper-raised sm:max-w-2xl md:p-7">
        <DialogTitle className="display text-2xl">Edit {e.doc_number ?? "entry"}</DialogTitle>
        <DialogDescription>{e.direction === "in" ? "Money in" : "Money out"}, UGX {money(e.amount_ugx)}, {dayLabel(e.entry_date)}. To change the amount or date, {onDelete ? "delete" : "reverse"} it and log it again.</DialogDescription>
        {why ? <p className="rounded-lg bg-paper-sunken p-4 text-sm">{accounts.find((a) => a.id === e.wallet_id)?.name}. {why}</p> : <AccountPicker label="Which account did it touch?" accounts={accounts} balances={balances} value={f.wallet} onChange={(wallet) => setF({ ...f, wallet })} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={cap}>Who<input className={field} value={f.who} onChange={(x) => setF({ ...f, who: x.target.value })} /></label>
          <label className={cap}>What is it for?<select className={field} value={f.category} disabled={!!e.transfer_group_id} onChange={(x) => setF({ ...f, category: x.target.value })}>{[...new Set([...cats.filter((c) => c !== "transfer"), e.category])].map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select></label>
          <label className={cap}>Client or project<select className={field} value={f.owner} disabled={!!e.invoice_id} onChange={(x) => setF({ ...f, owner: x.target.value })}><option value="">None</option><optgroup label="Clients">{residents.map((r) => <option key={r.id} value={`r:${r.id}`}>{r.label}</option>)}</optgroup><optgroup label="Projects">{projects.map((r) => <option key={r.id} value={`p:${r.id}`}>{r.label}</option>)}</optgroup></select></label>
          <label className={cap}>Transaction ID (TID)<input className={field} value={f.tid} onChange={(x) => setF({ ...f, tid: x.target.value })} /></label>
          <label className={cap}>Reference<input className={field} value={f.reference} onChange={(x) => setF({ ...f, reference: x.target.value })} /></label>
          <label className={cap}>Note<input className={field} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} /></label>
        </div>
        <div className="flex justify-end gap-2">{onDelete && <button type="button" className="focus-ring mr-auto min-h-12 rounded-md px-2 text-[15px] font-bold text-signal" disabled={busy} onClick={onDelete}>Delete line</button>}<button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button></div>
      </DialogContent>
    </Dialog>
  );
}

/** Goes through many lines at once and puts each on the account it really touched. */
export function SortAccounts({ entries, accounts, onClose, onSaved }: { entries: FixEntry[]; accounts: Account[]; onClose: () => void; onSaved: () => void }) {
  const { require: requirePin } = useFinanceLock();
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [from, setFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const byId = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a])), [accounts]);
  const list = entries.filter((e) => !stuck(e) && (!from || e.wallet_id === from)).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const hints = list.map((e) => ({ e, to: accountHint(e.note, byId[e.wallet_id], accounts) })).filter((x) => x.to && !moves[x.e.id]);
  const n = Object.keys(moves).length;
  const save = async () => {
    if (!(await requirePin())) return;
    setBusy(true);
    try {
      for (const to of [...new Set(Object.values(moves))]) {
        const ids = Object.keys(moves).filter((id) => moves[id] === to);
        await moveLines(ids, to);
        await logActivity({ action: "entries_moved", summary: `Moved ${ids.length} cashbook ${ids.length === 1 ? "line" : "lines"} to ${byId[to]?.name}`, entityType: "cashbook_entry", detail: { to, lines: ids.map((id) => ({ id, from: entries.find((e) => e.id === id)?.wallet_id })) } });
      }
      toast.success(`${n} ${n === 1 ? "line" : "lines"} moved.`);
      onSaved();
    } catch (x) { toast.error((x as Error).message); onSaved(); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 !bg-paper-raised !p-0 sm:max-w-4xl" onInteractOutside={(e) => e.preventDefault()}>
        <div className="p-5 md:p-7 md:pb-4">
          <DialogTitle className="display text-2xl">Check the accounts</DialogTitle>
          <DialogDescription className="mt-1">Put each line on the account the money really touched. Matched lines and moves between accounts are not listed.</DialogDescription>
          <div className="mt-4 flex flex-wrap gap-2">
            <select aria-label="Show lines on" className="field min-h-11 !w-auto text-sm" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">Every account</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            {!!hints.length && <button type="button" className="tab-btn focus-ring" onClick={() => setMoves((m) => ({ ...m, ...Object.fromEntries(hints.map((h) => [h.e.id, (h.to as Account).id])) }))}>Use what the notes say ({hints.length})</button>}
          </div>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">
          {list.map((e) => {
            const hint = accountHint(e.note, byId[e.wallet_id], accounts), to = moves[e.id] ?? e.wallet_id;
            return (
              <li key={e.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 md:px-7 ${moves[e.id] ? "bg-signal/5" : ""}`}>
                <div className="min-w-0 flex-1 basis-full sm:basis-64"><p className="text-[15px] font-bold">{e.counterparty_name || "Not recorded"}</p><p className="text-sm text-ink-soft">{dayLabel(e.entry_date)}, {e.doc_number}{e.note ? `. "${e.note.trim()}"` : ""}</p>{hint && !moves[e.id] && <p className="text-sm font-semibold text-signal">The note suggests {hint.name}</p>}</div>
                <span className={`num min-w-24 text-right font-bold ${e.direction === "in" ? "money-in" : ""}`}>{e.direction === "in" ? "+" : "-"}{money(e.amount_ugx)}</span>
                <select aria-label={`Account for ${e.counterparty_name} ${money(e.amount_ugx)}`} className="field min-h-11 !w-44 text-sm max-sm:!flex-1" value={to} onChange={(x) => setMoves((m) => { const c = { ...m }; if (x.target.value === e.wallet_id) delete c[e.id]; else c[e.id] = x.target.value; return c; })}>{accounts.filter((a) => a.active || a.id === e.wallet_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              </li>
            );
          })}
          {!list.length && <li className="px-7 py-6 text-[15px] text-ink-soft">No lines to check here.</li>}
        </ul>
        <div className="flex items-center justify-end gap-2 px-5 py-4 md:px-7"><span className="mr-auto text-sm text-ink-soft">{n ? `${n} to move` : "Nothing changed yet"}</span><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>Close</button><button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy || !n} onClick={save}>{busy ? "Saving…" : "Save the moves"}</button></div>
      </DialogContent>
    </Dialog>
  );
}

/** Reads every line, not only this month's, then opens the sorter. */
export function SortAccountsLoader(p: { accounts: Account[]; onClose: () => void; onSaved: () => void }) {
  const [entries, setEntries] = useState<FixEntry[] | null>(null);
  const { onClose } = p;
  useEffect(() => {
    everyRow<FixEntry>((a, b) => supabase.from("cashbook_entries").select("id, wallet_id, direction, amount_ugx, entry_date, category, counterparty_name, note, reference, tid, resident_id, project_id, doc_number, reconciled_at, transaction_id, transfer_group_id, charge_for_id, reverses_id").order("id").range(a, b))
      .then(setEntries).catch((e) => { toast.error((e as Error).message); onClose(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return entries ? <SortAccounts {...p} entries={entries} /> : null;
}
