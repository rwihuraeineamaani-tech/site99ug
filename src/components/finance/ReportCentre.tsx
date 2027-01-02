import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ListCard, Metric } from "@/components/system";
import { everyRow, loadAccounts, type Account } from "@/lib/accounts";
import { today } from "@/lib/entries";
import { catLabel, csv, dayLabel, download } from "@/lib/finance";
import { AGES, ageing, buildLedger, type LedgerEntry, type OpenInvoice } from "@/lib/ledger";
import { buildStatements, liveEntries } from "@/lib/statements";
import { downloadStatementsPdf, type PdfSection } from "@/lib/statementsPdf";

type Entry = LedgerEntry & { resident_id: string | null; transfer_group_id: string | null; invoice_id: string | null; reverses_id: string | null };
type Invoice = OpenInvoice & { direction: string; resident_id: string | null };
type Range = { from: string; to: string; label: string };
export const REPORTS = [
  ["compare", "Profit, compared"], ["owed", "Who owes us"], ["owe", "Who we owe"], ["client", "Client statement"], ["clients", "By client"], ["suppliers", "By supplier"], ["ledger", "General ledger"], ["trial", "Trial balance"],
] as const;
export type ReportKey = (typeof REPORTS)[number][0];

const money = (v: number) => `${v < 0 ? "-" : ""}${Math.abs(Math.round(v)).toLocaleString("en-GB")}`;
const add = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const months = (d: string, n: number) => { const x = new Date(`${d.slice(0, 7)}-01T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };
const taxStart = (d: string) => `${Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 7 ? 1 : 0)}-07-01`;
/** `to` is the day after the last one included. */
const PRESETS: Record<string, () => Range> = {
  "This month": () => ({ from: months(today(), 0), to: months(today(), 1), label: "This month" }),
  "Last month": () => ({ from: months(today(), -1), to: months(today(), 0), label: "Last month" }),
  "Last 3 months": () => ({ from: months(today(), -2), to: months(today(), 1), label: "Last 3 months" }),
  "This tax year": () => ({ from: taxStart(today()), to: months(taxStart(today()), 12), label: "This tax year" }),
  "Last tax year": () => ({ from: months(taxStart(today()), -12), to: taxStart(today()), label: "Last tax year" }),
};
const Table = ({ head, rows, foot }: { head: string[]; rows: (string | number)[][]; foot?: (string | number)[] }) => (
  <div className="surface mb-3.5 overflow-x-auto !p-0"><table className="w-full min-w-[640px] text-[15px]"><thead><tr className="border-b border-rule bg-paper-sunken">{head.map((h, i) => <th key={h} scope="col" className={`px-4 py-3 text-sm font-bold ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-rule">{rows.map((r, n) => <tr key={n}>{r.map((c, i) => <td key={i} className={`px-4 py-3 ${i ? "num text-right" : "font-semibold"} ${typeof c === "number" && c < 0 ? "text-signal" : ""}`}>{typeof c === "number" ? money(c) : c}</td>)}</tr>)}{!rows.length && <tr><td colSpan={head.length} className="px-4 py-6 text-ink-soft">Nothing recorded for these dates.</td></tr>}</tbody>
    {foot && !!rows.length && <tfoot><tr className="border-t-2 border-rule-strong">{foot.map((c, i) => <td key={i} className={`px-4 py-3 font-extrabold ${i ? "num text-right" : ""}`}>{typeof c === "number" ? money(c) : c}</td>)}</tr></tfoot>}</table></div>
);

