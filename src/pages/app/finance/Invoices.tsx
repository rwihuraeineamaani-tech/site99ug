import ScanField from "@/components/system/ScanField";
import { useCallback, useEffect, useMemo, useState } from "react";
import { downloadFinanceDoc, loadDocProfile } from "@/lib/financeDocs";
import { emailInvoice } from "@/lib/docEmail";
import { InvoiceReceipts } from "@/components/finance/InvoiceReceipts";
import { EmailDocButton } from "@/components/finance/EmailDocButton";
import { Link } from "react-router-dom";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { toast } from "sonner";
import FinancePage from "@/components/finance/FinancePage";
import { SectionHeading, Money, StatusChip, ListCard, Metric } from "@/components/system";
import { useMyRoles } from "@/hooks/useMyRoles";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, catLabel, dayLabel, todayISO } from "@/lib/finance";
import {
  INVOICE_STATUS_LABEL,
  INVOICE_TONE,
  invoiceTotals,
  isOverdue,
  outstanding,
  type Invoice,
  type InvoiceDirection,
  type InvoiceLine,
  type InvoiceStatus,
} from "@/lib/invoices";

type Contract = {
  key: string;
  id: string;
  title: string;
  party_name: string;
  resident_id: string | null;
  value_ugx: number | null;
  monthly_retainer_ugx: number | null;
  status: string;
};
const monthLabel = (iso: string) =>
  new Date(`${(iso || new Date().toISOString().slice(0, 10)).slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
type Wallet = { id: string; name: string; active: boolean; sort: number };

const field =
  "mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm outline-none press focus:border-signal focus:ring-4 focus:ring-signal/10";
const pill = "press rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs font-semibold focus-ring disabled:opacity-50";
const on = "border-transparent bg-ink text-paper";

type Draft = {
  direction: InvoiceDirection;
  party_name: string;
  party_kind: string;
  resident_id: string;
  contract_id: string;
  category: string;
  issue_date: string;
  due_date: string;
  period_label: string;
  vatRate: number;
  note: string;
  recurring: boolean;
  recur_day: number;
  lines: { description: string; qty: number; unit: number }[];
};

const emptyDraft = (direction: InvoiceDirection): Draft => ({
  direction,
  party_name: "",
  party_kind: direction === "out" ? "client" : "supplier",
  resident_id: "",
  contract_id: "",
  category: direction === "out" ? "client_payment" : "subscriptions",
  issue_date: todayISO(),
  due_date: "",
  period_label: "",
  vatRate: 0,
  note: "",
  recurring: false,
  recur_day: 1,
  lines: [{ description: "", qty: 1, unit: 0 }],
});

export default function Invoices() {
  const { require: requirePin } = useFinanceLock();
  const { canSeeFinance, has, userId } = useMyRoles();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<InvoiceDirection>(searchParams.get("tab") === "in" ? "in" : "out");
  const [rows, setRows] = useState<Invoice[]>([]);
  const [lines, setLines] = useState<Record<string, InvoiceLine[]>>({});
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [residents, setResidents] = useState<{ id: string; name: string }[]>([]);
  const [residentFilter, setResidentFilter] = useState(() => searchParams.get("resident") ?? "");
  const [contractFilter, setContractFilter] = useState(() => (searchParams.get("contract") ? `rc:${searchParams.get("contract")}` : ""));
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [settle, setSettle] = useState<{ inv: Invoice; wallet: string; amount: string; reference: string; note: string } | null>(null);
  const settling = settle?.inv.id;
  useEffect(() => { if (settling) document.getElementById("settle-form")?.scrollIntoView({ block: "center" }); }, [settling]);

  const load = useCallback(async () => {
    const [inv, ln, rs, wl, rc] = await Promise.all([
      supabase.from("invoices").select("*").order("issue_date", { ascending: false }),
      supabase.from("invoice_lines").select("*").order("sort"),
      supabase.from("residents").select("id, name").order("display_order"),
      supabase.from("wallets").select("id, name, active, sort").eq("active", true).order("sort"),
      supabase.from("resident_contracts").select("id, title, resident_id, value_ugx, monthly_retainer_ugx, status"),
    ]);
    setRows((inv.data as Invoice[]) ?? []);
    const map: Record<string, InvoiceLine[]> = {};
    ((ln.data as InvoiceLine[]) ?? []).forEach((l) => {
      (map[l.invoice_id] ??= []).push(l);
    });
    setLines(map);
    const resList = (rs.data as { id: string; name: string }[]) ?? [];
    const names = new Map(resList.map((r) => [r.id, r.name]));
    // Client contracts are the only contracts invoices link to.
    setContracts(
      ((rc.data as Omit<Contract, "key" | "party_name">[]) ?? []).map((c) => ({
        ...c,
        key: `rc:${c.id}`,
        party_name: names.get(c.resident_id ?? "") ?? "Client",
      }))
    );
    setResidents(resList);
    setWallets((wl.data as Wallet[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const residentName = useCallback(
    (id: string | null) => (id ? residents.find((r) => r.id === id)?.name ?? null : null),
    [residents]
  );

  const invContractKey = (r: Invoice) => {
    const x = r as Invoice & { resident_contract_id?: string | null; contract_id?: string | null };
    return x.resident_contract_id ? `rc:${x.resident_contract_id}` : x.contract_id ? `c:${x.contract_id}` : "";
  };
  const contractTitle = (r: Invoice) => {
    const k = invContractKey(r);
    return k ? contracts.find((c) => c.key === k)?.title ?? null : null;
  };

  const list = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.direction === tab &&
          (!residentFilter || r.resident_id === residentFilter) &&
          (!contractFilter || invContractKey(r) === contractFilter)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, tab, residentFilter, contractFilter]
  );
  const owed = list.filter((r) => r.status !== "paid" && r.status !== "void").reduce((t, r) => t + outstanding(r), 0);
  const late = list.filter((x) => isOverdue(x));
  const cash = (v: number) => Math.round(v).toLocaleString("en-GB");

  /* ---------------- create ---------------- */

  const draftTotals = draft
    ? invoiceTotals(
        draft.lines.reduce((t, l) => t + Math.round(l.qty * l.unit), 0),
        draft.vatRate
      )
    : null;

  const prefillFromContract = (key: string) => {
    setDraft((d) => {
      if (!d) return d;
      const c = contracts.find((x) => x.key === key);
      if (!c) return { ...d, contract_id: "" };
      return {
        ...d,
        contract_id: key,
        party_name: c.party_name,
        party_kind: c.key.startsWith("rc:") ? "resident" : d.party_kind,
        resident_id: c.resident_id ?? d.resident_id,
        period_label: d.period_label || monthLabel(d.issue_date),
        lines: [
          {
            description: `${c.title}, ${monthLabel(d.issue_date)} retainer`,
            qty: 1,
            unit: c.monthly_retainer_ugx ?? c.value_ugx ?? 0,
          },
        ],
      };
    });
  };

  const save = async () => {
    if (!draft || !draftTotals) return;
    if (!draft.party_name.trim()) return toast.error("Who is this invoice with?");
    if (draftTotals.total <= 0) return toast.error("Add at least one line with an amount.");
    setBusy(true);

    let path: string | null = null;
    if (file) {
      const clean = file.name.replace(/[^\w.\-]+/g, "-");
      const key = `invoices/${crypto.randomUUID()}-${clean}`;
      const up = await supabase.storage.from("finance-files").upload(key, file);
      if (up.error) {
        setBusy(false);
        return toast.error(up.error.message);
      }
      path = key;
    }

    let number: string | null = null;
    if (draft.direction === "out") {
      const { data, error } = await supabase.rpc("next_invoice_number");
      if (error) {
        setBusy(false);
        return toast.error(error.message);
      }
      number = data as string;
    }

    const { data: created, error } = await supabase
      .from("invoices")
      .insert({
        direction: draft.direction,
        status: "draft",
        number,
        party_kind: draft.party_kind,
        party_name: draft.party_name.trim(),
        resident_id: draft.resident_id || null,
        contract_id: draft.contract_id.startsWith("c:") ? draft.contract_id.slice(2) : null,
        resident_contract_id: draft.contract_id.startsWith("rc:") ? draft.contract_id.slice(3) : null,
        issue_date: draft.issue_date,
        due_date: draft.due_date || null,
        period_label: draft.period_label || null,
        category: draft.category,
        subtotal_ugx: draftTotals.subtotal,
        vat_rate: draft.vatRate,
        vat_ugx: draftTotals.vat,
        total_ugx: draftTotals.total,
        note: draft.note || null,
        file_path: path,
        recurring: draft.recurring,
        recur_day: draft.recurring ? draft.recur_day : null,
      })
      .select("id")
      .single();

    if (error || !created) {
      setBusy(false);
      return toast.error(error?.message ?? "Could not save.");
    }

    const payload = draft.lines
      .filter((l) => l.description.trim() || l.unit)
      .map((l, i) => ({
        invoice_id: created.id,
        description: l.description || "Item",
        qty: l.qty,
        unit_price_ugx: Math.round(l.unit),
        amount_ugx: Math.round(l.qty * l.unit),
        sort: i,
      }));
    if (payload.length) await supabase.from("invoice_lines").insert(payload);

    setBusy(false);
    setDraft(null);
    setFile(null);
    toast.success("Invoice saved.");
    load();
  };

  const setStatus = async (inv: Invoice, status: InvoiceStatus) => {
    const patch: { status: InvoiceStatus; sent_at?: string; approved_at?: string; approved_by?: string } = { status };
    if (status === "sent") patch.sent_at = new Date().toISOString();
    if (status === "approved") { patch.approved_at = new Date().toISOString(); if (userId) patch.approved_by = userId; }

    const { error } = await supabase.from("invoices").update(patch).eq("id", inv.id);
    if (error) return toast.error(error.message);
    toast.success(status === "approved" ? "Approved, it is now on the payment board." : "Updated.");
    load();
  };

  const doSettle = async () => {
    if (!settle) return;
    if (!settle?.wallet) return toast.error("Choose the account the money landed in.");
    if (!(await requirePin())) return;
    const amount = Math.round(Number(settle.amount));
    if (!settle.wallet) return toast.error("Which account did the money land in?");
    if (!amount) return toast.error("Enter the amount received.");
    if (!settle.reference.trim()) return toast.error("A transaction ID is required.");
    setBusy(true);
    const { error } = await supabase.rpc("settle_invoice", {
      _invoice_id: settle.inv.id,
      _wallet_id: settle.wallet,
      _amount: amount,
      _reference: settle.reference.trim(),
      _paid_on: todayISO(),
      _note: settle.note || undefined,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Money in recorded.");
    setSettle(null);
    load();
  };

  const runRecurring = async () => {
    const { data, error } = await supabase.rpc("raise_recurring_invoices");
    if (error) return toast.error(error.message);
    toast.success(data ? `${data} recurring bill(s) raised.` : "Nothing due yet.");
    load();
  };

  const partyInfo = async (inv: Invoice) => {
    if (!inv.resident_id) return { address: null, email: null };
    const { data } = await supabase
      .from("residents")
      .select("billing_address, billing_email, primary_email, email")
      .eq("id", inv.resident_id)
      .maybeSingle();
    const r = data as { billing_address?: string; billing_email?: string; primary_email?: string; email?: string } | null;
    return { address: r?.billing_address ?? null, email: r?.billing_email || r?.primary_email || r?.email || null };
  };

  const docLines = (inv: Invoice) => {
    const ls = lines[inv.id] ?? [];
    return ls.length
      ? ls.map((l) => ({ description: l.description, tax: Math.round(l.amount_ugx * inv.vat_rate), amount: l.amount_ugx }))
      : [{ description: inv.period_label || catLabel(inv.category), tax: inv.vat_ugx, amount: inv.subtotal_ugx }];
  };

  const printInvoice = async (inv: Invoice) => {
    const p = await partyInfo(inv);
    await downloadFinanceDoc({
      kind: "invoice",
      number: inv.number ?? "DRAFT",
      partyName: inv.party_name,
      partyAddress: p.address,
      partyEmail: p.email,
      date: inv.issue_date,
      dueDate: inv.due_date,
      periodLabel: inv.period_label,
      contractLabel: contractTitle(inv),
      lines: docLines(inv),
      subtotal: inv.subtotal_ugx,
      tax: inv.vat_ugx,
      total: inv.total_ugx,
      vatRate: inv.vat_rate,
      vatExempt: !inv.vat_ugx,
      amountPaid: inv.amount_paid_ugx,
      status: inv.status,
    });
  };

  const sendInvoice = async (inv: Invoice, to: string) => {
    await emailInvoice({
      invoiceId: inv.id,
      to,
      clientName: inv.party_name,
      number: inv.number ?? "Invoice",
      period: inv.period_label,
      issueDate: inv.issue_date,
      dueDate: inv.due_date,
      subtotal: inv.subtotal_ugx,
      vat: inv.vat_ugx,
      total: inv.total_ugx,
      paid: inv.amount_paid_ugx,
      profile: await loadDocProfile(),
    });
    if (inv.status === "draft") await setStatus(inv, "sent");
    else load();
  };

  const openFile = async (path: string) => {
    const { data } = await supabase.storage.from("finance-files").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  if (!canSeeFinance) return null;
  /* Whoever enters a bill does not approve it: Finance enters and pays, leadership approves. */
  const canApprove = has("admin", "founder", "managing_director");

  return (
    <FinancePage
      title="Invoices."
      lede="What clients owe us, what suppliers billed us, and the bills that repeat."
      path="/app/finance/invoices"
      actions={
        <div className="flex flex-wrap gap-2">
          <button className={pill} onClick={runRecurring}>
            Raise recurring bills
          </button>
          <button className="ctl ctl-solid eyebrow px-4 py-2 focus-ring" onClick={async () => {
              const d = emptyDraft(tab);
              if (tab === "out") {
                const prof = await loadDocProfile();
                const due = new Date(`${d.issue_date}T12:00:00`);
                due.setDate(due.getDate() + (prof.invoice_due_days ?? 7));
                d.due_date = due.toISOString().slice(0, 10);
              }
              setDraft(d);
            }}>
            New {tab === "out" ? "invoice" : "bill"}
          </button>
        </div>
      }
    >
      <p className="mb-6 text-xs text-ink-soft">
        The letterhead, TIN, bank and mobile money details and who signs are set in{" "}
        <Link to="/app/finance/office" className="font-semibold text-signal underline-offset-2 hover:underline">Finance office</Link>.
      </p>
      <div className="flex flex-wrap items-center gap-2 mb-8">
        <button className={`tab-btn focus-ring ${tab === "out" ? "hero-ink" : ""}`} onClick={() => setTab("out")}>
          We issued
        </button>
        <button className={`tab-btn focus-ring ${tab === "in" ? "hero-ink" : ""}`} onClick={() => setTab("in")}>
          We received
        </button>
        <select
          aria-label="Filter by client"
          className="field min-h-11 w-full text-sm sm:w-auto sm:max-w-64"
          value={residentFilter}
          onChange={(e) => setResidentFilter(e.target.value)}
        >
          <option value="">All clients</option>
          {residents.map((resident) => (
            <option key={resident.id} value={resident.id}>
              {resident.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by contract"
          className="field min-h-11 w-full text-sm sm:w-auto sm:max-w-64"
          value={contractFilter}
          onChange={(e) => setContractFilter(e.target.value)}
        >
          <option value="">All contracts</option>
          {contracts
            .filter((c) => !residentFilter || c.resident_id === residentFilter)
            .map((c) => (
              <option key={c.key} value={c.key}>
                {c.party_name}, {c.title}
              </option>
            ))}
        </select>
      </div>

      <div className="mb-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label={tab === "out" ? "Clients owe" : "We owe"} value={cash(owed)} />
        <Metric label="Late" value={cash(late.reduce((a, x) => a + outstanding(x), 0))} hint={late.length ? `${late.length} past the due date` : "Nothing is late"} tone={late.length ? "signal" : "default"} />
        <Metric label="Drafts to finish" value={list.filter((x) => x.status === "draft").length} />
        <Metric label="On file" value={list.length} />
      </div>

      {draft && (
        <div className="surface rounded-2xl p-5 mb-10">
          <SectionHeading index="—" title={draft.direction === "out" ? "New invoice to a client" : "New bill we received"} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {draft.direction === "out" && (
              <label className="text-sm">
                <span className="eyebrow text-ink-faint">Prefill from a contract</span>
                <select className={field} value={draft.contract_id} onChange={(e) => prefillFromContract(e.target.value)}>
                  <option value="">No contract</option>
                  {contracts
                    .filter((c) => !["cancelled", "complete", "renewed", "archived"].includes(c.status))
                    .map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.party_name}, {c.title}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">{draft.direction === "out" ? "Client" : "Supplier"}</span>
              <input className={field} value={draft.party_name} onChange={(e) => setDraft({ ...draft, party_name: e.target.value })} placeholder={draft.direction === "out" ? "Client name" : "Google Workspace"} />
            </label>
            {draft.direction === "out" && (
              <label className="text-sm">
                <span className="eyebrow text-ink-faint">Linked client</span>
                <select
                  className={field}
                  value={draft.resident_id}
                  onChange={(e) => {
                    const residentId = e.target.value;
                    const name = residents.find((resident) => resident.id === residentId)?.name;
                    setDraft({ ...draft, resident_id: residentId, party_name: name ?? draft.party_name });
                  }}
                >
                  <option value="">None</option>
                  {residents.map((resident) => (
                    <option key={resident.id} value={resident.id}>
                      {resident.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Category</span>
              <select className={field} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {(draft.direction === "out" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {catLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Issue date</span>
              <input type="date" className={field} value={draft.issue_date} onChange={(e) => setDraft({ ...draft, issue_date: e.target.value })} />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Due date</span>
              <input type="date" className={field} value={draft.due_date} onChange={(e) => setDraft({ ...draft, due_date: e.target.value })} />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Period covered</span>
              <input className={field} value={draft.period_label} onChange={(e) => setDraft({ ...draft, period_label: e.target.value })} placeholder="Sep 2026" />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">VAT</span>
              <select className={field} value={draft.vatRate} onChange={(e) => setDraft({ ...draft, vatRate: Number(e.target.value) })}>
                <option value={0}>No VAT</option>
                <option value={0.18}>Add 18% VAT</option>
              </select>
            </label>
            <ScanField
              label="Invoice file"
              labelClass="eyebrow text-ink-faint"
              kind="paper"
              name={"invoice"}
              file={file}
              onChange={setFile}
            />
          </div>

          <div className="mt-5">
            <div className="eyebrow text-ink-faint mb-2">Lines</div>
            <div className="space-y-2">
              {draft.lines.map((l, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[1fr_90px_160px_auto] items-center">
                  <input
                    className={field}
                    value={l.description}
                    placeholder="What it is for"
                    onChange={(e) => {
                      const ls = [...draft.lines];
                      ls[i] = { ...l, description: e.target.value };
                      setDraft({ ...draft, lines: ls });
                    }}
                  />
                  <input
                    className={field}
                    type="number"
                    value={l.qty}
                    onChange={(e) => {
                      const ls = [...draft.lines];
                      ls[i] = { ...l, qty: Number(e.target.value) };
                      setDraft({ ...draft, lines: ls });
                    }}
                  />
                  <input
                    className={field}
                    type="number"
                    value={l.unit}
                    onChange={(e) => {
                      const ls = [...draft.lines];
                      ls[i] = { ...l, unit: Number(e.target.value) };
                      setDraft({ ...draft, lines: ls });
                    }}
                  />
                  <button
                    className={pill}
                    onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, x) => x !== i) })}
                    disabled={draft.lines.length === 1}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button className={`${pill} mt-2`} onClick={() => setDraft({ ...draft, lines: [...draft.lines, { description: "", qty: 1, unit: 0 }] })}>
              Add line
            </button>
          </div>

          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.recurring} onChange={(e) => setDraft({ ...draft, recurring: e.target.checked })} />
            This repeats every month
            {draft.recurring && (
              <input
                type="number"
                min={1}
                max={28}
                className="w-20 rounded-lg border border-rule bg-paper-raised px-2 py-1 text-sm"
                value={draft.recur_day}
                onChange={(e) => setDraft({ ...draft, recur_day: Number(e.target.value) })}
              />
            )}
            {draft.recurring && <span className="text-ink-faint text-xs">day of the month</span>}
          </label>

          <label className="text-sm block mt-3">
            <span className="eyebrow text-ink-faint">Note</span>
            <textarea className={field} rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-sm text-ink-soft">
              Subtotal <Money amount={draftTotals?.subtotal ?? 0} /> · VAT <Money amount={draftTotals?.vat ?? 0} /> · Total{" "}
              <Money amount={draftTotals?.total ?? 0} className="font-semibold" />
            </span>
            <button className="ctl ctl-solid eyebrow px-4 py-2.5 focus-ring ml-auto" disabled={busy} onClick={save}>
              Save
            </button>
            <button className={pill} onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {settle && (
        <div id="settle-form" className="surface scroll-mt-24 rounded-2xl p-5 mb-3.5">
          <SectionHeading index="—" title={`Money in from ${settle.inv.party_name}`} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Account it landed in</span>
              <select className={field} value={settle.wallet} onChange={(e) => setSettle({ ...settle, wallet: e.target.value })}>
                <option value="">Choose</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Amount</span>
              <input className={field} type="number" value={settle.amount} onChange={(e) => setSettle({ ...settle, amount: e.target.value })} />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Transaction ID</span>
              <input className={field} value={settle.reference} onChange={(e) => setSettle({ ...settle, reference: e.target.value })} />
            </label>
            <label className="text-sm">
              <span className="eyebrow text-ink-faint">Comment</span>
              <input className={field} value={settle.note} onChange={(e) => setSettle({ ...settle, note: e.target.value })} />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button className="ctl ctl-solid eyebrow px-4 py-2.5 focus-ring" disabled={busy} onClick={doSettle}>
              Record it
            </button>
            <button className={pill} onClick={() => setSettle(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <ListCard
        title={tab === "out" ? "Client invoices" : "Supplier bills"}
        hint={`${list.length} on file`}
        empty="Nothing here yet."
        group={(r) => (r.tag2?.value === "Late" ? "Late" : r.tag)}
        rows={list.map((inv) => {
          const open = inv.status !== "paid" && inv.status !== "void", overdue = isOverdue(inv);
          const about = [inv.number ?? "No number yet", contractTitle(inv) || inv.period_label || catLabel(inv.category), inv.due_date ? `due ${dayLabel(inv.due_date)}` : "", inv.recurring ? "every month" : ""].filter(Boolean).join(", ");
          return {
            key: inv.id,
            title: inv.party_name,
            sub: about,
            find: `${residentName(inv.resident_id) ?? ""} ${inv.note ?? ""}`,
            tag: INVOICE_STATUS_LABEL[inv.status],
            tone: INVOICE_TONE[inv.status],
            tag2: overdue ? { value: "Late", tone: "stop" as const } : null,
            amount: open && inv.amount_paid_ugx ? `${cash(outstanding(inv))} left` : cash(inv.total_ugx),
            action: (
              <>
                {inv.direction === "out" && open && inv.status !== "draft" && (
                  <button type="button" className="tab-btn focus-ring" onClick={() => setSettle({ inv, wallet: "", amount: String(outstanding(inv)), reference: "", note: "" })}>Record money in</button>
                )}
                <button type="button" className="tab-btn focus-ring" aria-expanded={openId === inv.id} onClick={() => setOpenId(openId === inv.id ? null : inv.id)}>{openId === inv.id ? "Close" : "Open"}</button>
              </>
            ),
            below: openId === inv.id ? (
              <div className="mt-3 space-y-3 rounded-xl bg-paper-sunken/60 p-4">
                <ul className="text-sm text-ink-soft space-y-1">
                  {(lines[inv.id] ?? []).map((l) => (
                    <li key={l.id} className="flex gap-3">
                      <span>{l.description}</span>
                      <span className="text-ink-faint">
                        {l.qty} × <Money amount={l.unit_price_ugx} />
                      </span>
                      <Money amount={l.amount_ugx} className="ml-auto" />
                    </li>
                  ))}
                </ul>
                <div className="text-sm text-ink-soft">
                  Issued {dayLabel(inv.issue_date)}
                  {inv.due_date ? ` · due ${dayLabel(inv.due_date)}` : ""} · paid <Money amount={inv.amount_paid_ugx} /> · outstanding{" "}
                  <Money amount={outstanding(inv)} className="font-semibold" />
                </div>
                {inv.note && <p className="text-sm text-ink-soft">{inv.note}</p>}
                {inv.last_emailed_at && (
                  <p className="text-xs text-ink-faint">
                    Last emailed {dayLabel(inv.last_emailed_at.slice(0, 10))}{inv.last_emailed_to ? ` to ${inv.last_emailed_to}` : ""}.
                  </p>
                )}
                {inv.direction === "out" && (
                  <InvoiceReceipts
                    inv={inv}
                    canEmail
                    party={async () => {
                      const p = await partyInfo(inv);
                      return { name: inv.party_name, address: p.address, email: p.email };
                    }}
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  {inv.file_path && (
                    <button className={pill} onClick={() => inv.file_path && openFile(inv.file_path)}>
                      Open file
                    </button>
                  )}
                  {inv.direction === "out" && (
                    <>
                      <button className={pill} onClick={() => printInvoice(inv)}>
                        download PDF
                      </button>
                      {inv.status !== "void" && (
                        <EmailDocButton label="Email invoice" resolveDefault={async () => (await partyInfo(inv)).email} send={(to) => sendInvoice(inv, to)} />
                      )}
                      {inv.status === "draft" && (
                        <button className={pill} onClick={() => setStatus(inv, "sent")}>
                          Mark sent
                        </button>
                      )}
                      {inv.status !== "paid" && inv.status !== "void" && (
                        <button
                          className={pill}
                          onClick={() => setSettle({ inv, wallet: "", amount: String(outstanding(inv)), reference: "", note: "" })}
                        >
                          Record money in
                        </button>
                      )}
                    </>
                  )}
                  {inv.direction === "in" && inv.status === "draft" && !canApprove && <span className="self-center text-sm text-ink-soft">A founder approves this next.</span>}
                  {inv.direction === "in" && inv.status === "draft" && canApprove && (
                    <button className={pill} onClick={() => setStatus(inv, "approved")}>
                      Approve for payment
                    </button>
                  )}
                  {inv.direction === "in" && inv.status === "approved" && (
                    <span className="text-xs text-ink-faint self-center">Waiting on the payment board, released with a PIN.</span>
                  )}
                  {inv.status !== "void" && inv.status !== "paid" && (
                    <button className={pill} onClick={() => setStatus(inv, "void")}>
                      Void
                    </button>
                  )}
                </div>
              </div>
            ) : null,
          };
        })}
      />
    </FinancePage>
  );
}
