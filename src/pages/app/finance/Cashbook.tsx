import ScanField from "@/components/system/ScanField";
import AttachFile from "@/components/system/AttachFile";
import CashbookSheet, { type SheetLine } from "@/components/finance/CashbookSheet";
import { missingReceipts } from "@/lib/receipts";
import PhoneCashbook, { type PhoneBookFilter } from "@/components/phone/PhoneCashbook";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { toast } from "sonner";
import FinancePage from "@/components/finance/FinancePage";
import MonthClose from "@/components/finance/MonthClose";
import ContractDetail from "@/components/legal/ContractDetail";
import { SectionHeading, Money, SearchInput, SelectFilter, StatusChip } from "@/components/system";
import { useMyRoles } from "@/hooks/useMyRoles";
import {
  CAPEX_CATEGORIES,
  COUNTERPARTY_KINDS,
  INCOME_CATEGORIES,
  NON_COST_CATEGORIES,
  OPEX_CATEGORIES,
  SOURCE_LABEL,
  SPEND_LABEL,
  TAX_DISCLAIMER,
  TAX_HEADLINES,
  catLabel,
  csv,
  dayLabel,
  download,
  monthBounds,
  spendKind,
  taxRule,
  todayISO,
} from "@/lib/finance";

type Wallet = { id: string; name: string; kind: string; active: boolean; sort: number };
type Entry = {
  id: string;
  wallet_id: string;
  direction: string;
  amount_ugx: number;
  entry_date: string;
  category: string;
  counterparty_name: string;
  counterparty_kind: string;
  resident_id: string | null;
  project_id: string | null;
  note: string | null;
  reference: string | null;
  attachment_path: string | null;
  transaction_id: string | null;
  reverses_id: string | null;
  resident_contract_id: string | null;
  invoice_id: string | null;
};
type Contract = { id: string; resident_id: string; title: string | null; contract_type: string | null; status: string | null };
type Inv = { id: string; number: string | null; resident_id: string | null; resident_contract_id: string | null; total_ugx: number; amount_paid_ugx: number; status: string };
const contractLabel = (c?: Contract) => (c ? c.title || catLabel(c.contract_type || "contract") : "Contract");
type Txn = {
  id: string;
  txn_ref: string;
  source_kind: string;
  payee_name: string;
  amount_ugx: number;
  method: string | null;
  method_reference: string | null;
  invoice_no: string | null;
  invoice_path: string | null;
  paid_at: string;
};
type Resident = { id: string; name: string };
type Project = { id: string; title: string };

const field =
  "mt-1.5 w-full rounded-lg border border-rule bg-paper-raised px-3 py-2 text-sm outline-none press focus:border-signal focus:ring-4 focus:ring-signal/10";
const pill = "press rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs font-semibold focus-ring disabled:opacity-50";
const solid = "press rounded-full border border-signal bg-signal text-paper px-4 py-2 text-xs font-semibold focus-ring disabled:opacity-50";

const spendTone = (k: string): "violet" | "amber" | "neutral" =>
  k === "capex" ? "violet" : k === "opex" ? "amber" : "neutral";
const spendChip = (k: string) => (k === "capex" ? "Capital" : k === "opex" ? "Running cost" : "Not a cost");