/** The reports an accountant asks for, all read from the same cashbook and invoices. */
export default function ReportCentre({ report }: { report: ReportKey }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [client, setClient] = useState("");
  const [preset, setPreset] = useState("This month");
  const [range, setRange] = useState<Range>(PRESETS["This month"]);
  const [open, setOpen] = useState("");
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    const [a, e, i, c] = await Promise.all([loadAccounts(),
      everyRow<Entry>((x, y) => supabase.from("cashbook_entries").select("id, wallet_id, direction, amount_ugx, entry_date, category, counterparty_name, doc_number, note, resident_id, transfer_group_id, invoice_id, reverses_id").order("entry_date").order("id").range(x, y)),
      everyRow<Invoice>((x, y) => supabase.from("invoices").select("id, party_name, number, total_ugx, amount_paid_ugx, due_date, issue_date, status, direction, resident_id").order("id").range(x, y)),
      supabase.from("residents").select("id, name").neq("status", "Not signed yet").order("name")]);
    setAccounts(a); setEntries(e); setInvoices(i); setClients((c.data as { id: string; name: string }[]) ?? []); setReady(true);
  }, []);
  useEffect(() => { load().catch((e) => { toast.error((e as Error).message); setReady(true); }); }, [load]);

  const inside = useMemo(() => entries.filter((e) => e.entry_date >= range.from && e.entry_date < range.to), [entries, range]);
  const live = useMemo(() => { const ok = new Set(liveEntries(entries).map((e) => e.id)); return inside.filter((e) => ok.has(e.id)); }, [entries, inside]);
  const title = REPORTS.find((r) => r[0] === report)?.[1] ?? "";
  const period = `${dayLabel(range.from)} to ${dayLabel(add(range.to, -1))}`;

  let head: string[] = [], rows: (string | number)[][] = [], foot: (string | number)[] | undefined, body: JSX.Element | null = null;
  const dated = !["owed", "owe"].includes(report);

  if (report === "compare") {
    const days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 864e5), whole = range.from.endsWith("-01") && range.to.endsWith("-01");
    const span = whole ? (Number(range.to.slice(0, 4)) - Number(range.from.slice(0, 4))) * 12 + Number(range.to.slice(5, 7)) - Number(range.from.slice(5, 7)) : 0;
    const bFrom = whole ? months(range.from, -span) : add(range.from, -days), all = new Set(liveEntries(entries).map((e) => e.id));
    const now = buildStatements(live), old = buildStatements(entries.filter((e) => all.has(e.id) && e.entry_date >= bFrom && e.entry_date < range.from));
    const diff = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / Math.abs(b)) * 100)}%` : a ? "New" : "");
    const line = (n: string, a: number, b: number): (string | number)[] => [n, a, b, a - b, diff(a, b)];
    const cats = [...new Set([...Object.keys(now.costsByCategory), ...Object.keys(old.costsByCategory)])].sort((a, b) => (now.costsByCategory[b] ?? 0) - (now.costsByCategory[a] ?? 0));
    const inc = [...new Set([...Object.keys(now.revenueByCategory), ...Object.keys(old.revenueByCategory)])];
    head = ["", period, `${dayLabel(bFrom)} to ${dayLabel(add(range.from, -1))}`, "Change", "%"];
    rows = [...inc.map((c) => line(catLabel(c), now.revenueByCategory[c] ?? 0, old.revenueByCategory[c] ?? 0)), line("Total income", now.revenue, old.revenue), ...cats.map((c) => line(catLabel(c), -(now.costsByCategory[c] ?? 0), -(old.costsByCategory[c] ?? 0))), line("Total running costs", -now.runningCosts, -old.runningCosts)];
    foot = line("Profit", now.profit, old.profit);
  } else if (report === "owed" || report === "owe") {
    const a = ageing(invoices.filter((i) => i.direction === (report === "owed" ? "out" : "in")), today());
    head = ["Name", ...AGES, "Total"]; rows = a.rows.map((r) => [r.name, ...r.ages, r.total]); foot = ["Total", ...a.ages, a.total];
    const lateSum = a.ages.slice(1).reduce((x, y) => x + y, 0);
    body = <><div className="mb-3.5 grid gap-3 sm:grid-cols-3"><Metric label={report === "owed" ? "Clients owe us" : "We owe"} value={money(a.total)} /><Metric label="Late" value={money(lateSum)} tone={lateSum ? "signal" : "default"} /><Metric label={report === "owed" ? "Clients who owe" : "Suppliers waiting"} value={a.rows.length} /></div>
      <Table head={head} rows={rows} foot={foot} />
      <ListCard title="Each one" empty="Nothing is outstanding." group={(r) => (r.tag?.endsWith("late") ? "Late" : r.tag)} rows={a.rows.flatMap((p) => p.items).sort((x, y) => y.late - x.late).map((i) => ({ key: i.id, title: i.party_name, sub: `${i.number ?? "No number"}, due ${dayLabel(i.due_date ?? i.issue_date)}`, tag: i.late > 0 ? `${i.late} ${i.late === 1 ? "day" : "days"} late` : "Not due yet", tone: i.late > 0 ? "stop" as const : "neutral" as const, amount: money(i.left) }))} /></>;
  } else if (report === "clients" || report === "suppliers") {
    const by = new Map<string, { n: string; i: number; o: number; c: number }>();
    for (const e of live) {
      if (report === "clients" ? !e.resident_id : e.direction !== "out") continue;
      const k = report === "clients" ? (e.resident_id as string) : e.counterparty_name.trim().toLowerCase() || "none", n = report === "clients" ? clients.find((c) => c.id === k)?.name ?? "Client" : e.counterparty_name.trim() || "Not recorded";
      const x = by.get(k) ?? { n, i: 0, o: 0, c: 0 }; if (e.direction === "in") x.i += e.amount_ugx; else x.o += e.amount_ugx; x.c++; by.set(k, x);
    }
    const l = [...by.values()].sort((a, b) => (report === "clients" ? b.i - b.o - (a.i - a.o) : b.o - a.o));
    if (report === "clients") { head = ["Client", "Money in", "Spent on them", "Left over"]; rows = l.map((x) => [x.n, x.i, x.o, x.i - x.o]); foot = ["Total", l.reduce((t, x) => t + x.i, 0), l.reduce((t, x) => t + x.o, 0), l.reduce((t, x) => t + x.i - x.o, 0)]; }
    else { head = ["Paid to", "Payments", "Total"]; rows = l.map((x) => [x.n, x.c, x.o]); foot = ["Total", l.reduce((t, x) => t + x.c, 0), l.reduce((t, x) => t + x.o, 0)]; }
  } else if (report === "client") {
    type L = { d: string; t: string; charge: number; paid: number };
    const mine: L[] = client ? [...invoices.filter((i) => i.direction === "out" && i.resident_id === client && !["draft", "void"].includes(i.status)).map((i) => ({ d: i.issue_date, t: `Invoice ${i.number ?? ""}`, charge: i.total_ugx, paid: 0 })),
      ...liveEntries(entries).filter((e) => e.resident_id === client && e.direction === "in" && (e.invoice_id || ["client_payment", "retainer", "project_fee", "event_sales"].includes(e.category))).map((e) => ({ d: e.entry_date, t: `Payment ${e.doc_number ?? ""}`, charge: 0, paid: e.amount_ugx }))].sort((a, b) => a.d.localeCompare(b.d) || b.charge - a.charge) : [];
    let bal = mine.filter((x) => x.d < range.from).reduce((t, x) => t + x.charge - x.paid, 0);
    const start = bal;
    head = ["Date and what it is", "Charged", "Paid", "Balance"];
    rows = client ? [[`${dayLabel(range.from)}, brought forward`, "", "", start], ...mine.filter((x) => x.d >= range.from && x.d < range.to).map((x) => { bal += x.charge - x.paid; return [`${dayLabel(x.d)}, ${x.t}`, x.charge || "", x.paid || "", bal]; })] : [];
    foot = client ? [bal < 0 ? "Paid ahead" : "They owe", "", "", Math.abs(bal)] : undefined;
    if (!client) body = <p className="surface p-5 text-[15px] text-ink-soft">Choose a client to see what they were charged and what they paid.</p>;
  } else {
    const l = buildLedger(accounts, entries, range.from, range.to);
    if (report === "trial") {
      head = ["Heading", "Debit", "Credit"]; rows = l.rows.filter((r) => r.balance).map((r) => [`${r.code} ${r.name}`, r.balance > 0 ? r.balance : "", r.balance < 0 ? -r.balance : ""]); foot = [l.debit === l.credit ? "Total, both sides agree" : "Total, the sides do not agree", l.debit, l.credit];
    } else {
      head = ["Heading", "At the start", "Debit", "Credit", "At the end"]; rows = l.rows.map((r) => [`${r.code} ${r.name}`, r.opening, r.debit, r.credit, r.balance]); foot = ["Total", l.rows.reduce((t, r) => t + r.opening, 0), l.rows.reduce((t, r) => t + r.debit, 0), l.rows.reduce((t, r) => t + r.credit, 0), l.rows.reduce((t, r) => t + r.balance, 0)];
      const sections = [...new Set(l.rows.map((r) => r.section))];
      body = <>{sections.map((s) => <section key={s} className="surface mb-3.5 overflow-hidden !p-0"><h2 className="p-4 text-lg font-extrabold tracking-tight md:px-5">{s}</h2><ul className="divide-y divide-rule border-t border-rule">{l.rows.filter((r) => r.section === s).map((r) => (
        <li key={r.key}><button type="button" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? "" : r.key)} className="focus-ring flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left md:px-5"><span className="num w-12 shrink-0 text-sm text-ink-soft">{r.code}</span><span className="min-w-0 flex-1 text-[15px] font-bold">{r.name}</span><span className="text-sm text-ink-soft max-sm:hidden">{r.lines.length} {r.lines.length === 1 ? "line" : "lines"}</span><span className="num w-28 text-right font-bold">{money(["What we owe", "Owners", "Income"].includes(s) ? -r.balance : r.balance)}</span></button>
          {open === r.key && <ul className="divide-y divide-rule border-t border-rule bg-paper-sunken/50">{r.lines.map((e) => <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm md:px-5"><span className="w-24 shrink-0 text-ink-soft">{dayLabel(e.entry_date)}</span><span className="min-w-0 flex-1 truncate">{e.counterparty_name || "Not recorded"}<span className="text-ink-soft"> {e.doc_number}</span></span><span className={`num font-semibold ${e.direction === "in" ? "money-in" : ""}`}>{e.direction === "in" ? "+" : "-"}{money(e.amount_ugx)}</span></li>)}{!r.lines.length && <li className="px-5 py-3 text-sm text-ink-soft">No lines in these dates.</li>}</ul>}</li>
      ))}</ul></section>)}</>;
    }
  }
  const file = `site99-${title.toLowerCase().replace(/[^a-z]+/g, "-")}-${dated ? range.from : today()}`;
  const who = report === "client" ? `, ${clients.find((c) => c.id === client)?.name ?? ""}` : "";
  const pdf = () => {
    const last = head.length - 1 - (report === "compare" ? 1 : 0);
    const sections: PdfSection[] = report === "trial" ? [{ title: "Trial balance", rows: rows.map((r) => [String(r[0]), Number(r[1] || 0) - Number(r[2] || 0)]), total: ["Debits minus credits", Number(foot?.[1]) - Number(foot?.[2])] }]
      : [{ title: `${title}${who}`, rows: rows.map((r) => [report === "client" && (r[1] || r[2]) ? `${r[0]}: ${r[1] ? `charged ${money(Number(r[1]))}` : `paid ${money(Number(r[2]))}`}` : String(r[0]), Number(report === "compare" ? r[1] : r[last]) || 0]), total: foot ? [String(foot[0]), Number(report === "compare" ? foot[1] : foot[last]) || 0] : undefined }];
    downloadStatementsPdf(`${title}${who}`, dated ? period : `At ${dayLabel(today())}`, sections, `${file}.pdf`).catch(() => toast.error("The PDF did not save. Try again."));
  };
  if (!ready) return <div className="surface h-64 animate-pulse" aria-busy="true" />;
  return (
    <section aria-label={title}>
      <div className="mb-3.5 flex flex-wrap items-end gap-3">
        {report === "client" && <label className="grid text-sm font-semibold text-ink-soft">Client<select className="field mt-1.5 min-h-11 !w-auto min-w-52 text-sm" value={client} onChange={(e) => setClient(e.target.value)}><option value="">Choose a client</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        {dated && <label className="grid text-sm font-semibold text-ink-soft">Dates<select className="field mt-1.5 min-h-11 !w-auto text-sm" value={preset} onChange={(e) => { setPreset(e.target.value); if (PRESETS[e.target.value]) setRange(PRESETS[e.target.value]()); }}>{Object.keys(PRESETS).map((p) => <option key={p}>{p}</option>)}<option>My own dates</option></select></label>}
        {dated && preset === "My own dates" && <><label className="grid text-sm font-semibold text-ink-soft">From<input type="date" className="field mt-1.5 min-h-11 !w-auto text-sm" value={range.from} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })} /></label><label className="grid text-sm font-semibold text-ink-soft">To<input type="date" className="field mt-1.5 min-h-11 !w-auto text-sm" value={add(range.to, -1)} onChange={(e) => e.target.value && setRange({ ...range, to: add(e.target.value, 1) })} /></label></>}
        <div className="flex gap-2 sm:ml-auto"><button type="button" className="tab-btn focus-ring" disabled={!rows.length} onClick={() => download(`${file}.csv`, csv([[`Site 99, ${title}${who}`], [dated ? period : `At ${dayLabel(today())}`], [], head, ...rows, ...(foot ? [foot] : [])]))}>Excel (CSV)</button><button type="button" className="tab-btn focus-ring" disabled={!rows.length} onClick={pdf}>PDF</button></div>
      </div>
      {body ?? <Table head={head} rows={rows} foot={foot} />}
      {report === "suppliers" && <p className="text-sm text-ink-soft">Lines that were reversed are left out.</p>}
      {(report === "ledger" || report === "trial") && <p className="text-sm text-ink-soft">Every cashbook line is counted on both sides: the account it touched and what it was for. Unpaid invoices and bills are not in here, because the money has not moved yet. See Who owes us and Who we owe.</p>}
    </section>
  );
}
