import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { supabase } from "@/integrations/supabase/client";
import type { Account } from "@/lib/accounts";
import { logActivity } from "@/lib/activity";
import { effectOf, type Going } from "@/lib/cashDelete";
import { dayLabel } from "@/lib/finance";
import { cn } from "@/lib/utils";

type Reply<T> = { data: T | null; error: { message: string } | null };
const rpc = async <T,>(n: string, a: Record<string, unknown>) => { const { data, error } = (await supabase.rpc(n as never, a as never)) as unknown as Reply<T>; if (error) throw new Error(error.message); return data as T; };
const money = (v: number) => v.toLocaleString("en-GB");
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${money(Math.abs(v))}`;
const WHY = ["Logged twice", "Wrong amount", "Wrong date", "Test entry"];
const words = (n: number) => `${n} ${n === 1 ? "line" : "lines"}`;

/** True once the database can delete lines and keep them. Until then nothing on screen offers it. */
export function useCanDelete(allowed: boolean): boolean {
  const { data } = useQuery({ queryKey: ["cash-delete-ready"], enabled: allowed, staleTime: Infinity, retry: false, queryFn: async () => !((await supabase.from("cashbook_deleted" as never).select("id").limit(1)) as unknown as Reply<unknown>).error });
  return allowed && !!data;
}

async function putBack(batch: string, label: string) {
  const n = await rpc<number>("restore_cash_entries", { _batch: batch });
  await logActivity({ action: "entries_restored", summary: `Put ${label} back in the cashbook`, entityType: "cashbook_entry", detail: { batch } });
  toast.success(`${words(n)} back in the book.`);
}

/** Shows everything that will go, what it does to the accounts, and asks why. */
export function DeleteLines({ ids, accounts, invoiceNo, onClose, onDone }: { ids: string[]; accounts: Account[]; invoiceNo: (id: string) => string; onClose: () => void; onDone: () => Promise<unknown> | void }) {
  const { require: requirePin } = useFinanceLock();
  const [ask, setAsk] = useState(ids), [list, setList] = useState<Going[] | null>(null), [why, setWhy] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true; setList(null);
    rpc<Going[]>("cash_delete_set", { _ids: ask }).then((d) => { if (on) setList(d ?? []); }).catch((e) => { if (on) { toast.error((e as Error).message); onClose(); } });
    return () => { on = false; };
  }, [ask]); // eslint-disable-line react-hooks/exhaustive-deps
  const stopped = list?.filter((l) => l.blocked) ?? [], keep = ask.filter((id) => !stopped.some((l) => l.id === id));
  const extra = list?.filter((l) => !l.asked).length ?? 0, bills = [...new Set(list?.map((l) => l.invoice_id).filter((x): x is string => !!x))], ready = !!list?.length && !stopped.length;
  const go = async () => {
    if (!ready || !list || !why.trim() || !(await requirePin())) return;
    setBusy(true);
    try {
      const batch = await rpc<string>("delete_cash_entries", { _ids: ask, _reason: why.trim() });
      const label = list.length === 1 ? list[0].doc_number ?? "the line" : words(list.length);
      await logActivity({ action: "entries_deleted", summary: `Deleted ${label} from the cashbook: ${why.trim()}`, entityType: "cashbook_entry", detail: { batch, lines: list.map((l) => ({ id: l.id, number: l.doc_number, amount: l.amount_ugx, direction: l.direction })) } });
      toast.success(list.length === 1 ? "Deleted." : `${words(list.length)} deleted.`, { duration: 10000, action: { label: "Undo", onClick: () => void putBack(batch, label).then(() => onDone()).catch((e) => toast.error((e as Error).message)) } });
      onClose(); await onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-4 !bg-paper-raised sm:max-w-xl md:p-7">
        <div><DialogTitle className="text-2xl font-extrabold">{list && list.length > 1 ? `Delete ${words(list.length)}?` : "Delete this line?"}</DialogTitle><DialogDescription className="mt-1 text-[15px]">{extra ? "These belong together, so they go together. " : ""}You can put {list && list.length > 1 ? "them" : "it"} back from Deleted lines.</DialogDescription></div>
        {!list ? <p className="text-[15px] text-ink-soft">Checking</p> : <>
          <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">{list.map((l) => <li key={l.id} className="flex items-start gap-3 py-3"><div className="min-w-0 flex-1"><p className="text-[15px] font-bold">{l.who || "Not recorded"}</p><p className="text-sm text-ink-soft">{dayLabel(l.entry_date)}, {l.doc_number}, {accounts.find((a) => a.id === l.wallet_id)?.name}</p>{l.blocked && <p className="mt-0.5 text-sm font-semibold text-signal">{l.blocked}</p>}</div><span className={cn("num shrink-0 text-[15px] font-bold", l.direction === "in" && "money-in")}>{signed(l.direction === "in" ? l.amount_ugx : -l.amount_ugx)}</span></li>)}{!list.length && <li className="py-3 text-[15px]">It has already gone.</li>}</ul>
          {stopped.length ? <div className="flex flex-wrap items-center gap-3"><p className="min-w-0 flex-1 basis-56 text-[15px] font-semibold">{stopped.length === list.length ? "This cannot be deleted yet." : `${words(stopped.length)} cannot be deleted yet.`}</p>{keep.length > 0 && keep.length < ask.length && <button type="button" className="tab-btn focus-ring" onClick={() => setAsk(keep)}>Leave {ask.length - keep.length === 1 ? "it" : "them"} out</button>}</div> : ready && <>
            <dl className="grid gap-1.5 text-[15px]">{effectOf(list).map(([w, v]) => <div key={w} className="flex justify-between gap-4"><dt>{accounts.find((a) => a.id === w)?.name ?? "Account"} changes by</dt><dd className="num font-bold">{signed(v)}</dd></div>)}{bills.map((b) => <div key={b} className="flex justify-between gap-4"><dt>Invoice {invoiceNo(b)}</dt><dd className="font-bold">Payment comes off</dd></div>)}</dl>
            <div><label className="block text-sm font-semibold text-ink-soft">Why?<input className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" value={why} onChange={(e) => setWhy(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void go(); }} /></label><div className="mt-2 flex flex-wrap gap-2">{WHY.map((w) => <button key={w} type="button" aria-pressed={why === w} onClick={() => setWhy(w)} className={cn("focus-ring min-h-10 rounded-lg px-3 text-sm font-semibold", why === w ? "hero-ink" : "bg-paper-sunken text-ink")}>{w}</button>)}</div></div>
          </>}
        </>}
        <div className="flex justify-end gap-2"><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={onClose}>{stopped.length ? "Close" : "Keep it"}</button>{ready && <button type="button" className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy || !why.trim()} onClick={() => void go()}>{busy ? "Deleting" : "Delete"}</button>}</div>
      </DialogContent>
    </Dialog>
  );
}

type Row = { id: string; batch: string; line: { doc_number: string | null; counterparty_name: string; direction: string; amount_ugx: number; entry_date: string; wallet_id: string }; reason: string; deleted_by: string | null; deleted_at: string };

/** Everything that was deleted, with who, when and why. */
export function DeletedLines({ accounts, onClose, onDone }: { accounts: Account[]; onClose: () => void; onDone: () => Promise<unknown> | void }) {
  const { require: requirePin } = useFinanceLock();
  const [busy, setBusy] = useState(false);
  const { data, refetch, error } = useQuery({ queryKey: ["cash-deleted"], staleTime: 0, queryFn: async () => {
    const got = (await supabase.from("cashbook_deleted" as never).select("id, batch, line, reason, deleted_by, deleted_at").order("deleted_at", { ascending: false }).limit(500)) as unknown as Reply<Row[]>;
    if (got.error) throw new Error(got.error.message);
    const rows = got.data ?? [], who = [...new Set(rows.map((r) => r.deleted_by).filter((x): x is string => !!x))];
    const names = who.length ? (await supabase.from("team_members").select("user_id, display_name").in("user_id", who)).data ?? [] : [];
    return { groups: [...rows.reduce((m, r) => m.set(r.batch, [...(m.get(r.batch) ?? []), r]), new Map<string, Row[]>())], name: Object.fromEntries(names.map((n) => [n.user_id, n.display_name])) as Record<string, string | null> };
  } });
  const back = async (batch: string, l: Row[]) => { if (!(await requirePin())) return; setBusy(true); try { await putBack(batch, l.length === 1 ? l[0].line.doc_number ?? "a line" : words(l.length)); await refetch(); await onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-4 !bg-paper-raised sm:max-w-2xl md:p-7">
        <div><DialogTitle className="text-2xl font-extrabold">Deleted lines</DialogTitle><DialogDescription className="mt-1 text-[15px]">These are not in the book or in any total.</DialogDescription></div>
        <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">
          {data?.groups.map(([batch, l]) => <li key={batch} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3.5"><div className="min-w-0 flex-1 basis-60">{l.map(({ id, line }) => <p key={id} className="flex justify-between gap-3 text-[15px]"><span className="min-w-0"><b>{line.counterparty_name || "Not recorded"}</b><span className="block text-sm text-ink-soft">{dayLabel(line.entry_date)}, {line.doc_number}, {accounts.find((a) => a.id === line.wallet_id)?.name}</span></span><span className={cn("num shrink-0 font-bold", line.direction === "in" && "money-in")}>{signed(line.direction === "in" ? line.amount_ugx : -line.amount_ugx)}</span></p>)}
            <p className="mt-1 text-sm">{l[0].reason}. <span className="text-ink-soft">{(l[0].deleted_by && data.name[l[0].deleted_by]) || "Someone"}, {new Date(l[0].deleted_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" })}</span></p></div><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={() => void back(batch, l)}>Put back</button></li>)}
          {(error || !data?.groups.length) && <li className="py-6 text-[15px] text-ink-soft">{error ? (error as Error).message : data ? "Nothing has been deleted." : "Loading"}</li>}
        </ul>
        <div className="flex justify-end"><button type="button" className="tab-btn focus-ring" onClick={onClose}>Close</button></div>
      </DialogContent>
    </Dialog>
  );
}
