import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader, SectionHeading, StatusChip, SearchInput, SelectFilter, FilterBar } from "@/components/system";
import AccountsPanel from "@/components/system/AccountsPanel";
import ClientPayPanel from "@/components/system/ClientPayPanel";
import PortalAccessPanel from "@/components/residents/PortalAccessPanel";
import { useIsMobile } from "@/hooks/use-mobile";
import { ItemRow, Pane } from "@/components/phone/PhonePages";
import { useMyRoles } from "@/hooks/useMyRoles";
import { logoUrls, initials } from "@/lib/logo";
import { ChevronRight, LayoutGrid, Rows3, CalendarClock, Camera, Clapperboard, UserRound, Wallet } from "lucide-react";
import { clientTone } from "@/lib/contractLifecycle";
import ClientLifecycleSwitch from "@/components/residents/ClientLifecycleSwitch";
import { isProspect, NOT_SIGNED } from "@/lib/plans";
import AddResidentDialog from "@/components/residents/AddResidentDialog";

export type ResidentRecord = {
  id: string;
  name: string;
  territory: string | null;
  since: string | null;
  status: string | null;
  email: string | null;
  user_id: string | null;
  avatar_url: string | null;
  contact_user_id: string | null;
  handler_user_id: string | null;
  notes: string | null;
  onboarding_status?: string | null;
  archived_at?: string | null;
};

const VIEW_KEY = "site99:residents-view-2";

type Summary = {
  handler: string | null;
  endsOn: string | null;
  accounts: number;
  moving: number;
  nextShoot: string | null;
  owed: number;
  contract: boolean;
};

const LIVE = new Set(["Idea", "Approved", "Crewed", "Scheduled", "Shooting", "Editing", "Review", "Handover"]);
const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const daysLeft = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);

