import { ClientPlans } from "@/pages/app/Plans";
import SignedButton from "@/components/residents/SignedButton";
import NoContractButton from "@/components/residents/NoContractButton";
import { useCanPerform } from "@/hooks/useCanPerform";
import { PerformanceTab } from "@/pages/app/Performance";
import { useCanPlan } from "@/hooks/usePlans";
import { isProspect } from "@/lib/plans";
import { showStored } from "@/lib/files";
import { readable } from "@/lib/heic";
import { Who } from "@/components/people/Who";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import CalendarSheet from "@/components/content/CalendarSheet";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { ShellName } from "@/components/phone/PhonePages";
import { PageHeader, SectionHeading, StatusChip } from "@/components/system";
import AccountsPanel from "@/components/system/AccountsPanel";
import PortalAccessPanel from "@/components/residents/PortalAccessPanel";
import ActivateClientButton from "@/components/residents/ActivateClientButton";
import ClientReports from "@/components/clientspace/ClientReports";
import ClientFiles from "@/components/clientspace/ClientFiles";
import OnboardingPanel from "@/components/residents/OnboardingPanel";
import ClientPayPanel from "@/components/system/ClientPayPanel";
import { Button } from "@/components/ui/button";
import { useMyRoles } from "@/hooks/useMyRoles";
import { refCode, STAGE_NOTE, type Stage } from "@/lib/contentFlow";
import { ArrowLeft, FileText, MessageCircle, Target } from "lucide-react";
import BrandGuidelines from "@/components/residents/BrandGuidelines";
import MoneyPanel from "@/components/residents/MoneyPanel";
import WebsitePanel from "@/components/residents/WebsitePanel";
import { logoUrl, initials } from "@/lib/logo";
import { INVOICE_STATUS_LABEL, INVOICE_TONE, outstanding, type Invoice } from "@/lib/invoices";
import { CONTRACT_LABEL, CONTRACT_TONE, RENEWABLE, loadContractMoney, startRenewal, type ContractMoney } from "@/lib/contractLifecycle";
import AddPreviousContract from "@/components/legal/AddPreviousContract";
import ContractDetail, { APPROVAL_LABEL, APPROVAL_TONE } from "@/components/legal/ContractDetail";
import type { ResidentRecord } from "./Residents";
import ResidentActions from "@/components/residents/ResidentActions";
import RelationsPanel from "@/components/residents/RelationsPanel";
import ClientViewControl from "@/components/residents/ClientViewControl";
import ClientCalendar from "@/components/portal/ClientCalendar";
import { Switch } from "@/components/ui/switch";

type Member = { user_id: string; display_name: string | null; email: string; title: string | null };
type Item = {
  id: string;
  ref_no: number;
  title: string;
  content_type: string;
  stage: string;
  created_at: string;
  posted_at: string | null;
  posted_links: string[] | null;
  shoot_at: string | null;
};
type Day = { id: string; status: string; shoot_date: string | null; location: string | null; call_time: string | null };
type Contract = {
  id: string;
  resident_id: string;
  title: string;
  file_path: string | null;
  starts_on: string | null;
  ends_on: string | null;
  value_ugx: number | null;
  monthly_retainer_ugx?: number | null;
  months?: number | null;
  approval_state?: string;
  status: string;
  notes: string | null;
  created_at: string;
  renewed_from_id?: string | null;
};
type OnboardingStep = { id: string; step_key: string; title: string; department: string; owner_user_id: string | null; status: string; due_on: string | null; note: string | null };

const RECORD_TABS = ["overview", "performance", "plans", "content calendar", "client view", "reports", "brand files", "onboarding", "content", "shoot days", "money", "contracts", "relations", "notes"] as const;
type RecordTab = (typeof RECORD_TABS)[number];

const LIVE_STAGES = ["Idea", "Approved", "Crewed", "Scheduled", "Shooting", "Editing", "Review", "Handover"];
const field = "field text-sm";
const ugx = (n: number | null) => (n === null ? "—" : `UGX ${n.toLocaleString()}`);
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");


