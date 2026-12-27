import ScanField from "@/components/system/ScanField";
import AttachFile from "@/components/system/AttachFile";
import { scanFile } from "@/components/system/ScanField";
import PhoneContracts from "@/components/phone/PhoneContracts";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import SectionPage from "@/components/system/SectionPage";
import { SectionHeading, StatusChip, SearchInput, SelectFilter, FilterBar, Money } from "@/components/system";
import { useMyRoles } from "@/hooks/useMyRoles";
import {
  CONTRACT_STATUSES,
  CONTRACT_TYPES,
  PARTY_KINDS,
  field,
  ghostBtn,
  niceDate,
  solidBtn,
  dueLabel,
  dueTone,
} from "@/lib/legal";
import {
  CONTRACT_LABEL,
  CONTRACT_TONE,
  MANUAL_CONTRACT_STATUSES,
  RENEWABLE,
  loadContractMoney,
  startRenewal,
  type ContractMoney,
} from "@/lib/contractLifecycle";
import ContractDetail, { APPROVAL_LABEL, APPROVAL_TONE, monthsBetween } from "@/components/legal/ContractDetail";

type Contract = {
  id: string;
  party_kind: string;
  party_name: string;
  title: string;
  contract_type: string;
  starts_on: string | null;
  ends_on: string | null;
  value_ugx: number | null;
  monthly_retainer_ugx?: number | null;
  approval_state?: string;
  status: string;
  owner_user_id: string | null;
  file_path: string | null;
  notes: string | null;
  resident_id: string | null;
  source: "legal" | "resident";
};

type Member = { user_id: string; display_name: string | null; email: string };

