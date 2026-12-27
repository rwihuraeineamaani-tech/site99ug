import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PhoneButton, PhoneChips, PhoneEmpty, PhoneHeading, PhoneTag, ugx } from "@/components/phone/kit";
import type { Opportunity, SalesFollowup } from "@/lib/sales";
import { daysLate } from "@/lib/phoneDeals";
import { dealForLead, followList, nextMorning, renewalList, whenGroup, type Lead, type RenewalRow } from "@/lib/salesPages";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Kampala" });
const link = "focus-ring inline-flex min-h-12 items-center justify-center rounded-lg border border-rule-strong bg-paper-raised px-4 text-base font-bold text-ink";
type Common = { userId: string | null; deals: Opportunity[]; openDeal: (id: string) => void; reload: () => Promise<void> };

/** Opens a deal from something we already know, so nobody retypes it. */
async function startDeal(userId: string | null, d: Record<string, unknown>): Promise<string | null> {
  if (!userId) return null;
  const { data, error } = await supabase
    .from("sales_opportunities")
    .insert({ value_ugx: 0, probability: 10, owner_user_id: userId, next_action_at: nextMorning(), ...d } as never)
    .select("id")
    .single();
  if (error || !data) {
    toast.error(error?.message ?? "Could not start the deal.");
    return null;
  }
  return (data as { id: string }).id;
}