export default function ResidentsHub() {
  const { userId, canSeeFinance, has } = useMyRoles();
  const phone = useIsMobile();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ResidentRecord[]>([]);
  const [logos, setLogos] = useState<Record<string, string>>({});
  const [sum, setSum] = useState<Record<string, Summary>>({});
  const [tab, setTab] = useState<"clients" | "accounts" | "lifecycle">("clients");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [view, setView] = useState<"cards" | "list">(
    () => (localStorage.getItem(VIEW_KEY) === "cards" ? "cards" : "list")
  );

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  useEffect(() => {
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [{ data: res }, { data: acc }, { data: content }, { data: contracts }, { data: team }, { data: shoots }, { data: inv }] = await Promise.all([
        supabase.from("residents").select("id,name,territory,since,status,email,user_id,avatar_url,contact_user_id,handler_user_id,notes,onboarding_status,archived_at").order("name"),
        supabase.from("client_accounts").select("resident_id, active"),
        supabase.from("content_items").select("resident_id, stage"),
        supabase.from("resident_contracts").select("resident_id, status, ends_on"),
        supabase.from("team_members").select("user_id, display_name, email"),
        supabase.from("shoot_days").select("resident_id, shoot_date").gte("shoot_date", today).order("shoot_date"),
        canSeeFinance
          ? supabase.from("invoices").select("resident_id, total_ugx, amount_paid_ugx, status")
          : Promise.resolve({ data: [] as unknown[] }),
      ]);
      const people = (res as unknown as ResidentRecord[]) ?? [];
      setRows(people);
      logoUrls(people.map((p) => ({ id: p.id, avatar_url: p.avatar_url }))).then(setLogos);

      const names = new Map(((team as { user_id: string; display_name: string | null; email: string }[]) ?? []).map((m) => [m.user_id, m.display_name || m.email]));
      const s: Record<string, Summary> = {};
      people.forEach((p) => {
        s[p.id] = { handler: p.handler_user_id ? names.get(p.handler_user_id) ?? null : null, endsOn: null, accounts: 0, moving: 0, nextShoot: null, owed: 0, contract: false };
      });
      ((acc as { resident_id: string; active: boolean }[]) ?? []).forEach((r) => {
        if (r.active && s[r.resident_id]) s[r.resident_id].accounts++;
      });
      ((content as { resident_id: string | null; stage: string }[]) ?? []).forEach((r) => {
        if (r.resident_id && s[r.resident_id] && LIVE.has(r.stage)) s[r.resident_id].moving++;
      });
      ((contracts as { resident_id: string; status: string; ends_on: string | null }[]) ?? []).forEach((r) => {
        const x = s[r.resident_id];
        if (!x || !(r.status === "active" || r.status === "renewal_due")) return;
        x.contract = true;
        if (r.ends_on && (!x.endsOn || r.ends_on > x.endsOn)) x.endsOn = r.ends_on;
      });
      ((shoots as { resident_id: string | null; shoot_date: string | null }[]) ?? []).forEach((r) => {
        if (r.resident_id && s[r.resident_id] && !s[r.resident_id].nextShoot && r.shoot_date) s[r.resident_id].nextShoot = r.shoot_date;
      });
      ((inv as { resident_id: string | null; total_ugx: number | null; amount_paid_ugx: number | null; status: string }[]) ?? []).forEach((r) => {
        if (!r.resident_id || !s[r.resident_id] || r.status === "cancelled" || r.status === "void" || r.status === "draft") return;
        s[r.resident_id].owed += Math.max(0, (r.total_ugx ?? 0) - (r.amount_paid_ugx ?? 0));
      });
      setSum(s);
      setLoading(false);
    })();
  }, [canSeeFinance]);

  const statuses = useMemo(
    () => Array.from(new Set(rows.map((r) => r.status).filter(Boolean) as string[])).sort(),
    [rows]
  );

  const list = useMemo(
    () =>
      rows.filter((r) => {
        if (!showArchived && r.archived_at) return false;
        if (showArchived && !r.archived_at) return false;
        if (!showArchived && status === "__onboarding") { if (r.status !== "Onboarding" && r.onboarding_status !== "in_progress") return false; }
        else if (!showArchived && status === "all" && isProspect(r) && !q.trim()) return false;
        else if (!showArchived && status !== "all" && (r.status ?? "") !== status) return false;
        if (!q.trim()) return true;
        return `${r.name} ${r.territory ?? ""} ${r.email ?? ""}`.toLowerCase().includes(q.trim().toLowerCase());
      }),
    [rows, q, status, showArchived]
  );

  const mine = (r: ResidentRecord) => r.contact_user_id === userId || r.handler_user_id === userId;
  const prospects = rows.filter((r) => !r.archived_at && isProspect(r)).length, signed = rows.filter((r) => !isProspect(r)).length;
  const activeCount = rows.filter((r) => !r.archived_at && r.status === "Active").length;

  const tabs = [
    { key: "clients", label: "Clients" },
    { key: "accounts", label: "Accounts & handlers" },
    ...(has("founder", "admin") ? [{ key: "lifecycle", label: "Lifecycle" }] : []),
  ] as const;

  return (
    <AppShell eyebrow="Residents">
      <Seo title="Residents · Site 99" description="Every resident we work with, in full." path="/app/residents" noindex />
      <PageHeader
        eyebrow="Clients"
        title="Residents."
        lede={`${activeCount} active ${activeCount === 1 ? "client" : "clients"}, ${signed} in total${prospects ? `, and ${prospects} not signed yet` : ""}. Open one for the full record.`}
        actions={has("admin", "founder", "managing_director", "operations_manager", "communications", "client_relations") ? <AddResidentDialog /> : undefined}
      />

      <div className="no-scrollbar mb-5 flex max-w-full gap-2 overflow-x-auto p-0.5" role="tablist" aria-label="Residents">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key as typeof tab)} className={`tab-btn focus-ring ${tab === t.key ? "hero-ink" : ""}`}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-ink-soft">Loading…</p>
      ) : tab === "accounts" ? (
        <>
          <PortalAccessPanel index="00" />
          <div className="mt-14"><AccountsPanel showNames index="01" /></div>
          {canSeeFinance && (
            <div className="mt-14">
              <ClientPayPanel />
            </div>
          )}
        </>
      ) : tab === "lifecycle" ? (
        <ClientLifecycleSwitch canSwitch={has("founder", "admin")} />
      ) : (
        <div>
          <FilterBar>
            <SearchInput value={q} onChange={setQ} placeholder="Search a client" />
            {!showArchived && (
              <SelectFilter
                label="Status"
                value={status}
                onChange={setStatus}
                options={[{ value: "all", label: "All statuses" }, { value: "__onboarding", label: "Being onboarded" }, ...statuses.map((s) => ({ value: s, label: s }))]}
              />
            )}
            <button type="button" onClick={() => { setShowArchived(false); setStatus(status === "__onboarding" ? "all" : "__onboarding"); }} aria-pressed={status === "__onboarding" && !showArchived} className={`tab-btn focus-ring ${status === "__onboarding" && !showArchived ? "!border-signal bg-signal/5" : ""}`}>Being onboarded</button>
            {prospects > 0 && <button type="button" onClick={() => { setShowArchived(false); setStatus(status === NOT_SIGNED ? "all" : NOT_SIGNED); }} aria-pressed={status === NOT_SIGNED && !showArchived} className={`tab-btn focus-ring ${status === NOT_SIGNED && !showArchived ? "!border-signal bg-signal/5" : ""}`}>{NOT_SIGNED}</button>}
            <button type="button" onClick={() => setShowArchived((v) => !v)} aria-pressed={showArchived} className={`tab-btn focus-ring ${showArchived ? "!border-signal bg-signal/5" : ""}`}>Archived</button>
            <button type="button" onClick={() => setView(view === "cards" ? "list" : "cards")} className="tab-btn focus-ring ml-auto max-md:!hidden">{view === "cards" ? <Rows3 className="h-4 w-4" aria-hidden /> : <LayoutGrid className="h-4 w-4" aria-hidden />}{view === "cards" ? "See a list" : "See cards"}</button>
          </FilterBar>

          {list.length === 0 ? (
            <p className="mt-4 text-sm text-ink-soft">Nothing matches that.</p>
          ) : phone ? (
            <Pane>
              {list.map((r, n) => {
                const x = sum[r.id];
                const left = x?.endsOn ? daysLeft(x.endsOn) : null;
                return (
                  <ItemRow
                    key={r.id}
                    to={`/app/residents/${r.id}`}
                    lead={logos[r.id] ? <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper-sunken"><img src={logos[r.id]} alt="" className="h-full w-full object-contain" /></span> : <span aria-hidden className={`round ball ${["ball-3", "ball-1", "ball-2", ""][n % 4]} grid h-12 w-12 shrink-0 place-items-center rounded-full text-[15px] font-extrabold text-white`}>{initials(r.name)}</span>}
                    title={r.name}
                    sub={[x?.handler ? `With ${x.handler}` : "No handler", x?.moving ? `${x.moving} ${x.moving === 1 ? "post" : "posts"} being made` : null].filter(Boolean).join(", ")}
                    tags={[
                      ...(r.status ? [{ value: r.status, tone: clientTone(r.status) }] : []),
                      ...(!x?.contract ? [{ value: "No contract", tone: "amber" as const }] : left !== null && left <= 30 ? [{ value: left < 0 ? "Contract ended" : `Ends in ${left} ${left === 1 ? "day" : "days"}`, tone: "amber" as const }] : []),
                      ...(canSeeFinance && x?.owed ? [{ value: `Owes ${x.owed.toLocaleString("en-UG")}`, tone: "stop" as const }] : []),
                    ]}
                  />
                );
              })}
            </Pane>
          ) : view === "cards" ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
              {list.map((r) => {
                const x = sum[r.id];
                const left = x?.endsOn ? daysLeft(x.endsOn) : null;
                return (
                  <Link
                    key={r.id}
                    to={`/app/residents/${r.id}`}
                    className="press surface rounded-2xl p-5 focus-ring hover:bg-paper-raised flex flex-col gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="h-12 w-12 rounded-xl surface-sunken overflow-hidden flex items-center justify-center shrink-0">
                        {logos[r.id] ? (
                          <img src={logos[r.id]} alt={`${r.name} logo`} className="h-full w-full object-contain" />
                        ) : (
                          <span className="display text-sm text-ink-soft">{initials(r.name)}</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="display text-base block truncate">{r.name}</span>
                        {r.territory && <span className="text-xs text-ink-faint block truncate">{r.territory}</span>}
                      </span>
                      <ChevronRight className="h-4 w-4 text-ink-faint" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {r.status && <StatusChip value={r.status} tone={clientTone(r.status)} />}
                      {mine(r) && <StatusChip value="yours" tone="violet" />}
                      {r.archived_at && <StatusChip value="archived" tone="neutral" />}
                      {!x?.contract && <StatusChip value="no contract" tone="neutral" />}
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] text-ink-soft">
                      <div className="flex items-center gap-1.5 min-w-0"><UserRound className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{x?.handler ?? "no handler"}</span></div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                        <span className={`truncate num ${left !== null && left <= 30 ? "text-signal font-semibold" : ""}`}>
                          {x?.endsOn ? `ends ${fmt(x.endsOn)} · ${left! < 0 ? "ended" : `${left}d`}` : "no end date"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5"><Clapperboard className="h-3.5 w-3.5 shrink-0" /><span className="num">{x?.moving ?? 0} in motion · {x?.accounts ?? 0} accounts</span></div>
                      <div className="flex items-center gap-1.5 min-w-0"><Camera className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{x?.nextShoot ? `shoot ${fmt(x.nextShoot)}` : "no shoot booked"}</span></div>
                      {canSeeFinance && (
                        <div className="col-span-2 flex items-center gap-1.5">
                          <Wallet className="h-3.5 w-3.5 shrink-0" />
                          <span className={`num ${x?.owed ? "text-signal font-semibold" : ""}`}>{x?.owed ? `UGX ${x.owed.toLocaleString()} owed` : "nothing owed"}</span>
                        </div>
                      )}
                    </dl>
                  </Link>
                );
              })}
            </div>
          ) : (
            <ul className="surface mt-4 divide-y divide-rule overflow-hidden">
              {list.map((r, n) => {
                const x = sum[r.id];
                const left = x?.endsOn ? daysLeft(x.endsOn) : null;
                const facts = [r.territory, `${x?.moving ?? 0} in motion`, `${x?.accounts ?? 0} ${x?.accounts === 1 ? "account" : "accounts"}`, x?.handler ? `handled by ${x.handler}` : "no handler"].filter(Boolean).join(", ");
                return (
                  <li key={r.id}>
                    <Link to={`/app/residents/${r.id}`} className="press flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 focus-ring hover:bg-paper-sunken/60 md:px-5">
                      {logos[r.id] ? (
                        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center overflow-hidden rounded-lg bg-paper-sunken"><img src={logos[r.id]} alt="" className="h-full w-full object-contain" /></span>
                      ) : (
                        <span aria-hidden className={`round ball ${["ball-3", "ball-1", "ball-2", ""][n % 4]} grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full text-sm font-extrabold text-white`}>{initials(r.name)}</span>
                      )}
                      <span className="min-w-0 flex-1 basis-48">
                        <span className="block truncate text-[15px] font-bold text-ink">{r.name}</span>
                        <span className="block truncate text-sm text-ink-soft">{facts}</span>
                      </span>
                      {mine(r) && <StatusChip value="yours" tone="violet" />}
                      {!x?.contract && <StatusChip value="no contract" tone="amber" />}
                      {r.status && <StatusChip value={r.status} tone={clientTone(r.status)} />}
                      <span className="num text-sm font-semibold text-ink">{canSeeFinance && x?.owed ? `${x.owed.toLocaleString()} owed` : left !== null ? `${left < 0 ? "ended" : "ends"} ${fmt(x.endsOn as string)}` : ""}</span>
                      <span className="hidden min-h-11 items-center rounded-lg border border-rule bg-paper-sunken px-3.5 text-sm font-bold text-ink md:inline-flex">Open record</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </AppShell>
  );
}