export default function Cashbook() {
  const { require: requirePin } = useFinanceLock();
  const { canSeeFinance, has } = useMyRoles();
  const canLog = canSeeFinance || has("admin", "founder");

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [opening, setOpening] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [rows, setRows] = useState<Entry[]>([]);
  const [txns, setTxns] = useState<Record<string, Txn>>({});
  const [residents, setResidents] = useState<Resident[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [invoices, setInvoices] = useState<Inv[]>([]);
  const [contractId, setContractId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [linking, setLinking] = useState<Entry | null>(null);
  const [viewContract, setViewContract] = useState<string | null>(null);
  const [linkResident, setLinkResident] = useState("");
  const [linkContract, setLinkContract] = useState("");
  const [linkInvoice, setLinkInvoice] = useState("");

  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [dirFilter, setDirFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [q, setQ] = useState("");

  const [open, setOpen] = useState<"entry" | null>(null);
  const [busy, setBusy] = useState(false);

  // entry form
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [walletId, setWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState("general");
  const [who, setWho] = useState("");
  const [whoKind, setWhoKind] = useState("supplier");
  const [tagged, setTagged] = useState("");
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [tid, setTid] = useState("");
  const [charge, setCharge] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const { from, to } = monthBounds(month);
    const [w, b, e, r, p, t, rc, inv] = await Promise.all([
      supabase.from("wallets").select("id, name, kind, active, sort").order("sort"),
      supabase
        .from("cashbook_entries")
        .select("direction, amount_ugx, category")
        .lt("entry_date", from)
        .limit(100000),
      supabase
        .from("cashbook_entries")
        .select("*")
        .gte("entry_date", from)
        .lt("entry_date", to)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.rpc("resident_options"),
      supabase.from("projects").select("id, title").order("title"),
      supabase
        .from("transactions")
        .select("id, txn_ref, source_kind, payee_name, amount_ugx, method, method_reference, invoice_no, invoice_path, paid_at")
        .gte("paid_at", `${from}T00:00:00`)
        .lt("paid_at", `${to}T00:00:00`),
      supabase.from("resident_contracts").select("id, resident_id, title, contract_type, status").order("created_at", { ascending: false }),
      supabase
        .from("invoices")
        .select("id, number, resident_id, resident_contract_id, total_ugx, amount_paid_ugx, status")
        .eq("direction", "out")
        .order("issue_date", { ascending: false })
        .limit(2000),
    ]);
    setContracts((rc.data as Contract[]) ?? []);
    setInvoices((inv.data as Inv[]) ?? []);
    setWallets((w.data as Wallet[]) ?? []);
    setOpening(
      ((b.data as { direction: string; amount_ugx: number; category: string }[]) ?? [])
        .filter((x) => x.category !== "transfer")
        .reduce((sum, x) => sum + (x.direction === "in" ? 1 : -1) * Number(x.amount_ugx), 0)
    );
    setRows((e.data as Entry[]) ?? []);
    setResidents(((r.data as Resident[]) ?? []).map((x) => ({ id: x.id, name: x.name })));
    setProjects((p.data as Project[]) ?? []);
    const map: Record<string, Txn> = {};
    ((t.data as Txn[]) ?? []).forEach((x) => (map[x.id] = x));
    setTxns(map);
    if (!walletId && w.data?.length) setWalletId((w.data as Wallet[])[0].id);
    setLoading(false);
  }, [month, walletId]);

  useEffect(() => {
    load();
  }, [load]);


  const noReceipt = useMemo(() => missingReceipts(rows, txns), [rows, txns]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (r.category === "transfer") return false;
      if (dirFilter !== "all" && r.direction !== dirFilter) return false;
      if (kindFilter !== "all") {
        if (r.direction !== "out") return false;
        if (spendKind(r.category) !== kindFilter) return false;
      }
      if (sourceFilter === "board" && !r.transaction_id) return false;
      if (sourceFilter === "manual" && r.transaction_id) return false;
      if (sourceFilter === "norec" && !noReceipt.has(r.id)) return false;
      if (!needle) return true;
      const txn = r.transaction_id ? txns[r.transaction_id] : undefined;
      return [r.counterparty_name, r.note, r.reference, r.category, txn?.txn_ref]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [rows, dirFilter, kindFilter, sourceFilter, q, txns, noReceipt]);

  /** Oldest first, with a running balance carried from the opening balance. */
  const ledger = useMemo(() => {
    const asc = [...filtered].reverse();
    let bal = opening;
    return asc.map((r) => {
      bal += r.direction === "in" ? r.amount_ugx : -r.amount_ugx;
      return { r, bal };
    });
  }, [filtered, opening]);
  const balanceOf = useMemo(() => Object.fromEntries(ledger.map((l) => [l.r.id, l.bal])), [ledger]);
  const closing = ledger.length ? ledger[ledger.length - 1].bal : opening;

  const totals = useMemo(() => {
    let inn = 0;
    let out = 0;
    let capex = 0;
    let opex = 0;
    let neither = 0;
    let taxable = 0;
    let notTaxable = 0;
    filtered.forEach((r) => {
      if (r.direction === "in") {
        inn += r.amount_ugx;
        const rule = taxRule(r.category);
        if (rule.income === "taxable") taxable += r.amount_ugx;
        else notTaxable += r.amount_ugx;
      } else {
        out += r.amount_ugx;
        const k = spendKind(r.category);
        if (k === "capex") capex += r.amount_ugx;
        else if (k === "opex") opex += r.amount_ugx;
        else neither += r.amount_ugx;
      }
    });
    return { inn, out, net: inn - out, capex, opex, neither, taxable, notTaxable };
  }, [filtered]);

  /** One row per category used this month, with its Uganda tax treatment. */
  const taxRows = useMemo(() => {
    const byCat: Record<string, { cat: string; direction: string; total: number; count: number }> = {};
    filtered.forEach((r) => {
      const key = `${r.direction}:${r.category}`;
      byCat[key] ??= { cat: r.category, direction: r.direction, total: 0, count: 0 };
      byCat[key].total += r.amount_ugx;
      byCat[key].count += 1;
    });
    return Object.values(byCat).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const fromBoard = filtered.filter((r) => r.transaction_id);
  const unlinkedTxns = Object.values(txns).filter((t) => !rows.some((r) => r.transaction_id === t.id));

  const resetEntry = () => {
    setAmount("");
    setWho("");
    setNote("");
    setReference("");
    setTid("");
    setCharge("");
    setTagged("");
    setContractId("");
    setInvoiceId("");
    setFile(null);
  };

  const toggleMatched = async (id: string, on: boolean) => {
    if (!(await requirePin())) return;
    const { error } = await supabase.rpc("set_entry_reconciled", { _id: id, _on: on });
    if (error) return toast.error(error.message);
    load();
  };

  const saveEntry = async () => {
    if (!(await requirePin())) return;
    const amt = Math.round(Number(amount));
    if (!walletId || !amt || amt <= 0) return toast.error("Enter a real amount.");
    if (!who.trim()) return toast.error(direction === "in" ? "Who sent the money?" : "Who was paid?");
    const isMomo = wallets.find((w) => w.id === walletId)?.kind === "mobile_money";
    if (isMomo && !tid.trim()) return toast.error("Mobile money needs a transaction ID (TID).");
    setBusy(true);
    let path: string | null = null;
    if (file) {
      const clean = file.name.replace(/[^\w.\-]+/g, "-");
      path = `${new Date().getFullYear()}/${crypto.randomUUID()}-${clean}`;
      const up = await supabase.storage.from("cashbook-receipts").upload(path, file);
      if (up.error) {
        setBusy(false);
        return toast.error(up.error.message);
      }
    }
    const { data: newId, error } = await supabase.rpc("log_cashbook_entry", {
      _wallet_id: walletId,
      _direction: direction,
      _amount: amt,
      _entry_date: date,
      _category: category,
      _counterparty_name: who,
      _counterparty_kind: whoKind,
      _resident_id: tagged.startsWith("r:") ? tagged.slice(2) : undefined,
      _project_id: tagged.startsWith("p:") ? tagged.slice(2) : undefined,
      _note: note || undefined,
      _reference: reference || undefined,
      _attachment_path: path ?? undefined,
    });
    if (!error && newId && (tid.trim() || Number(charge) > 0)) {
      const d = await supabase.rpc("set_entry_payment_details", {
        _id: newId as string,
        _tid: tid.trim(),
        _charge: Math.round(Number(charge) || 0),
      });
      if (d.error) toast.error(`Logged, but TID/charge not saved: ${d.error.message}`);
    }
    if (!error && newId && (contractId || invoiceId)) {
      const l = await supabase.rpc("link_cashbook_entry", {
        _entry_id: newId as string,
        _contract_id: contractId || null,
        _invoice_id: invoiceId || null,
      } as never);
      if (l.error) toast.error(`Logged, but not linked: ${l.error.message}`);
    }
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Logged in the cashbook.");
    resetEntry();
    setOpen(null);
    load();
  };

  const reverse = async (row: Entry) => {
    if (!(await requirePin())) return;
    const reason = window.prompt("Why is this being reversed?");
    if (!reason) return;
    const { error } = await supabase.rpc("reverse_cashbook_entry", { _id: row.id, _reason: reason });
    if (error) return toast.error(error.message);
    toast.success("Reversed, both lines stay on the record.");
    load();
  };

  const openLink = (row: Entry) => {
    setLinking(row);
    setLinkResident(row.resident_id ?? "");
    setLinkContract(row.resident_contract_id ?? "");
    setLinkInvoice(row.invoice_id ?? "");
  };
  const saveLink = async () => {
    if (!linking) return;
    if (!(await requirePin())) return;
    const { error } = await supabase.rpc("link_cashbook_entry", {
      _entry_id: linking.id,
      _contract_id: linkContract || null,
      _invoice_id: linkInvoice || null,
    } as never);
    if (error) return toast.error(error.message);
    toast.success(linkContract || linkInvoice ? "Linked." : "Link removed.");
    setLinking(null);
    load();
  };
  /* ---- the phone cashbook: its own filter, and a balance that never changes with it ---- */
  const [phoneFilter, setPhoneFilter] = useState<PhoneBookFilter>(() =>
    new URLSearchParams(window.location.search).get("show") === "norec" ? "norec" : "all",
  );
  const [fullBook, setFullBook] = useState(false);
  const phone = useMemo(() => {
    let bal = opening, inn = 0, out = 0;
    const lines = rows
      .filter((r) => r.category !== "transfer")
      .reverse()
      .map((r) => {
        const isIn = r.direction === "in";
        bal += isIn ? r.amount_ugx : -r.amount_ugx;
        if (isIn) inn += r.amount_ugx;
        else out += r.amount_ugx;
        return {
          id: r.id, name: r.counterparty_name || "Not recorded", detail: r.note || catLabel(r.category), date: dayLabel(r.entry_date), dir: r.direction,
          amount: r.amount_ugx, balance: bal, matched: !!(r as { reconciled_at?: string | null }).reconciled_at,
          hasReceipt: !!(r.attachment_path || (r.transaction_id && txns[r.transaction_id]?.invoice_path)), needsReceipt: noReceipt.has(r.id), reversal: !!r.reverses_id,
        };
      })
      .reverse();
    return { lines, inn, out, closing: bal };
  }, [rows, opening, txns, noReceipt]);
  /* ---- the sheet on a computer: every line, oldest first, with the true running balance ---- */
  const [showTotals, setShowTotals] = useState(false);
  const sheet = useMemo<SheetLine[]>(() => {
    const more = Object.fromEntries(phone.lines.map((l) => [l.id, l]));
    const acct = Object.fromEntries(wallets.map((w) => [w.id, w.name]));
    return rows.filter((r) => more[r.id]).reverse().map((r) => {
      const x = r as Entry & { doc_number?: string; tid?: string }, l = more[r.id], txn = r.transaction_id ? txns[r.transaction_id] : undefined, isIn = r.direction === "in";
      const deal = contracts.find((c) => c.id === r.resident_contract_id);
      return {
        id: r.id, date: new Date(`${r.entry_date.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), number: x.doc_number ?? "", who: r.counterparty_name || "Not recorded",
        what: r.note ?? "", category: catLabel(r.category), account: acct[r.wallet_id] ?? "", in: isIn ? r.amount_ugx : null, out: isIn ? null : r.amount_ugx, balance: l.balance, matched: l.matched,
        receipt: l.hasReceipt ? "yes" : l.needsReceipt ? "missing" : "not needed", tid: x.tid ?? "", reference: r.reference || txn?.txn_ref || "",
        invoice: r.invoice_id ? invoices.find((i) => i.id === r.invoice_id)?.number ?? "Draft" : "", contract: deal ? contractLabel(deal) : "", reversal: !!r.reverses_id, fromBoard: !!r.transaction_id,
      };
    });
  }, [rows, phone, wallets, txns, contracts, invoices]);
  const byId = (id: string) => rows.find((x) => x.id === id);
  const phoneShown = phone.lines.filter((l) =>
    phoneFilter === "all" ? true : phoneFilter === "open" ? !l.matched : phoneFilter === "norec" ? l.needsReceipt : l.dir === phoneFilter,
  );

  const contractById = useMemo(() => Object.fromEntries(contracts.map((c) => [c.id, c])), [contracts]);
  const invoiceById = useMemo(() => Object.fromEntries(invoices.map((i) => [i.id, i])), [invoices]);
  const canLink = canLog || has("managing_director");

  /** Adds the receipt to a line already in the book. */
  const addReceipt = async (r: Entry, f: File) => {
    const path = `${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]+/g, "-")}`;
    const up = await supabase.storage.from("cashbook-receipts").upload(path, f);
    if (up.error) return toast.error(up.error.message);
    const { data, error } = await supabase.from("cashbook_entries").update({ attachment_path: path }).eq("id", r.id).select("id");
    if (error || !data?.length) return toast.error(error?.message ?? "The receipt was not saved.");
    toast.success("Receipt saved.");
    load();
  };

  const openReceipt = async (path: string, bucket = "cashbook-receipts") => {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
    if (error || !data) return toast.error(error?.message ?? "Could not open that file.");
    window.open(data.signedUrl, "_blank");
  };

  const exportCsv = () => {
    download(
      `cashbook-${month}.csv`,
      csv([
        [
          "Date",
          "Particulars",
          "Debit (in) UGX",
          "Credit (out) UGX",
          "Balance UGX",
          "Category",
          "Capital or running",
          "Tax treatment",
          "VAT",
          "Withholding tax",
          "Who",
          "Reference",
          "Payment ref",
          "Note",
        ],
        ...filtered.map((r) => {
          const rule = taxRule(r.category);
          return [
            r.entry_date,
            r.counterparty_name,
            r.direction === "in" ? r.amount_ugx : "",
            r.direction === "out" ? r.amount_ugx : "",
            balanceOf[r.id] ?? "",
            catLabel(r.category),
            r.direction === "in" ? (rule.income === "taxable" ? "Taxable income" : "Not income") : SPEND_LABEL[rule.spend],
            rule.treatment,
            rule.vat,
            rule.wht,
            r.counterparty_name,
            r.reference ?? "",
            r.transaction_id ? txns[r.transaction_id]?.txn_ref ?? "" : "",
            r.note ?? "",
          ];
        }),
      ])
    );
  };

  const activeRule = taxRule(category);
  const tagResident = tagged.startsWith("r:") ? tagged.slice(2) : "";

  return (
    <FinancePage
      title="Cashbook."
      lede="Every shilling in and out, dated, categorised, tied to the payment board and read against Ugandan tax."
      path="/app/finance/cashbook"
      phoneBare
      actions={
        canLog ? (
          <>
            <button className={solid} onClick={() => setOpen("entry")}>
              Log an entry
            </button>
          </>
        ) : null
      }
    >
      <div className="md:hidden">
        <PhoneCashbook
          month={month}
          onMonth={setMonth}
          closing={phone.closing}
          inn={phone.inn}
          out={phone.out}
          entries={phoneShown}
          filter={phoneFilter}
          onFilter={setPhoneFilter}
          counts={{ open: phone.lines.filter((l) => !l.matched).length, norec: noReceipt.size }}
          canLog={canLog}
          onLog={() => setOpen("entry")}
          onMatch={toggleMatched}
          onReceipt={(id) => {
            const r = rows.find((x) => x.id === id);
            if (r?.attachment_path) openReceipt(r.attachment_path);
            else if (r?.transaction_id && txns[r.transaction_id]?.invoice_path) openReceipt(txns[r.transaction_id].invoice_path as string, "finance-files");
          }}
          onAttach={async (id, f) => {
            const r = rows.find((x) => x.id === id);
            if (r) await addReceipt(r, f);
          }}
        />
        <button className={`${pill} my-5 min-h-12 w-full text-sm`} onClick={() => setFullBook((v) => !v)} aria-expanded={fullBook}>
          {fullBook ? "Hide the full cashbook" : "Open the full cashbook"}
        </button>
      </div>
      <div className="max-md:hidden">
        <CashbookSheet
          month={month} onMonth={setMonth} lines={sheet} opening={opening} canLog={canLog} canLink={canLink}
          showTotals={showTotals} showHelp={showHelp} onTotals={() => setShowTotals((v) => !v)} onHelp={() => setShowHelp((v) => !v)}
          onNew={() => setOpen("entry")} onMatch={toggleMatched} onExport={exportCsv}
          onLink={(id) => { const r = byId(id); if (r) openLink(r); }}
          onReverse={(id) => { const r = byId(id); if (r) reverse(r); }}
          onReceipt={(id) => { const r = byId(id); if (r?.attachment_path) openReceipt(r.attachment_path); else if (r?.transaction_id && txns[r.transaction_id]?.invoice_path) openReceipt(txns[r.transaction_id].invoice_path as string, "finance-files"); }}
          attach={(id) => { const r = byId(id); return r ? <AttachFile text="Add receipt" title="Scan the receipt" kind="receipt" name={`receipt ${r.counterparty_name} ${r.entry_date}`} onFile={(f) => addReceipt(r, f)} /> : null; }}
        />
      </div>
      <div className={fullBook ? undefined : "max-md:hidden"}>
      <section className={`mb-6 rounded-2xl border border-rule bg-paper-raised p-4 ${showHelp ? "" : "md:hidden"}`}>
        <button className={pill} onClick={() => setShowHelp((v) => !v)} data-finance-allow>
          {showHelp ? "Hide how the cashbook works" : "How the cashbook works"}
        </button>
        {showHelp && (
          <div className="mt-4 grid gap-4 text-sm text-ink-soft md:grid-cols-2">
            <div>
              <h3 className="mb-1 font-semibold text-ink">Reading the table</h3>
              <p>Each line is one movement of money. Debit (in) is money we received, credit (out) is money we paid. The balance column is the running total after that line, starting from the balance carried forward from last month.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold text-ink">Numbers</h3>
              <p>The system numbers every line. RCT is money in, EXP is money out and TRF is a transfer, for example S9926RCTA041. Nobody types or reuses a number.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold text-ink">TID and charges</h3>
              <p>Mobile money always needs the transaction ID (TID) from the SMS. Put any bank or mobile money fee in the charge box. It is saved as its own line, so the main amount stays exact.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold text-ink">Transfers</h3>
              <p>Moving money between our own accounts goes through Finance, Accounts, Transfer. It shows on both accounts and never counts as income or spending.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold text-ink">Mistakes</h3>
              <p>Lines are never deleted. Press reverse, give a reason, and an opposite line cancels it. Both stay visible so the history is honest.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold text-ink">Matching and closing the month</h3>
              <p>Press match on each line once you see it on the bank or mobile money statement. When every line is matched, Finance and a Co-founder sign off and the month locks. Only a Co-founder can reopen it.</p>
            </div>
            <div className="md:col-span-2">
              <h3 className="mb-1 font-semibold text-ink">Links</h3>
              <p>Client payments should be linked to their contract or invoice. Paying an invoice from Invoices does this for you. Press link on older lines to connect them, and the client's balance updates straight away.</p>
            </div>
          </div>
        )}
      </section>
      <section className={`mb-10 ${showTotals ? "" : "md:hidden"}`}>
        <SectionHeading index="01" title="This month at a glance" hint="Capital, running costs and income" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Money in", value: totals.inn, hint: `${totals.taxable.toLocaleString("en-UG")} taxable` },
            { label: "Money out", value: totals.out, hint: `${totals.neither.toLocaleString("en-UG")} not a cost` },
            { label: "Capital spend", value: totals.capex, hint: "Written off over years" },
            { label: "Running costs", value: totals.opex, hint: "Deducted this year" },
            { label: "Difference", value: totals.net, hint: "In minus out" },
          ].map((s) => (
            <div key={s.label} className="surface card-lift rounded-sm p-4">
              <div className="eyebrow text-ink-faint">{s.label}</div>
              <div className="display text-2xl mt-2">
                <Money amount={s.value} />
              </div>
              <div className="mt-1 text-[11px] text-ink-soft">{s.hint}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <div className="md:hidden">
        <SectionHeading
          index="02"
          title="The cashbook"
          hint={`In ${totals.inn.toLocaleString("en-UG")} · Out ${totals.out.toLocaleString("en-UG")}`}
        />
        <div className="flex flex-wrap items-end gap-3 mb-5">
          <label className="text-xs">
            <span className="eyebrow text-ink-faint">Month</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={field} />
          </label>
          <SelectFilter
            label="Direction"
            value={dirFilter}
            onChange={setDirFilter}
            options={[
              { value: "all", label: "In and out" },
              { value: "in", label: "Money in" },
              { value: "out", label: "Money out" },
            ]}
          />
          <SelectFilter
            label="Kind of spend"
            value={kindFilter}
            onChange={setKindFilter}
            options={[
              { value: "all", label: "Everything" },
              { value: "capex", label: "Capital (capex)" },
              { value: "opex", label: "Running costs (opex)" },
              { value: "neither", label: "Not a cost" },
            ]}
          />
          <SelectFilter
            label="Source"
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[
              { value: "all", label: "Any source" },
              { value: "board", label: "From the payment board" },
              { value: "manual", label: "Logged by hand" },
              { value: "norec", label: `No receipt (${noReceipt.size})` },
            ]}
          />
          <div className="min-w-[200px] flex-1">
            <SearchInput value={q} onChange={setQ} placeholder="Name, note, reference or payment ref" />
          </div>
          <button className={pill} onClick={exportCsv} disabled={!filtered.length}>
            Export
          </button>
        </div>

        </div>
        <div id="month-close"><MonthClose
          month={month}
          total={rows.length}
          ticked={rows.filter((x) => (x as { reconciled_at?: string | null }).reconciled_at).length}
          onChanged={load}
        /></div>
        <div className="surface rounded-sm overflow-x-auto md:hidden">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="rule-b text-left">
                <th className="eyebrow text-ink-faint px-3 py-2 w-24">Date</th>
                <th className="eyebrow text-ink-faint px-3 py-2">Particulars</th>
                <th className="eyebrow text-ink-faint px-3 py-2">Ref</th>
                <th className="eyebrow text-ink-faint px-3 py-2 text-right">Debit (in)</th>
                <th className="eyebrow text-ink-faint px-3 py-2 text-right">Credit (out)</th>
                <th className="eyebrow text-ink-faint px-3 py-2 text-right">Balance</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              <tr className="rule-b bg-paper-sunk/40">
                <td className="px-3 py-2 num text-xs text-ink-soft">{dayLabel(monthBounds(month).from)}</td>
                <td className="px-3 py-2 font-medium" colSpan={4}>Balance brought forward</td>
                <td className="px-3 py-2 text-right num font-semibold">{opening.toLocaleString("en-UG")}</td>
                <td />
              </tr>
              {[...filtered].reverse().map((r) => {
                const rule = taxRule(r.category);
                const txn = r.transaction_id ? txns[r.transaction_id] : undefined;
                const bal = balanceOf[r.id];
                return (
                  <tr key={r.id} className="rule-b align-top">
                    <td className="px-3 py-2 num text-xs text-ink-soft whitespace-nowrap">{dayLabel(r.entry_date)}</td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.counterparty_name || "—"}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-soft">
                        <span>{catLabel(r.category)}</span>
                        {r.direction === "out" ? (
                          <StatusChip tone={spendTone(rule.spend)} value={spendChip(rule.spend)} />
                        ) : (
                          <StatusChip
                            tone={rule.income === "taxable" ? "violet" : "neutral"}
                            value={rule.income === "taxable" ? "Taxable" : "Not income"}
                          />
                        )}
                        {r.reverses_id && <StatusChip tone="stop" value="Reversal" />}
                        {r.resident_contract_id && (
                          <button
                            onClick={() => setViewContract(r.resident_contract_id)}
                            className="rounded-full border border-rule px-2 py-0.5 text-signal focus-ring"
                          >
                            {contractLabel(contractById[r.resident_contract_id])}
                          </button>
                        )}
                        {r.invoice_id && (
                          <Link to="/app/finance/invoices" className="rounded-full border border-rule px-2 py-0.5 text-signal focus-ring">
                            Invoice {invoiceById[r.invoice_id]?.number ?? "draft"}
                          </Link>
                        )}
                        {r.transaction_id && (
                          <Link to="/app/finance/payments" className="text-signal focus-ring">
                            Payment board{txn?.method ? ` · ${txn.method}` : ""}
                          </Link>
                        )}
                      </div>
                      {r.note && <div className="mt-1 text-xs text-ink-soft">{r.note}</div>}
                    </td>
                    <td className="px-3 py-2 num text-[11px] text-ink-faint">
                      <div className="font-medium text-ink-soft">{(r as { doc_number?: string }).doc_number ?? "—"}</div>
                      {(r.reference || txn?.txn_ref) && <div>{r.reference || txn?.txn_ref}</div>}
                      {(r as { tid?: string }).tid && <div>TID {(r as { tid?: string }).tid}</div>}
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {r.direction === "in" ? r.amount_ugx.toLocaleString("en-UG") : ""}
                    </td>
                    <td className="px-3 py-2 text-right num">
                      {r.direction === "out" ? r.amount_ugx.toLocaleString("en-UG") : ""}
                    </td>
                    <td className={`px-3 py-2 text-right num font-semibold ${bal < 0 ? "text-signal" : ""}`}>
                      {bal?.toLocaleString("en-UG")}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {canLog && (
                        <button
                          className={`${pill} mr-1 ${(r as { reconciled_at?: string | null }).reconciled_at ? "border-signal text-signal" : ""}`}
                          title="Seen on the statement"
                          onClick={() => toggleMatched(r.id, !(r as { reconciled_at?: string | null }).reconciled_at)}
                        >
                          {(r as { reconciled_at?: string | null }).reconciled_at ? "✓ matched" : "match"}
                        </button>
                      )}
                      {r.attachment_path && (
                        <button className={pill} onClick={() => openReceipt(r.attachment_path as string)}>
                          receipt
                        </button>
                      )}
                      {!r.attachment_path && txn?.invoice_path && (
                        <button className={pill} onClick={() => openReceipt(txn.invoice_path as string, "finance-files")}>
                          receipt
                        </button>
                      )}
                      {canLog && noReceipt.has(r.id) && (
                        <AttachFile
                          text="add receipt"
                          title="Scan the receipt"
                          kind="receipt"
                          name={`receipt ${r.counterparty_name} ${r.entry_date}`}
                          onFile={(f) => addReceipt(r, f)}
                        />
                      )}
                      {canLink && (
                        <button className={`${pill} ml-1`} onClick={() => openLink(r)}>
                          {r.resident_contract_id || r.invoice_id ? "relink" : "link"}
                        </button>
                      )}
                      {canLog && !r.reverses_id && (
                        <button className={`${pill} ml-1`} onClick={() => reverse(r)}>
                          reverse
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-sm text-ink-soft">Nothing recorded for this month yet.</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-3 py-2" colSpan={3}>Totals · balance carried forward</td>
                <td className="px-3 py-2 text-right num">{totals.inn.toLocaleString("en-UG")}</td>
                <td className="px-3 py-2 text-right num">{totals.out.toLocaleString("en-UG")}</td>
                <td className="px-3 py-2 text-right num">{closing.toLocaleString("en-UG")}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="mb-10">
        <SectionHeading
          index="03"
          title="Tied to the payment board"
          hint={`${fromBoard.length} of ${filtered.length} entries`}
        />
        <div className="surface rounded-sm p-5 text-sm text-ink-soft">
          <p>
            Every payment recorded on the board lands here automatically, carrying its payment reference, method and
            what it settled, a cash request, a monthly run line or a loan. Anything else on this page was logged by
            hand.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span>
              <strong className="num text-ink">{Object.keys(txns).length}</strong> payments this month
            </span>
            <span>
              <strong className="num text-ink">{unlinkedTxns.length}</strong> not yet showing in the cashbook
            </span>
            <Link to="/app/finance/payments" className="eyebrow text-signal focus-ring">
              Open the payment board →
            </Link>
          </div>
        </div>
      </section>

      <section className="mb-10">
        <SectionHeading index="04" title="The tax view" hint="Uganda, capital, deductible, VAT and withholding" />
        {!taxRows.length ? (
          <p className="surface rounded-sm p-5 text-sm text-ink-soft">Log an entry and its tax treatment shows here.</p>
        ) : (
          <div className="rule-t">
            {taxRows.map((t) => {
              const rule = taxRule(t.cat);
              return (
                <div key={`${t.direction}:${t.cat}`} className="rule-b py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-medium">{catLabel(t.cat)}</span>
                    {t.direction === "out" ? (
                      <StatusChip tone={spendTone(rule.spend)} value={SPEND_LABEL[rule.spend]} />
                    ) : (
                      <StatusChip
                        tone={rule.income === "taxable" ? "violet" : "neutral"}
                        value={rule.income === "taxable" ? "Taxable income" : "Not taxable"}
                      />
                    )}
                    <span className="text-[11px] text-ink-faint">
                      {t.count} entr{t.count === 1 ? "y" : "ies"}
                    </span>
                    <span className="ml-auto">
                      <Money amount={t.direction === "in" ? t.total : -t.total} signed />
                    </span>
                  </div>
                  <dl className="mt-2 grid gap-2 sm:grid-cols-3 text-xs text-ink-soft">
                    <div>
                      <dt className="eyebrow text-ink-faint">Income tax</dt>
                      <dd className="mt-1">{rule.treatment}</dd>
                    </div>
                    <div>
                      <dt className="eyebrow text-ink-faint">VAT</dt>
                      <dd className="mt-1">{rule.vat}</dd>
                    </div>
                    <div>
                      <dt className="eyebrow text-ink-faint">Withholding tax</dt>
                      <dd className="mt-1">{rule.wht}</dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mb-10">
        <SectionHeading index="05" title="The rules, in plain English" hint="Why a category matters" />
        <div className="grid gap-3 md:grid-cols-2">
          {TAX_HEADLINES.map((h) => (
            <div key={h.title} className="surface rounded-sm p-5">
              <h3 className="text-sm font-semibold">{h.title}</h3>
              <p className="mt-2 text-xs text-ink-soft leading-relaxed">{h.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] text-ink-faint">{TAX_DISCLAIMER}</p>
      </section>

      </div>

      {open === "entry" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={() => setOpen(null)}>
          <div
            className="surface w-full max-w-lg rounded-sm p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <SectionHeading index="—" title="Log an entry" />
            <div className="flex gap-2 mb-4">
              {(["out", "in"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setDirection(d);
                    setCategory(d === "in" ? "client_payment" : "general");
                  }}
                  className={`tab-btn focus-ring ${direction === d ? "hero-ink" : ""}`}
                >
                  {d === "in" ? "Money in" : "Money out"}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">Amount (UGX)</span>
                <input className={field} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
              </label>
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">Date</span>
                <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">Category</span>
                <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {direction === "in" ? (
                    INCOME_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {catLabel(c)}
                      </option>
                    ))
                  ) : (
                    <>
                      <optgroup label="Running costs (opex)">
                        {OPEX_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {catLabel(c)}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Capital spend (capex)">
                        {CAPEX_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {catLabel(c)}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Not a cost">
                        {NON_COST_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {catLabel(c)}
                          </option>
                        ))}
                      </optgroup>
                    </>
                  )}
                </select>
              </label>
              <div className="sm:col-span-2 rounded-sm border border-rule bg-paper-sunken p-3">
                <div className="flex flex-wrap items-center gap-2">
                  {direction === "out" ? (
                    <StatusChip tone={spendTone(activeRule.spend)} value={SPEND_LABEL[activeRule.spend]} />
                  ) : (
                    <StatusChip
                      tone={activeRule.income === "taxable" ? "violet" : "neutral"}
                      value={activeRule.income === "taxable" ? "Taxable income" : "Not taxable income"}
                    />
                  )}
                </div>
                <p className="mt-2 text-[11px] text-ink-soft leading-relaxed">{activeRule.treatment}</p>
                <p className="mt-1 text-[11px] text-ink-faint">
                  VAT: {activeRule.vat} · Withholding: {activeRule.wht}
                </p>
              </div>
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">{direction === "in" ? "Received from" : "Paid to"}</span>
                <input className={field} value={who} onChange={(e) => setWho(e.target.value)} />
              </label>
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">They are a</span>
                <select className={field} value={whoKind} onChange={(e) => setWhoKind(e.target.value)}>
                  {COUNTERPARTY_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {catLabel(k)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs sm:col-span-2">
                <span className="eyebrow text-ink-faint">Belongs to (optional)</span>
                <select className={field} value={tagged} onChange={(e) => { setTagged(e.target.value); setContractId(""); setInvoiceId(""); }}>
                  <option value="">Not tagged</option>
                  <optgroup label="Residents">
                    {residents.map((r) => (
                      <option key={r.id} value={`r:${r.id}`}>
                        {r.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Projects">
                    {projects.map((p) => (
                      <option key={p.id} value={`p:${p.id}`}>
                        {p.title}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>

              {tagResident && (
                <>
                  <label className="text-xs">
                    <span className="eyebrow text-ink-faint">Contract (optional)</span>
                    <select className={field} value={contractId} onChange={(e) => { setContractId(e.target.value); setInvoiceId(""); }}>
                      <option value="">No contract</option>
                      {contracts.filter((c) => c.resident_id === tagResident).map((c) => (
                        <option key={c.id} value={c.id}>{contractLabel(c)}{c.status ? ` · ${c.status}` : ""}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="eyebrow text-ink-faint">Invoice (optional)</span>
                    <select className={field} value={invoiceId} onChange={(e) => {
                      setInvoiceId(e.target.value);
                      const i = invoices.find((x) => x.id === e.target.value);
                      if (i?.resident_contract_id) setContractId(i.resident_contract_id);
                    }}>
                      <option value="">No invoice</option>
                      {invoices
                        .filter((i) => i.resident_id === tagResident && (!contractId || i.resident_contract_id === contractId))
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.number ?? "Draft"} · {i.total_ugx.toLocaleString("en-UG")} · {i.status.replace("_", " ")}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">Reference, invoice or EFRIS number</span>
                <input className={field} value={reference} onChange={(e) => setReference(e.target.value)} />
              </label>
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">
                  Transaction ID (TID){wallets.find((w) => w.id === walletId)?.kind === "mobile_money" ? ", required" : ""}
                </span>
                <input className={field} value={tid} onChange={(e) => setTid(e.target.value)} />
              </label>
              <label className="text-xs">
                <span className="eyebrow text-ink-faint">Bank or mobile money charge (UGX)</span>
                <input className={field} inputMode="numeric" value={charge} onChange={(e) => setCharge(e.target.value.replace(/[^\d]/g, ""))} />
              </label>
              <ScanField
                label="Receipt (optional)"
                labelClass="eyebrow text-ink-faint"
                kind="receipt"
                name={`receipt ${who}`}
                file={file}
                onChange={setFile}
              />
              <label className="text-xs sm:col-span-2">
                <span className="eyebrow text-ink-faint">Note</span>
                <textarea className={field} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
            </div>
            <p className="mt-3 text-[11px] text-ink-faint">
              Paying an approved request, a monthly run line or a loan? Record it on the payment board instead, it
              writes itself into the cashbook with its reference.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className={pill} onClick={() => setOpen(null)}>
                Cancel
              </button>
              <button className={solid} onClick={saveEntry} disabled={busy}>
                {busy ? "Saving…" : "Log it"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ContractDetail contractId={viewContract} onClose={() => setViewContract(null)} />
      {linking && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={() => setLinking(null)}>
          <div className="surface w-full max-w-lg rounded-sm p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <SectionHeading index="—" title="Link to a contract or invoice" />
            <p className="mb-4 text-xs text-ink-soft">
              {linking.counterparty_name || "Entry"} · {linking.amount_ugx.toLocaleString("en-UG")} UGX · {dayLabel(linking.entry_date)}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs sm:col-span-2">
                <span className="eyebrow text-ink-faint">Client</span>
                <select className={field} value={linkResident} onChange={(e) => { setLinkResident(e.target.value); setLinkContract(""); setLinkInvoice(""); }}>
                  <option value="">Pick a client</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
              {linkResident && (
                <>
                  <label className="text-xs">
                    <span className="eyebrow text-ink-faint">Contract (optional)</span>
                    <select className={field} value={linkContract} onChange={(e) => { setLinkContract(e.target.value); setLinkInvoice(""); }}>
                      <option value="">No contract</option>
                      {contracts.filter((c) => c.resident_id === linkResident).map((c) => (
                        <option key={c.id} value={c.id}>{contractLabel(c)}{c.status ? ` · ${c.status}` : ""}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs">
                    <span className="eyebrow text-ink-faint">Invoice (optional)</span>
                    <select className={field} value={linkInvoice} onChange={(e) => {
                      setLinkInvoice(e.target.value);
                      const i = invoices.find((x) => x.id === e.target.value);
                      if (i?.resident_contract_id) setLinkContract(i.resident_contract_id);
                    }}>
                      <option value="">No invoice</option>
                      {invoices
                        .filter((i) => i.resident_id === linkResident && (!linkContract || i.resident_contract_id === linkContract))
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.number ?? "Draft"} · {i.total_ugx.toLocaleString("en-UG")} · {i.status.replace("_", " ")}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className={pill} onClick={() => setLinking(null)}>Cancel</button>
              <button className={solid} onClick={saveLink}>Save link</button>
            </div>
          </div>
        </div>
      )}
    </FinancePage>
  );
}