/** People who wrote through the website, and what became of each one. */
export function LeadsPage({ userId, deals, openDeal, reload }: Common) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [show, setShow] = useState<"new" | "deal" | "all">("new");
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setFailed(false);
    const { data, error } = await supabase.from("access_requests").select("*").order("created_at", { ascending: false });
    if (error) return setFailed(true);
    setLeads((data as Lead[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (failed) return <PhoneEmpty>Leads did not load. <button type="button" className="font-bold underline" onClick={load}>Try again</button></PhoneEmpty>;
  if (!leads) return <div className="surface h-40 animate-pulse" />;
  const all = leads.map((l) => ({ l, deal: dealForLead(l, deals) }));
  const waiting = all.filter((x) => !x.deal), done = all.filter((x) => x.deal);
  const list = show === "new" ? waiting : show === "deal" ? done : all;
  const start = async (l: Lead) => {
    setBusy(l.id);
    const id = await startDeal(userId, { journey: "new_client", organisation_name: l.brand.trim() || l.name, contact_name: l.name, contact_email: l.email, source: "Website", next_action: `Reply to ${l.name}`, notes: [l.brief, l.territory && `Where: ${l.territory}`].filter(Boolean).join("\n") });
    if (id) { await reload(); toast.success("Deal started. Reply to them next."); openDeal(id); }
    setBusy("");
  };
  return (
    <div>
      <PhoneChips<"new" | "deal" | "all"> label="Show" value={show} onChange={setShow} options={[{ value: "new", label: `Waiting ${waiting.length}` }, { value: "deal", label: `Has a deal ${done.length}` }, { value: "all", label: `All ${all.length}` }]} />
      {list.length ? (
        <ul className="mt-2 grid gap-2.5 md:grid-cols-2">
          {list.map(({ l, deal }) => {
            const waited = daysLate(l.created_at);
            return (
              <li key={l.id} className="surface flex flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h3 className="text-lg font-bold leading-tight text-ink">{l.brand}</h3><p className="text-sm text-ink-soft">{l.name}{l.territory ? `, ${l.territory}` : ""}</p></div>
                  {deal ? <PhoneTag tone="ok">Has a deal</PhoneTag> : <PhoneTag tone={waited > 0 ? "late" : "warn"}>{waited > 0 ? `Waiting ${waited} ${waited === 1 ? "day" : "days"}` : "New today"}</PhoneTag>}
                </div>
                <p className="mt-3 flex-1 whitespace-pre-line break-words text-base text-ink">{l.brief || "No message."}</p>
                <p className="mt-2 text-sm text-ink-soft">Sent {day(l.created_at)}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a className={link} href={`mailto:${l.email}?subject=${encodeURIComponent("Your message to Site 99")}`}>Email them</a>
                  {deal ? <PhoneButton look="ink" onClick={() => openDeal(deal.id)}>Open the deal</PhoneButton> : <PhoneButton look="red" disabled={!!busy} onClick={() => start(l)}>{busy === l.id ? "Starting…" : "Start a deal"}</PhoneButton>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <PhoneEmpty>{show === "new" ? "Every lead has a deal." : "No leads here."}</PhoneEmpty>}
    </div>
  );
}

/** Every next step, late ones first. */
export function FollowupsPage({ userId, deals, followups, openDeal, reload, ownerName }: Common & { followups: SalesFollowup[]; ownerName: (id: string) => string }) {
  const [who, setWho] = useState<"all" | "mine">("all");
  const all = followList(deals, followups), mine = all.filter((x) => x.ownerId === userId), list = who === "mine" ? mine : all;
  const done = async (f: SalesFollowup) => {
    const { data, error } = await supabase.from("sales_followups").update({ status: "done", completed_at: new Date().toISOString() }).eq("id", f.id).select("id");
    if (error || !data?.length) return toast.error(error?.message ?? "That did not save.");
    toast.success("Done.");
    await reload();
  };
  return (
    <div>
      <PhoneChips<"all" | "mine"> label="Whose" value={who} onChange={setWho} options={[{ value: "all", label: `Everyone ${all.length}` }, { value: "mine", label: `Mine ${mine.length}` }]} />
      {(["Late", "Today", "Coming up"] as const).map((g) => {
        const rows = list.filter((x) => whenGroup(x.at) === g);
        return rows.length ? (
          <section key={g}>
            <PhoneHeading hint={String(rows.length)}>{g}</PhoneHeading>
            <ul className="surface divide-y divide-rule px-4">
              {rows.map((x) => (
                <li key={x.key} className="flex items-center gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold leading-snug text-ink">{x.what}</p>
                    <p className="text-sm text-ink-soft">{x.who}, {ownerName(x.ownerId)}</p>
                    <p className={`text-sm font-semibold ${g === "Late" ? "text-signal" : "text-ink-soft"}`}>{g === "Late" ? `${daysLate(x.at)} ${daysLate(x.at) === 1 ? "day" : "days"} late` : day(x.at)}</p>
                  </div>
                  {x.followup && <PhoneButton onClick={() => done(x.followup as SalesFollowup)}>Done</PhoneButton>}
                  <PhoneButton look={x.followup ? "soft" : "ink"} aria-label={`Open ${x.who}`} onClick={() => openDeal(x.dealId)}>Open</PhoneButton>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {!list.length && <PhoneEmpty>Nothing to follow up.</PhoneEmpty>}
    </div>
  );
}

/** Contracts close to their end, so nobody loses a client by forgetting. */
export function RenewalsPage({ userId, deals, openDeal, reload, clientName }: Common & { clientName: (id: string) => string }) {
  const [rows, setRows] = useState<RenewalRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setFailed(false);
    const { data, error } = await supabase.from("resident_contracts").select("id, resident_id, title, ends_on, status, monthly_retainer_ugx, value_ugx, renewed_from_id");
    if (error) return setFailed(true);
    setRows((data as RenewalRow[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (failed) return <PhoneEmpty>Renewals did not load. <button type="button" className="font-bold underline" onClick={load}>Try again</button></PhoneEmpty>;
  if (!rows) return <div className="surface h-40 animate-pulse" />;
  const list = renewalList(rows, new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" }));
  const start = async (r: (typeof list)[number]) => {
    setBusy(r.id);
    const id = await startDeal(userId, { journey: "existing_growth", organisation_name: clientName(r.resident_id), resident_id: r.resident_id, source: "Renewal", service: r.title, value_ugx: r.value_ugx ?? 0, probability: 50, next_action: "Talk about renewing", expected_close: r.left > 0 ? r.ends_on : null });
    if (id) { await reload(); toast.success("Renewal deal started."); openDeal(id); }
    setBusy("");
  };
  if (!list.length) return <PhoneEmpty>No contract ends within 60 days.</PhoneEmpty>;
  return (
    <ul className="grid gap-2.5 md:grid-cols-2">
      {list.map((r) => {
        const deal = deals.find((o) => o.status === "open" && o.resident_id === r.resident_id && o.journey === "existing_growth");
        return (
          <li key={r.id} className="surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><h3 className="text-lg font-bold leading-tight text-ink">{clientName(r.resident_id)}</h3><p className="text-sm text-ink-soft">{r.title}</p></div>
              <PhoneTag tone={r.left <= 14 ? "late" : "warn"}>{r.left < 0 ? `Ended ${-r.left} days ago` : r.left === 0 ? "Ends today" : `Ends in ${r.left} ${r.left === 1 ? "day" : "days"}`}</PhoneTag>
            </div>
            <p className="num mt-3 text-base font-semibold text-ink">{r.monthly_retainer_ugx ? `UGX ${ugx(r.monthly_retainer_ugx)} a month` : "No monthly price"}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link className={link} to="/app/legal/contracts">See contract</Link>
              {deal ? <PhoneButton look="ink" onClick={() => openDeal(deal.id)}>Open the deal</PhoneButton> : <PhoneButton look="red" disabled={!!busy} onClick={() => start(r)}>{busy === r.id ? "Starting…" : "Start renewal"}</PhoneButton>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