export default function Contracts() {
  const { isLeadership, canSeeFinance, has } = useMyRoles();
  const canWrite = isLeadership || canSeeFinance || has("legal");
  const canSeeMoney = isLeadership || canSeeFinance || has("legal");

  const [rows, setRows] = useState<Contract[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [kind, setKind] = useState("all");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [residents, setResidents] = useState<{ id: string; name: string }[]>([]);
  const [residentId, setResidentId] = useState("");
  const [renewedIds, setRenewedIds] = useState<Set<string>>(new Set());
  const [money, setMoney] = useState<Record<string, ContractMoney>>({});
  const [detailId, setDetailId] = useState<string | null>(null);

  const [form, setForm] = useState({
    party_kind: "client",
    party_name: "",
    title: "",
    contract_type: "service",
    starts_on: "",
    ends_on: "",
    value_ugx: "",
    status: "draft",
    owner_user_id: "",
    notes: "",
  });

  const load = useCallback(async () => {
    const [c, m, rc, res] = await Promise.all([
      supabase
        .from("contracts")
        .select(
          "id, party_kind, party_name, title, contract_type, starts_on, ends_on, value_ugx, status, owner_user_id, file_path, notes, resident_id"
        )
        .order("ends_on", { ascending: true, nullsFirst: false }),
      supabase.from("team_members").select("user_id, display_name, email"),
      supabase
        .from("resident_contracts")
        .select("id, resident_id, title, file_path, starts_on, ends_on, value_ugx, monthly_retainer_ugx, approval_state, contract_type, status, notes, renewed_from_id")
        .order("ends_on", { ascending: true, nullsFirst: false }),
      supabase.from("residents").select("id, name"),
    ]);
    const names = new Map(((res.data as { id: string; name: string }[]) ?? []).map((r) => [r.id, r.name]));
    const legal = ((c.data as Omit<Contract, "source">[]) ?? []).map((r) => ({ ...r, source: "legal" as const }));
    const resident = ((rc.data as {
      id: string;
      resident_id: string;
      title: string;
      file_path: string | null;
      starts_on: string | null;
      ends_on: string | null;
      value_ugx: number | null;
      monthly_retainer_ugx: number | null;
      approval_state: string;
      contract_type: string | null;
      status: string;
      notes: string | null;
    }[]) ?? []).map((r) => ({
      id: r.id,
      party_kind: "resident",
      party_name: names.get(r.resident_id) ?? "Resident",
      title: r.title,
      contract_type: r.contract_type || "retainer",
      starts_on: r.starts_on,
      ends_on: r.ends_on,
      value_ugx: r.value_ugx,
      monthly_retainer_ugx: r.monthly_retainer_ugx,
      approval_state: r.approval_state,
      status: r.status,
      owner_user_id: null,
      file_path: r.file_path,
      notes: r.notes,
      resident_id: r.resident_id,
      source: "resident" as const,
    }));
    setRows([...legal, ...resident]);
    setResidents(((res.data as { id: string; name: string }[]) ?? []).sort((a, b) => a.name.localeCompare(b.name)));
    setRenewedIds(
      new Set(
        ((rc.data as { renewed_from_id?: string | null; status: string }[]) ?? [])
          .filter((x) => x.renewed_from_id && x.status !== "cancelled")
          .map((x) => x.renewed_from_id as string)
      )
    );
    setMembers((m.data as Member[]) ?? []);
    if (canSeeMoney) {
      const list = await loadContractMoney();
      setMoney(Object.fromEntries(list.map((x) => [x.contract_id, x])));
    }
    setLoading(false);
  }, [canSeeMoney]);

  useEffect(() => {
    load();
  }, [load]);

  const memberName = (id: string | null) => {
    if (!id) return "—";
    const m = members.find((x) => x.user_id === id);
    return m?.display_name || m?.email || "—";
  };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (kind !== "all" && r.party_kind !== kind) return false;
      if (!needle) return true;
      return `${r.title} ${r.party_name}`.toLowerCase().includes(needle);
    });
  }, [rows, q, status, kind]);


  const [params, setParams] = useSearchParams();
  const startForm = () => {
    setOpen(true);
    setTimeout(() => document.getElementById("new-contract")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const scanNew = () =>
    scanFile({ title: "Scan the contract", kind: "paper", name: "contract", done: (f) => { setFile(f); startForm(); } });
  // The + button on the phone lands here with ?scan=1.
  useEffect(() => {
    if (params.get("scan") !== "1" || !canWrite) return;
    setParams({}, { replace: true });
    scanNew();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, canWrite]);

  const isClientParty = form.party_kind === "resident" || form.party_kind === "client";

  const save = async () => {
    if (isClientParty && !residentId) return toast.error("Pick which client this contract is for.");
    const partyName = isClientParty ? residents.find((r) => r.id === residentId)?.name ?? "" : form.party_name.trim();
    if (!form.title.trim() || !partyName) return toast.error("Give it a title and the other party.");
    setBusy(true);
    let file_path: string | null = null;
    if (file) {
      const clean = file.name.replace(/[^\w.\-]+/g, "-");
      const path = isClientParty ? `${residentId}/${crypto.randomUUID()}-${clean}` : `contracts/${crypto.randomUUID()}-${clean}`;
      const up = await supabase.storage.from(isClientParty ? "resident-contracts" : "legal-files").upload(path, file);
      if (up.error) {
        setBusy(false);
        return toast.error(up.error.message);
      }
      file_path = path;
    }
    const { error } = isClientParty
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase.from("resident_contracts") as any).insert({
          resident_id: residentId,
          title: form.title.trim(),
          starts_on: form.starts_on || null,
          ends_on: form.ends_on || null,
          monthly_retainer_ugx: form.value_ugx ? Math.round(Number(form.value_ugx)) : null,
          months: monthsBetween(form.starts_on || null, form.ends_on || null),
          contract_type: form.contract_type,
          status: "draft",
          notes: form.notes.trim() || null,
          file_path,
        })
      : await supabase.from("contracts").insert({
          party_kind: form.party_kind,
          party_name: partyName,
          title: form.title.trim(),
          contract_type: form.contract_type,
          starts_on: form.starts_on || null,
          ends_on: form.ends_on || null,
          value_ugx: form.value_ugx ? Math.round(Number(form.value_ugx)) : null,
          status: form.status,
          owner_user_id: form.owner_user_id || null,
          notes: form.notes.trim() || null,
          file_path,
        });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(isClientParty ? "Draft saved. Open it to add the full details, then send it for Founder approval." : "Contract saved.");
    setOpen(false);
    setFile(null);
    setForm({ ...form, party_name: "", title: "", value_ugx: "", notes: "", starts_on: "", ends_on: "" });
    load();
  };

  const setStatusOn = async (r: Contract, value: string) => {
    const table = r.source === "resident" ? "resident_contracts" : "contracts";
    const { error } = await supabase.from(table).update({ status: value }).eq("id", r.id);
    if (error) return toast.error(error.message);
    load();
  };

  const remove = async (r: Contract) => {
    if (!window.confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    const table = r.source === "resident" ? "resident_contracts" : "contracts";
    const { error } = await supabase.from(table).delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    if (r.file_path) {
      const bucket = r.source === "resident" ? "resident-contracts" : "legal-files";
      await supabase.storage.from(bucket).remove([r.file_path]);
    }
    toast.success("Contract deleted.");
    load();
  };

  const renew = async (r: Contract) => {
    if (!r.resident_id) return;
    const { error } = await startRenewal({ ...r, resident_id: r.resident_id });
    if (error) return toast.error(error.message);
    toast.success("Renewal draft created. Set it to Signed once the client signs.");
    load();
  };

  /** Adds the signed copy to a contract already on file. An earlier copy stays in storage, so nothing signed is lost. */
  const attach = async (r: Contract, f: File) => {
    const client = r.source === "resident";
    const clean = f.name.replace(/[^\w.\-]+/g, "-");
    const path = client ? `${r.resident_id}/${crypto.randomUUID()}-${clean}` : `contracts/${crypto.randomUUID()}-${clean}`;
    const up = await supabase.storage.from(client ? "resident-contracts" : "legal-files").upload(path, f);
    if (up.error) return toast.error(up.error.message);
    const { data, error } = client
      ? await supabase.from("resident_contracts").update({ file_path: path }).eq("id", r.id).select("id")
      : await supabase.from("contracts").update({ file_path: path }).eq("id", r.id).select("id");
    if (error || !data?.length) return toast.error(error?.message ?? "The file was not saved. You may not have access to this contract.");
    toast.success("Signed copy saved.");
    load();
  };

  const openFile = async (r: Contract) => {
    if (!r.file_path) return;
    const bucket = r.source === "resident" ? "resident-contracts" : "legal-files";
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(r.file_path, 120);
    if (error || !data) return toast.error(error?.message ?? "Could not open that file.");
    window.open(data.signedUrl, "_blank", "noopener");
  };

  return (
    <SectionPage
      eyebrow="Legal"
      title="Contracts."
      lede="Every agreement in one register, residents, clients, suppliers, partners, freelancers and staff."
      phoneBare
      path="/app/legal/contracts"
      actions={
        canWrite ? (
          <button className={solidBtn} onClick={() => setOpen((v) => !v)}>
            {open ? "Close" : "New contract"}
          </button>
        ) : undefined
      }
    >
      {open && canWrite && (
        <section id="new-contract" className="mb-10 scroll-mt-20 surface rounded-2xl p-5 md:p-6">
          <SectionHeading index="00" title="Add a contract" hint="Details and the signed file" />
          <button type="button" className={`${ghostBtn} mb-3 min-h-11 md:hidden`} onClick={() => setOpen(false)}>Close this form</button>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="text-xs text-ink-soft">
              Title
              <input className={field} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            {isClientParty ? (
              <label className="text-xs text-ink-soft">
                Client
                <select className={field} value={residentId} onChange={(e) => setResidentId(e.target.value)}>
                  <option value="">Pick a client…</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="text-xs text-ink-soft">
                Other party
                <input
                  className={field}
                  value={form.party_name}
                  onChange={(e) => setForm({ ...form, party_name: e.target.value })}
                />
              </label>
            )}
            <label className="text-xs text-ink-soft">
              Who they are
              <select className={field} value={form.party_kind} onChange={(e) => setForm({ ...form, party_kind: e.target.value })}>
                {PARTY_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-ink-soft">
              Type
              <select
                className={field}
                value={form.contract_type}
                onChange={(e) => setForm({ ...form, contract_type: e.target.value })}
              >
                {CONTRACT_TYPES.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-ink-soft">
              Starts
              <input type="date" className={field} value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} />
            </label>
            <label className="text-xs text-ink-soft">
              Ends
              <input type="date" className={field} value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} />
            </label>
            {canSeeMoney && (
              <label className="text-xs text-ink-soft">
                {isClientParty ? "Monthly retainer (UGX)" : "Value (UGX)"}
                <input
                  inputMode="numeric"
                  className={field}
                  value={form.value_ugx}
                  onChange={(e) => setForm({ ...form, value_ugx: e.target.value })}
                />
                {isClientParty && form.value_ugx && monthsBetween(form.starts_on, form.ends_on) && (
                  <span className="mt-1 block text-[11px] num">
                    Contract value {(Number(form.value_ugx) * (monthsBetween(form.starts_on, form.ends_on) ?? 1)).toLocaleString()} UGX over{" "}
                    {monthsBetween(form.starts_on, form.ends_on)} months.
                  </span>
                )}
              </label>
            )}
            <label className="text-xs text-ink-soft">
              Status
              <select className={field} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {CONTRACT_STATUSES.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-ink-soft">
              Owner
              <select
                className={field}
                value={form.owner_user_id}
                onChange={(e) => setForm({ ...form, owner_user_id: e.target.value })}
              >
                <option value="">Nobody yet</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.display_name || m.email}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-ink-soft md:col-span-2">
              Notes
              <input className={field} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
            <ScanField
              label="Signed file"
              labelClass="text-xs text-ink-soft"
              kind="paper"
              name={`contract ${isClientParty ? residents.find((r) => r.id === residentId)?.name ?? "" : form.party_name}`}
              file={file}
              onChange={setFile}
            />
          </div>
          <div className="mt-5">
            <button className={solidBtn} disabled={busy} onClick={save}>
              {busy ? "Saving…" : "Save contract"}
            </button>
          </div>
        </section>
      )}

      <div className="md:hidden">
        {loading ? (
          <div className="surface rounded-xl h-40 animate-pulse" />
        ) : (
          <PhoneContracts
            rows={rows}
            owed={(c) => (c.source === "resident" ? money[c.id]?.outstanding_ugx ?? 0 : 0)}
            renewed={renewedIds}
            today={new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" })}
            canWrite={canWrite}
            canSeeMoney={canSeeMoney}
            onScan={scanNew}
            onNew={startForm}
            onOpen={(c) => setDetailId(c.id)}
            onFile={openFile}
            onAttach={attach}
            onRenew={(c) => RENEWABLE.has(c.status) && renew(c)}
          />
        )}
      </div>
      <div className="max-md:hidden">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search contracts…" />
        <SelectFilter
          label="Status"
          value={status}
          onChange={setStatus}
          options={[{ value: "all", label: "Any status" }, ...CONTRACT_STATUSES.map((s) => ({ value: s, label: s }))]}
        />
        <SelectFilter
          label="Party"
          value={kind}
          onChange={setKind}
          options={[{ value: "all", label: "Any party" }, ...PARTY_KINDS.map((s) => ({ value: s, label: s }))]}
        />
      </FilterBar>

      {loading ? (
        <div className="surface rounded-xl h-40 animate-pulse" />
      ) : !shown.length ? (
        <div className="surface rounded-xl p-12 text-center text-sm text-ink-soft">No contracts here yet.</div>
      ) : (
        <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">
          {shown.map((r) => (
            <li key={`${r.source}-${r.id}`} className="px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-[14rem] flex-1">
                <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                  {r.source === "resident" ? (
                    <button className="underline underline-offset-2 text-left focus-ring rounded" onClick={() => setDetailId(r.id)}>
                      {r.title}
                    </button>
                  ) : (
                    r.title
                  )}
                  {r.source === "resident" && r.approval_state && (
                    <StatusChip value={APPROVAL_LABEL[r.approval_state] ?? r.approval_state} tone={APPROVAL_TONE[r.approval_state] ?? "neutral"} />
                  )}
                </div>
                <div className="text-xs text-ink-soft">
                  {r.source === "resident" && r.resident_id ? (
                    <Link className="underline underline-offset-2" to={`/app/residents/${r.resident_id}`}>
                      {r.party_name}
                    </Link>
                  ) : (
                    r.party_name
                  )}{" "}
                  · {r.party_kind} · {r.contract_type}
                </div>
              </div>
              <div className="text-xs text-ink-soft w-40">
                {niceDate(r.starts_on)} to {niceDate(r.ends_on)}
              </div>
              <StatusChip value={dueLabel(r.ends_on)} tone={dueTone(r.ends_on)} />
              {canSeeMoney && (
                <div className="text-sm num w-36 text-right">
                  {r.value_ugx ? <Money amount={r.value_ugx} /> : "Not set"}
                  {r.monthly_retainer_ugx ? (
                    <div className="text-[11px] text-ink-faint">
                      <Money amount={r.monthly_retainer_ugx} /> a month
                    </div>
                  ) : null}
                </div>
              )}
              {canSeeMoney && r.source === "resident" && money[r.id] && (
                <div className={`text-xs num w-32 text-right ${money[r.id].outstanding_ugx > 0 ? "text-signal font-semibold" : "text-ink-soft"}`}>
                  {money[r.id].outstanding_ugx > 0 ? (
                    <>
                      Owed <Money amount={money[r.id].outstanding_ugx} />
                    </>
                  ) : (
                    "Fully paid"
                  )}
                </div>
              )}
              <div className="text-xs text-ink-soft w-32 truncate">{memberName(r.owner_user_id)}</div>
              {r.source === "resident" ? (
                <StatusChip value={CONTRACT_LABEL[r.status] ?? r.status} tone={CONTRACT_TONE[r.status] ?? "neutral"} />
              ) : (
                <StatusChip value={r.status} />
              )}
              {r.file_path && (
                <button className={ghostBtn} onClick={() => openFile(r)}>
                  Open file
                </button>
              )}
              {canWrite && (
                <AttachFile
                  text={r.file_path ? "Replace file" : "Add signed copy"}
                  kind="paper"
                  title="Scan the signed copy"
                  name={`signed contract ${r.party_name}`}
                  onFile={(f) => attach(r, f)}
                />
              )}
              {canWrite && r.source === "resident" && RENEWABLE.has(r.status) && !renewedIds.has(r.id) && (
                <button className={ghostBtn} onClick={() => renew(r)}>
                  Start renewal
                </button>
              )}
              {canWrite && (r.source !== "resident" || ["draft", "signed", "cancelled"].includes(r.status)) && (
                <select
                  aria-label="Change status"
                  className="press rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs focus-ring"
                  value={r.status}
                  onChange={(e) => setStatusOn(r, e.target.value)}
                >
                  {(r.source === "resident" ? MANUAL_CONTRACT_STATUSES : CONTRACT_STATUSES).map((s) => (
                    <option key={s} value={s}>
                      {r.source === "resident" ? CONTRACT_LABEL[s] : s}
                    </option>
                  ))}
                </select>
              )}
              {canWrite && (
                <button
                  className={`${ghostBtn} text-signal`}
                  onClick={() => remove(r)}
                  aria-label={`Delete ${r.title}`}
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      </div>
      <ContractDetail contractId={detailId} onClose={() => setDetailId(null)} onChanged={load} />
    </SectionPage>
  );
}