export default function ResidentRecordPage() {
  const { id = "" } = useParams();
  const { isLeadership, canSeeFinance, has, userId } = useMyRoles();
  const canManageContracts = isLeadership || canSeeFinance || has("legal");
  const isAdmin = has("admin");
  const hasSiteRole = has("site_editor");

  const canPlan = useCanPlan(), canPerform = useCanPerform();
  const [noContract, setNoContract] = useState(false);
  const loadFlag = () => void supabase.from("residents").select("no_contract" as never).eq("id", id).maybeSingle().then(({ data }) => setNoContract(!!(data as { no_contract?: boolean } | null)?.no_contract));
  useEffect(() => { if (canPerform) loadFlag(); }, [id, canPerform]); // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useSearchParams();
  const tab = RECORD_TABS.find((t) => t === query.get("tab")?.replace("-", " ")) ?? "overview";
  const setTab = (t: RecordTab) => setQuery(t === "overview" ? {} : { tab: t.replace(" ", "-") }, { replace: true });
  const [resident, setResident] = useState<ResidentRecord | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [days, setDays] = useState<Day[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [money, setMoney] = useState<ContractMoney[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [onboarding, setOnboarding] = useState<OnboardingStep[]>([]);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const [logo, setLogo] = useState<string | null>(null);
  const [approves, setApproves] = useState(false);
  const canSetApproval = isLeadership || isAdmin;
  const toggleApproval = async (v: boolean) => {
    setApproves(v);
    const { error } = await supabase.from("residents").update({ client_approves_content: v } as never).eq("id", id);
    if (error) { setApproves(!v); return toast.error(error.message); }
    toast.success(v ? "The client will now approve posts." : "The team signs posts off again.");
  };
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    const [{ data: res }, { data: team }, { data: content }, { data: sd }, { data: cts }, { data: inv }, { data: onboardingRows }] = await Promise.all([
      supabase.from("residents").select("id,name,territory,since,status,email,user_id,avatar_url,contact_user_id,handler_user_id,notes,onboarding_status,archived_at,client_approves_content").eq("id", id),
      supabase.from("team_members").select("user_id, display_name, email, title"),
      supabase
        .from("content_items")
        .select("id, ref_no, title, content_type, stage, created_at, posted_at, posted_links, shoot_at")
        .eq("resident_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("shoot_days")
        .select("id, status, shoot_date, location, call_time")
        .eq("resident_id", id)
        .order("shoot_date", { ascending: false }),
      supabase.from("resident_contracts").select("*").eq("resident_id", id).order("created_at", { ascending: false }),
      supabase.from("invoices").select("*").eq("resident_id", id).order("issue_date", { ascending: false }),
      supabase.from("resident_onboarding_steps").select("*").eq("resident_id", id).order("created_at"),
    ]);
    const r = ((res as unknown as ResidentRecord[]) ?? []).find((x) => x.id === id) ?? null;
    setResident(r);
    setApproves(!!(r as unknown as { client_approves_content?: boolean } | null)?.client_approves_content);
    setLogo(await logoUrl(r?.avatar_url ?? null));
    setNotes(r?.notes ?? "");
    setMembers((team as unknown as Member[]) ?? []);
    setItems((content as unknown as Item[]) ?? []);
    setDays((sd as unknown as Day[]) ?? []);
    setContracts((cts as unknown as Contract[]) ?? []);
    setMoney(await loadContractMoney(id));
    setInvoices((inv as Invoice[]) ?? []);
    setOnboarding((onboardingRows as OnboardingStep[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const nameOf = (uid: string | null) => {
    if (!uid) return "Nobody yet";
    const m = members.find((x) => x.user_id === uid);
    return m?.display_name || m?.email || "Unknown";
  };

  const live = useMemo(() => items.filter((i) => LIVE_STAGES.includes(i.stage)), [items]);
  const archive = useMemo(() => items.filter((i) => !LIVE_STAGES.includes(i.stage)), [items]);
  const active = contracts.filter((c) => c.status === "active" || c.status === "renewal_due");
  const past = contracts.filter((c) => !(c.status === "active" || c.status === "renewal_due"));

  const saveNotes = async () => {
    setSavingNotes(true);
    const { error } = await supabase.rpc("set_resident_notes", { _resident_id: id, _notes: notes });
    setSavingNotes(false);
    if (error) return toast.error(error.message);
    toast.success("Notes saved");
  };

  const uploadLogo = async (f: File) => {
    setBusy(true);
    const clean = f.name.replace(/[^\w.\-]+/g, "-");
    const path = `${id}/${crypto.randomUUID()}-${clean}`;
    const { error: upErr } = await supabase.storage.from("client-logos").upload(path, f);
    if (upErr) {
      setBusy(false);
      return toast.error(upErr.message);
    }
    const { error } = await supabase.rpc("set_resident_logo", { _resident_id: id, _path: path });
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (error) return toast.error(error.message);
    toast.success("Logo updated.");
    load();
  };

  const openFile = async (c: Contract) => {
    if (!c.file_path) return toast.error("No file was attached to this one.");
    showStored("resident-contracts", c.file_path, c.title);
  };

  const renew = async (c: Contract) => {
    const { error } = await startRenewal(c);
    if (error) return toast.error(error.message);
    toast.success("Renewal draft created. Mark it Signed in Legal once the client signs.");
    load();
  };

  const contractRow = (c: Contract) => {
    const m = money.find((x) => x.contract_id === c.id);
    const hasRenewal = contracts.some((x) => x.renewed_from_id === c.id && x.status !== "cancelled");
    return (
      <li key={c.id} className="px-5 py-4 flex items-center gap-3 flex-wrap">
        <FileText className="h-4 w-4 text-ink-faint" />
        <button className="text-sm font-semibold underline underline-offset-2 focus-ring rounded" onClick={() => setDetailId(c.id)}>
          {c.title}
        </button>
        <StatusChip value={CONTRACT_LABEL[c.status] ?? c.status} tone={CONTRACT_TONE[c.status] ?? "neutral"} />
        {c.approval_state && c.approval_state !== "approved" && (
          <StatusChip value={APPROVAL_LABEL[c.approval_state] ?? c.approval_state} tone={APPROVAL_TONE[c.approval_state] ?? "neutral"} />
        )}
        <span className="text-[11px] text-ink-faint num">
          {day(c.starts_on)} to {c.ends_on ? day(c.ends_on) : "open"}
        </span>
        <span className="num text-sm ml-auto text-right">
          {ugx(c.value_ugx)}
          {c.monthly_retainer_ugx ? <span className="block text-[11px] text-ink-faint">{ugx(c.monthly_retainer_ugx)} a month x {c.months ?? 1}</span> : null}
        </span>
        {m && (
          <span className="w-full text-[11px] text-ink-soft num flex flex-wrap gap-x-4">
            <span>Invoiced {ugx(m.invoiced_ugx)}</span>
            <span>Paid {ugx(m.paid_ugx)}</span>
            <span className={m.outstanding_ugx > 0 ? "text-signal font-semibold" : ""}>Still owed {ugx(m.outstanding_ugx)}</span>
          </span>
        )}
        {canManageContracts && RENEWABLE.has(c.status) && !hasRenewal && (
          <Button size="sm" variant="soft" onClick={() => renew(c)}>
            Start renewal
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setDetailId(c.id)}>
          Open
        </Button>
        {canManageContracts && c.file_path && (
          <Button size="sm" variant="ghost" onClick={() => openFile(c)}>
            Signed copy
          </Button>
        )}
      </li>
    );
  };


  return (
    <AppShell eyebrow="Residents">
      <Seo
        title={`${resident?.name ?? "Resident"} · Site 99`}
        description="Everything on one resident."
        path={`/app/residents/${id}`}
        noindex
      />
      <Link to="/app/residents" className="press inline-flex items-center gap-2 text-sm text-ink-soft focus-ring mb-4 max-md:hidden">
        <ArrowLeft className="h-3.5 w-3.5" /> All residents
      </Link>

      {loading ? (
        <p className="text-sm text-ink-soft">Loading…</p>
      ) : !resident ? (
        <p className="text-sm text-ink-soft">That resident isn't here.</p>
      ) : (
        <>
          <PageHeader
            eyebrow={resident.territory ?? "Resident"}
            title={`${resident.name}.`}
            lede={isProspect(resident) ? `Not signed yet, ${items.length} ${items.length === 1 ? "idea" : "ideas"} planned.` : `With us since ${resident.since ?? "we started"}, ${items.length} pieces of content, ${active.length ? "contract active" : "no active contract"}.`}
            className="max-md:hidden"
          />
          <ShellName name={resident.name} />
          <section aria-label="Client" className="hero-ink mb-3 p-5 md:hidden">
            <div className="flex items-center gap-3.5">
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-lg font-extrabold text-[#17171b]">{logo ? <img src={logo} alt="" className="h-full w-full object-contain" /> : initials(resident.name)}</span>
              <div className="min-w-0"><h2 className="text-xl font-extrabold leading-tight tracking-tight">{resident.name}</h2><p className="text-sm">{[resident.status, resident.since && !isProspect(resident) ? `with us since ${resident.since}` : null].filter(Boolean).join(", ")}</p></div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {[["Handler", <Who key="h" id={resident.handler_user_id} name={nameOf(resident.handler_user_id)} />], ["Contact person", <Who key="c" id={resident.contact_user_id} name={nameOf(resident.contact_user_id)} />], ["Contract", active.length ? "Active" : "None active"], ["Portal", resident.user_id ? "Signed up" : "Not signed up"]].map(([k, v]) => <div key={String(k)} className="min-w-0"><dt className="text-sm opacity-80">{k}</dt><dd className="break-words text-base font-bold leading-snug">{v}</dd></div>)}
            </dl>
          </section>

          <div className="record-acts flex flex-wrap items-center gap-2 mb-5 md:mb-8 md:gap-3">
            <span className="h-16 w-16 rounded-2xl surface-sunken overflow-hidden hidden md:flex items-center justify-center shrink-0">
              {logo ? (
                <img src={logo} alt={`${resident.name} logo`} className="h-full w-full object-contain" />
              ) : (
                <span className="display text-base text-ink-soft">{initials(resident.name)}</span>
              )}
            </span>
            {isAdmin && (
              <label className="ctl press inline-flex min-h-11 cursor-pointer items-center rounded-lg px-4 text-sm font-bold focus-within:outline focus-within:outline-2">
                {logo ? "Change the logo" : "Add a logo"}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  disabled={busy}
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void readable(f).then(uploadLogo, (x: Error) => toast.error(x.message));
                  }}
                />
              </label>
            )}
            <Link to={`/app/residents/${id}/strategy`} className="focus-ring rounded-full">
              <Button size="sm" className="gap-2">
                <Target className="h-4 w-4" /> Strategy and goals
              </Button>
            </Link>
            {resident.user_id && (
              <Button
                size="sm"
                variant="outline"
                className="gap-2"
                onClick={async () => {
                  const { data, error } = await supabase.rpc("open_direct_chat", { _target_user: resident.user_id });
                  if (error) return toast.error(error.message);
                  window.location.assign(`/app/chat/${data}`);
                }}
              >
                <MessageCircle className="h-4 w-4" /> Chat
              </Button>
            )}
            {isProspect(resident) ? <SignedButton id={resident.id} name={resident.name} onDone={load} /> : <ActivateClientButton residentId={resident.id} status={resident.status} onDone={load} />}
            {canPerform && has("admin", "founder") && !isProspect(resident) && (noContract || !active.length) && <NoContractButton id={resident.id} name={resident.name} active={noContract} onDone={() => { loadFlag(); void load(); }} />}
            <ResidentActions resident={resident} members={members} canInvoices={invoices.length > 0} hasSigned={contracts.some((c) => c.status === "signed" || c.status === "active")} onChanged={load} />
          </div>


          <div className="no-scrollbar mb-6 flex max-w-full gap-2 overflow-x-auto p-0.5" role="tablist">
            {RECORD_TABS.filter((t) => (t !== "plans" || canPlan) && (t !== "performance" || canPerform)).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`tab-btn focus-ring ${tab === t ? "hero-ink" : ""}`}
              >
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          {tab === "performance" && canPerform && <PerformanceTab id={id} />}
          {tab === "plans" && canPlan && <ClientPlans id={id} />}
          {tab === "overview" && (
            <>
          <SectionHeading index="00" title="Overview" className="max-md:hidden" />
          <div className="surface rounded-2xl p-5 hidden md:grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <div className="eyebrow text-[10px] text-ink-faint">Status</div>
              <div className="mt-1">
                <StatusChip value={resident.status ?? "—"} tone={resident.status === "active" ? "teal" : "neutral"} />
              </div>
            </div>
            <div>
              <div className="eyebrow text-[10px] text-ink-faint">Contact person</div>
              <div className="mt-1"><Who id={resident.contact_user_id} name={nameOf(resident.contact_user_id)} /></div>
            </div>
            <div>
              <div className="eyebrow text-[10px] text-ink-faint">Handler</div>
              <div className="mt-1"><Who id={resident.handler_user_id} name={nameOf(resident.handler_user_id)} /></div>
            </div>
            <div>
              <div className="eyebrow text-[10px] text-ink-faint">Portal</div>
              <div className="mt-1 truncate">{resident.email ?? "no email yet"}</div>
              <div className="text-[11px] text-ink-faint">{resident.user_id ? "signed up" : "not signed up yet"}</div>
            </div>
          </div>
          <div className="mt-4 surface flex flex-wrap items-center gap-3 rounded-2xl p-4 text-sm">
            <Switch checked={approves} disabled={!canSetApproval} onCheckedChange={toggleApproval} aria-label="Client approves content" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">Client approves content: {approves ? "On" : "Off"}</div>
              <div className="text-[11px] text-ink-faint">{approves ? "Posts in Review wait for the client. When they approve, the post goes straight to Handover. Only System Admin can approve for them." : "The team signs posts off. The client only sees progress."}</div>
            </div>
          </div>
          <div className="mt-14">
            <PortalAccessPanel residentId={id} index="00" />
          </div>
          <div className="mt-14">
            <AccountsPanel residentId={id} showPending showNames={false} index="01" />
          </div>
          <div className="mt-14">
            <BrandGuidelines residentId={id} residentName={resident.name} index="08" />
          </div>

          <div className="mt-14">
            <WebsitePanel residentId={id} index="08b" canEdit={isLeadership || isAdmin || hasSiteRole} />
          </div>
            </>
          )}
          {tab === "reports" && <div className="mt-6"><ClientReports residentId={id} clientName={resident.name} staff /></div>}
          {tab === "brand files" && <div className="mt-6"><ClientFiles residentId={id} staff /></div>}
          {tab === "content calendar" && <div className="mt-6"><CalendarSheet residentId={id} name={resident.name} /></div>}
          {tab === "client view" && (
            <div className="mt-6">
              <ClientViewControl id={id} name={resident.name} mayChange={isLeadership || isAdmin || has("founder", "communications", "client_relations")} onApproves={setApproves} />
              <h2 className="mb-4 mt-12 text-lg font-extrabold tracking-tight">Posts waiting on the client</h2>
              <ClientCalendar residentId={id} staff isAdmin={isAdmin} />
            </div>
          )}
          {tab === "onboarding" && <div className="mt-14"><OnboardingPanel residentId={id} /></div>}
          {tab === "content" && (
            <>
          <div className="mt-14">
            <SectionHeading index="02" title="Content in motion" hint={`${live.length} moving`} />
            {live.length === 0 ? (
              <p className="text-sm text-ink-soft">Nothing in the pipeline right now.</p>
            ) : (
              <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
                {live.map((i) => (
                  <li key={i.id} className="px-5 py-3 flex items-center gap-3 flex-wrap">
                    <span className="num text-[11px] text-ink-faint">{refCode(i.ref_no)}</span>
                    <span className="text-sm">{i.title}</span>
                    <span className="text-[11px] text-ink-faint">{i.content_type}</span>
                    <StatusChip value={i.stage} />
                    <span className="text-[11px] text-ink-faint hidden md:inline">
                      {STAGE_NOTE[i.stage as Stage] ?? ""}
                    </span>
                    <Link
                      to={`/app/content/${i.ref_no}`}
                      className="press ml-auto text-xs underline underline-offset-4 focus-ring"
                    >
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-14">
            <SectionHeading index="03" title="Archive" hint={`${archive.length} done`} />
            {archive.length === 0 ? (
              <p className="text-sm text-ink-soft">Nothing posted yet.</p>
            ) : (
              <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
                {archive.map((i) => (
                  <li key={i.id} className="px-5 py-3 flex items-center gap-3 flex-wrap">
                    <span className="num text-[11px] text-ink-faint">{refCode(i.ref_no)}</span>
                    <span className="text-sm">{i.title}</span>
                    <span className="text-[11px] text-ink-faint">{i.content_type}</span>
                    <StatusChip value={i.stage} />
                    <span className="num text-[11px] text-ink-faint">{day(i.posted_at)}</span>
                    <span className="ml-auto flex items-center gap-3">
                      {(i.posted_links ?? []).slice(0, 3).map((l, n) => {
                        const url = l.split(": ").slice(1).join(": ") || l;
                        return (
                          <a
                            key={n}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] underline underline-offset-4"
                          >
                            {l.split(":")[0]}
                          </a>
                        );
                      })}
                      <Link to={`/app/content/${i.ref_no}`} className="press text-xs underline underline-offset-4 focus-ring">
                        Open
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
            </>
          )}
          {tab === "shoot days" && (
            <>
          <div className="mt-14">
            <SectionHeading index="04" title="Shoot days" hint={`${days.length} in total`} />
            {days.length === 0 ? (
              <p className="text-sm text-ink-soft">No shoot days for this resident yet.</p>
            ) : (
              <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
                {days.map((d) => (
                  <li key={d.id} className="px-5 py-3 flex items-center gap-3 flex-wrap">
                    <span className="num text-sm">{day(d.shoot_date)}</span>
                    <StatusChip value={d.status} />
                    {d.call_time && <span className="text-[11px] text-ink-faint num">call {d.call_time}</span>}
                    <span className="text-xs text-ink-soft truncate">{d.location ?? "—"}</span>
                    <Link to={`/app/shoots/${d.id}`} className="press ml-auto text-xs underline underline-offset-4 focus-ring">
                      Run the day
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
            </>
          )}
          {tab === "money" && (
            <>
          <div className="mt-14">
            <MoneyPanel
              residentId={id}
              index="05"
              canTopUp={isLeadership || canSeeFinance || resident.handler_user_id === userId || resident.contact_user_id === userId}
            />
          </div>

          {(canSeeFinance || isLeadership) && (
            <div className="mt-14">
              <SectionHeading index="06" title="Invoices" hint={`${invoices.length} linked`} />
              <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
                {invoices.map((invoice) => (
                  <li key={invoice.id} className="px-5 py-4 flex items-center gap-3 flex-wrap">
                    <span className="num text-xs text-ink-faint">{invoice.number ?? "Bill"}</span>
                    <span className="text-sm font-semibold">{invoice.party_name}</span>
                    <StatusChip value={INVOICE_STATUS_LABEL[invoice.status]} tone={INVOICE_TONE[invoice.status]} />
                    <span className="text-xs text-ink-soft">{invoice.direction === "out" ? "Issued" : "Received"}</span>
                    <span className="num text-sm ml-auto">{ugx(invoice.total_ugx)}</span>
                    {outstanding(invoice) > 0 && <span className="text-xs text-ink-faint">{ugx(outstanding(invoice))} due</span>}
                  </li>
                ))}
                {invoices.length === 0 && <li className="px-5 py-4 text-sm text-ink-soft">No invoices linked to this client yet.</li>}
              </ul>
              <Link to={`/app/finance/invoices?resident=${id}`} className="inline-block mt-4 focus-ring rounded-full">
                <Button size="sm" variant="soft">Open Finance → Invoices</Button>
              </Link>
            </div>
          )}
          {(canSeeFinance || isLeadership) && (
            <div className="mt-14">
              <ClientPayPanel residentId={id} index="09" />
            </div>
          )}
            </>
          )}
          {tab === "contracts" && (
            <>
          <div className="mt-14">
            <SectionHeading index="07" title="Contracts" hint="status follows the dates and payments" />
            <p className="text-xs text-ink-soft mb-3 max-w-2xl">
              A client is Active only when onboarding is finished and a signed contract is running. We flag the renewal 14 days before
              the end. With no renewal, it becomes Complete once everything is paid, otherwise it shows the balance still owed.
            </p>
            <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
              {active.map(contractRow)}
              {active.length === 0 && <li className="px-5 py-4 text-sm text-ink-soft">No running contract right now.</li>}
            </ul>

            {past.length > 0 && (
              <div className="mt-6">
                <div className="eyebrow text-[10px] text-ink-faint mb-2">Earlier and upcoming</div>
                <ul className="surface-sunken rounded-2xl overflow-hidden divide-y divide-rule">{past.map(contractRow)}</ul>
          </div>
            )}
            <ContractDetail contractId={detailId} onClose={() => setDetailId(null)} onChanged={load} />

            <div className="flex flex-wrap items-center gap-3 mt-4">
              <Link to="/app/legal/contracts" className="focus-ring rounded-full">
                <Button size="sm" variant="soft" className="gap-2">
                  <FileText className="h-4 w-4" /> Open Legal → Contracts
                </Button>
              </Link>
              {(has("legal", "managing_director", "founder", "admin")) && <AddPreviousContract residentId={id!} onDone={load} />}
              <span className="text-[11px] text-ink-faint">
                New contracts are created in Legal. Finished contracts from before the system can be added here as history.
              </span>
            </div>
          </div>
            </>
          )}
          {tab === "relations" && <RelationsPanel residentId={id} members={members} />}
          {tab === "notes" && (
            <>
          <div className="mt-14">
            <SectionHeading index="10" title="Notes" hint="Internal only" />
            <div className="surface rounded-2xl p-5 space-y-3">
              <textarea
                rows={4}
                className={field}
                value={notes}
                disabled={!isLeadership}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything the team should know about this resident."
              />
              {isLeadership && (
                <Button onClick={saveNotes} disabled={savingNotes}>
                  {savingNotes ? "Saving…" : "Save notes"}
                </Button>
              )}
            </div>
          </div>
            </>
          )}
        </>
      )}
    </AppShell>
  );
}