import ScanField from "@/components/system/ScanField";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ListCard, Metric } from "@/components/system";
import { useMyRoles } from "@/hooks/useMyRoles";
import {
  EXPENSE_CATEGORIES,
  REQUEST_STATUS_LABEL,
  REQUEST_STATUS_TONE,
  catLabel,
  dayLabel,
} from "@/lib/finance";

export type CashRequest = {
  id: string;
  requester: string;
  amount_ugx: number;
  purpose: string;
  category: string;
  needed_on: string | null;
  resident_id: string | null;
  attachment_path: string | null;
  status: string;
  md_approved_at: string | null;
  founder_approved_at: string | null;
  decline_reason: string | null;
  created_at: string;
};

const field =
  "mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm outline-none press focus:border-signal focus:ring-4 focus:ring-signal/10";
export default function RequestsPanel({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const { userId, isStaff, isLeadership, canSeeFinance, has } = useMyRoles();
  const isMd = has("admin", "founder", "managing_director");
  const isFounder = has("admin", "founder");

  const [rows, setRows] = useState<CashRequest[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [residents, setResidents] = useState<{ id: string; name: string }[]>([]);
  const [dropped, setDropped] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"waiting" | "all" | "done" | "mine">("waiting");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(() => new URLSearchParams(location.search).get("new") === "1");

  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [category, setCategory] = useState("general");
  const [neededOn, setNeededOn] = useState("");
  const [residentId, setResidentId] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const load = async () => {
    const [{ data: reqs }, { data: team }, { data: res }, { data: gone }] = await Promise.all([
      supabase.from("cash_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("team_members").select("user_id, display_name, email"),
      supabase.rpc("resident_options"),
      supabase.from("invoices").select("cash_request_id").eq("status", "void").not("cash_request_id", "is", null),
    ]);
    /* Finance cancelled the bill, so an approved request will not be paid. */
    setDropped(new Set((gone ?? []).map((g) => g.cash_request_id as string)));
    setRows((reqs as CashRequest[]) ?? []);
    const map: Record<string, string> = {};
    (team ?? []).forEach((t) => {
      map[t.user_id] = t.display_name || t.email || "Team member";
    });
    setNames(map);
    setResidents(((res as { id: string; name: string }[]) ?? []).map((r) => ({ id: r.id, name: r.name })));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    const value = Number(amount.replace(/[^\d]/g, ""));
    if (!value || value <= 0) return toast.error("Enter the amount you need.");
    if (!purpose.trim()) return toast.error("Say what the money is for.");
    setBusy(true);
    let path: string | null = null;
    if (file && userId) {
      const clean = file.name.replace(/[^\w.\-]+/g, "-");
      const key = `${userId}/${crypto.randomUUID()}-${clean}`;
      const { error: upErr } = await supabase.storage.from("finance-files").upload(key, file);
      if (upErr) {
        setBusy(false);
        return toast.error(upErr.message);
      }
      path = key;
    }
    const { error } = await supabase.from("cash_requests").insert({
      requester: userId!,
      amount_ugx: value,
      purpose: purpose.trim(),
      category,
      needed_on: neededOn || null,
      resident_id: residentId || null,
      attachment_path: path,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setAmount("");
    setPurpose("");
    setNeededOn("");
    setResidentId("");
    setFile(null);
    setAsking(false);
    setView("mine");
    toast.success("Sent for approval.");
    load();
    onChanged?.();
  };

  const approve = async (id: string) => {
    setBusy(true);
    const { error } = await supabase.rpc("approve_cash_request", { _id: id });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Approved.");
    load();
    onChanged?.();
  };

  const decline = async (id: string) => {
    const reason = window.prompt("Why is this being declined?");
    if (!reason) return;
    setBusy(true);
    const { error } = await supabase.rpc("decline_cash_request", { _id: id, _reason: reason });
    setBusy(false);
    if (error) return toast.error(error.message);
    load();
    onChanged?.();
  };

  const openFile = async (path: string) => {
    const { data, error } = await supabase.storage.from("finance-files").createSignedUrl(path, 120);
    if (error || !data) return toast.error("Could not open that file.");
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const mineToDo = (r: CashRequest) => (r.status === "submitted" && isMd) || (r.status === "md_approved" && isFounder);
  const waiting = rows.filter(mineToDo), cleared = rows.filter((r) => r.status === "approved" && !dropped.has(r.id));
  const TABS = [
    ...(isMd ? [["waiting", "Your decision", waiting] as const] : []),
    ["all", canSeeFinance || isLeadership || isMd ? "Everyone" : "Open", rows.filter((r) => ["submitted", "md_approved", "approved"].includes(r.status) && !dropped.has(r.id))] as const,
    ["done", "Finished", rows.filter((r) => ["paid", "declined"].includes(r.status) || dropped.has(r.id))] as const,
    ["mine", "What you asked for", rows.filter((r) => r.requester === userId)] as const,
  ];
  const tab = TABS.find((x) => x[0] === view) ?? TABS[0];

  return (
    <section>
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto p-0.5" role="tablist" aria-label="Requests">
          {TABS.map(([k, l, list]) => <button key={k} type="button" role="tab" aria-selected={tab[0] === k} onClick={() => setView(k)} className={`tab-btn focus-ring shrink-0 ${tab[0] === k ? "hero-ink" : ""}`}>{l}{k === "waiting" && list.length ? <span className="num ml-2">{list.length}</span> : null}</button>)}
        </div>
        {isStaff && <button type="button" className="ctl ctl-solid focus-ring min-h-11 px-5 text-sm font-bold sm:ml-auto" aria-expanded={asking} onClick={() => setAsking((v) => !v)}>Ask for money</button>}
      </div>
      {isStaff && asking && (
        <div className="mb-3.5">
          <p className="mb-2 text-sm text-ink-soft">A founder approves it, then Finance pays it.</p>
          <div className="surface rounded-2xl p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">How much (UGX)</span>
              <input className={field} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250000" />
            </label>
            <label className="text-sm lg:col-span-2">
              <span className="eyebrow text-ink-faint">What it is for</span>
              <input className={field} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Transport and props for Saturday's shoot" />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Category</span>
              <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {catLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Needed by</span>
              <input className={field} type="date" value={neededOn} onChange={(e) => setNeededOn(e.target.value)} />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">For a client (optional)</span>
              <select className={field} value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                <option value="">—</option>
                {residents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <ScanField
              label="Quote or receipt (optional)"
              labelClass="eyebrow text-ink-faint"
              kind="receipt"
              name={"quote or receipt"}
              file={file}
              onChange={setFile}
            />
            <div className="flex items-end">
              <button className="ctl ctl-solid eyebrow px-4 py-2.5 focus-ring w-full" disabled={busy} onClick={submit}>
                Send request
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="mb-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isMd ? <Metric label="Waiting for you" value={waiting.length} tone={waiting.length ? "signal" : "default"} /> : <Metric label="You asked for" value={rows.filter((r) => r.requester === userId).length} />}
        <Metric label="Approved, not paid" value={cleared.length} />
        <Metric label="Worth" value={cleared.reduce((a, r) => a + r.amount_ugx, 0).toLocaleString("en-GB")} hint="UGX, approved and not paid" />
        <Metric label="Declined" value={rows.filter((r) => r.status === "declined").length} />
      </div>
      {loading ? <div className="surface h-40 animate-pulse" aria-busy="true" /> : (
        <ListCard
          key={tab[0]}
          title={tab[1]}
          empty={tab[0] === "waiting" ? "Nothing is waiting for you. New requests land here straight away." : tab[0] === "mine" ? "You have not asked for money yet." : "Nothing here."}
          rows={tab[2].map((r) => ({
            key: r.id,
            title: r.purpose,
            sub: `${names[r.requester] ?? "Team member"}, ${dayLabel(r.created_at)}${r.needed_on ? `, needed ${dayLabel(r.needed_on)}` : ""}${r.decline_reason ? `. Declined: ${r.decline_reason}` : ""}`,
            tag: dropped.has(r.id) ? "Cancelled" : REQUEST_STATUS_LABEL[r.status] ?? r.status,
            tone: dropped.has(r.id) ? "stop" : REQUEST_STATUS_TONE[r.status],
            amount: r.amount_ugx.toLocaleString("en-GB"),
            action: (
              <>
                {r.attachment_path && <button type="button" className="tab-btn focus-ring" onClick={() => openFile(r.attachment_path as string)}>See the file</button>}
                {r.status === "declined" && r.requester === userId && (
                  <button type="button" className="tab-btn focus-ring" onClick={() => { setAmount(String(r.amount_ugx)); setPurpose(r.purpose); setCategory(r.category); setNeededOn(r.needed_on ?? ""); setResidentId(r.resident_id ?? ""); setAsking(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Send again</button>
                )}
                {mineToDo(r) && <><button type="button" className="ctl ctl-solid focus-ring min-h-11 px-4 text-sm font-bold" disabled={busy} onClick={() => approve(r.id)}>Approve</button><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={() => decline(r.id)}>Decline</button></>}
              </>
            ),
          }))}
        />
      )}
    </section>
  );
}
