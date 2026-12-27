import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { StatusChip } from "@/components/system";
import { supabase } from "@/integrations/supabase/client";
import { everyRow } from "@/lib/accounts";
import { csv, dayLabel, download } from "@/lib/finance";
import { findMoney, type Found } from "@/lib/findMoney";
import { cn } from "@/lib/utils";

const KINDS = ["Everything", "Cashbook", "Invoice", "Bill", "Request", "Loan"] as const;

/** One search over every place money is written down. */
export default function LookupPanel() {
  const [q, setQ] = useState(""), [hits, setHits] = useState<Found[] | null>(null), [busy, setBusy] = useState(false), [kind, setKind] = useState<(typeof KINDS)[number]>("Everything");
  const run = async () => {
    if (!q.trim()) return; setBusy(true);
    try {
      const all = async (r: PromiseLike<{ data: unknown; error: { message: string } | null }>) => { const x = await r; if (x.error) throw new Error(x.error.message); return (x.data ?? []) as never[]; };
      const [cash, bills, requests, loans, team, wallets] = await Promise.all([
        everyRow<never>((a, b) => supabase.from("cashbook_entries").select("id, entry_date, direction, amount_ugx, counterparty_name, note, doc_number, tid, reference, wallet_id, reverses_id").order("id").range(a, b)),
        all(supabase.from("invoices").select("id, direction, number, legacy_number, party_name, total_ugx, status, issue_date, note").limit(5000)),
        all(supabase.from("cash_requests").select("id, requester, amount_ugx, purpose, status, created_at").limit(5000)),
        all(supabase.from("loans").select("id, direction, counterparty_name, principal_ugx, purpose, status, start_on").limit(2000)),
        all(supabase.from("team_members").select("user_id, display_name")), all(supabase.from("wallets").select("id, name")),
      ]);
      setHits(findMoney(q, { cash, bills, requests, loans, team, wallets })); setKind("Everything");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const kinds = KINDS.filter((k) => k === "Everything" || hits?.some((h) => h.kind === k)), shown = (hits ?? []).filter((h) => kind === "Everything" || h.kind === kind);
  return (
    <section>
      <form className="surface mb-3.5 flex flex-wrap gap-2 p-4" onSubmit={(e) => { e.preventDefault(); void run(); }}><input type="search" autoFocus aria-label="Find money" placeholder="Name, amount, transaction ID, number or note" value={q} onChange={(e) => setQ(e.target.value)} className="field min-h-12 !w-auto min-w-0 flex-1 basis-64 text-base" /><button className="ctl ctl-solid focus-ring min-h-12 px-6 text-[15px] font-bold" disabled={busy || !q.trim()}>{busy ? "Looking" : "Look up"}</button></form>
      {hits === null ? <p className="text-[15px] text-ink-soft">It searches the cashbook, invoices, bills, requests and loans, in every month.</p> : !hits.length ? <p className="surface p-5 text-[15px] text-ink-soft">Nothing matched. Try part of the name, or only the amount.</p> : <>
        <div className="mb-3 flex flex-wrap items-center gap-2">{kinds.length > 2 && kinds.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("tab-btn focus-ring", kind === k && "hero-ink")}>{k}</button>)}<button type="button" className="tab-btn focus-ring ml-auto" onClick={() => download("money-found.csv", csv([["Where", "Date", "Number", "Who", "Amount UGX", "Detail", "Status"], ...shown.map((h) => [h.kind, h.date, h.number, h.who, h.amount, h.detail, h.status])]))}>Export</button></div>
        <ul className="surface divide-y divide-rule overflow-hidden !p-0">{shown.map((h) => <li key={h.key}><Link to={h.to} className="focus-ring flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3.5 hover:bg-paper-sunken md:px-5"><span className="min-w-0 flex-1 basis-60"><b className="block text-[15px]">{h.who}</b><span className="block text-sm text-ink-soft">{[dayLabel(h.date), h.number, h.detail].filter(Boolean).join(", ")}</span></span><StatusChip value={h.status || h.kind} tone="neutral" /><span className={cn("num min-w-24 text-right font-extrabold", h.amount > 0 && h.kind === "Cashbook" && "money-in")}>{h.kind === "Cashbook" ? (h.amount > 0 ? "+" : "-") : ""}{Math.abs(h.amount).toLocaleString("en-GB")}</span></Link></li>)}</ul></>}
    </section>
  );
}
