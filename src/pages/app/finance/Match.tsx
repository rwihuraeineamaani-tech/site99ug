import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import FinancePage from "@/components/finance/FinancePage";
import AccountPicker from "@/components/finance/AccountPicker";
import EntryForm, { type EntryStart, type Pick } from "@/components/finance/EntryForm";
import { useFinanceLock } from "@/components/finance/FinanceLock";
import { ListCard, Metric } from "@/components/system";
import { balanceBefore, everyRow, loadAccounts, loadMoves, balancesNow, type Account, type Move } from "@/lib/accounts";
import { pairUp, readStatement, type BookLine, type StatementLine } from "@/lib/bankStatement";
import { wholeNumber, type PastEntry } from "@/lib/entries";
import { dayLabel } from "@/lib/finance";

type Row = PastEntry & { reconciled_at: string | null; doc_number: string | null };
const money = (v: number) => Math.round(v).toLocaleString("en-GB");
const next = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

function Work() {
  const { require: requirePin } = useFinanceLock();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [people, setPeople] = useState<{ residents: Pick[]; projects: Pick[] }>({ residents: [], projects: [] });
  const [accountId, setAccountId] = useState("");
  const [lines, setLines] = useState<StatementLine[]>([]);
  const [name, setName] = useState("");
  const [said, setSaid] = useState("");
  const [no, setNo] = useState<Set<string>>(new Set());
  const [add, setAdd] = useState<EntryStart | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [a, m, r, p, e] = await Promise.all([loadAccounts(), loadMoves(), supabase.rpc("resident_options"), supabase.from("projects").select("id, title").order("title"),
      everyRow<Row>((x, y) => supabase.from("cashbook_entries").select("id, wallet_id, direction, amount_ugx, entry_date, category, counterparty_name, counterparty_kind, tid, reference, reverses_id, resident_id, charge_for_id, reconciled_at, doc_number").order("id").range(x, y))]);
    setAccounts(a); setMoves(m); setRows(e);
    setPeople({ residents: ((r.data as { id: string; name: string }[]) ?? []).map((x) => ({ id: x.id, label: x.name })), projects: ((p.data as { id: string; title: string }[]) ?? []).map((x) => ({ id: x.id, label: x.title })) });
  }, []);
  useEffect(() => { load().catch((e) => toast.error((e as Error).message)); }, [load]);

  const account = accounts.find((a) => a.id === accountId);
  const days = lines.map((l) => l.date).sort(), first = days[0], last = days[days.length - 1];
  const book = useMemo<BookLine[]>(() => (first ? rows.filter((r) => r.wallet_id === accountId && r.entry_date >= next(first, -4) && r.entry_date <= next(last, 4)).map((r) => ({ id: r.id, date: r.entry_date, direction: r.direction, amount: r.amount_ugx, who: r.counterparty_name, tid: r.tid ?? "", ref: r.reference ?? "", matched: !!r.reconciled_at })) : []), [rows, accountId, first, last]);
  const result = useMemo(() => pairUp(lines, book), [lines, book]);
  const pairs = lines.filter((l) => result.pairs.has(l.key)).map((l) => ({ l, ...(result.pairs.get(l.key) as { book: BookLine; sure: boolean }) }));
  const todo = pairs.filter((p) => !p.book.matched && !no.has(p.l.key));
  const extra = result.extra.filter((b) => b.date >= first && b.date <= last && !b.matched);
  // The statement may run newest first, so take the last day's balance from whichever end holds it.
  const closing = useMemo(() => { const b = lines.filter((l) => l.balance !== null); if (!b.length) return null; return (b[0].date > b[b.length - 1].date ? b[0] : b[b.length - 1]).balance; }, [lines]);
  const statement = said ? wholeNumber(said) : closing;
  const ours = account && last ? balanceBefore(account, moves, next(last, 1)) : 0;
  const gap = statement === null ? null : statement - ours;

  const read = async (f: File) => {
    if (/\.(xlsx?|pdf)$/i.test(f.name)) return toast.error("Save the statement as CSV first. In Excel: File, Save as, CSV.");
    if (f.size > 10_000_000) return toast.error("That file is too big. Export one month at a time.");
    const r = readStatement(await f.text());
    if (r.problem) return toast.error(r.problem);
    setLines(r.lines); setName(f.name); setNo(new Set()); setSaid("");
    toast.success(`${r.lines.length} lines read.`);
  };
  const match = async (ids: string[]) => {
    if (!ids.length || !(await requirePin())) return;
    setBusy(true);
    let done = 0;
    for (const id of ids) {
      const { error } = await supabase.rpc("set_entry_reconciled", { _id: id, _on: true });
      if (error) { toast.error(error.message); break; }
      done++;
    }
    setBusy(false);
    if (done) toast.success(`${done} ${done === 1 ? "line" : "lines"} matched.`);
    load();
  };

  return (
    <>
      <section className="surface mb-3.5 p-4 md:p-5">
        <AccountPicker label="Which account is the statement for?" accounts={accounts} balances={balancesNow(accounts, moves)} value={accountId} onChange={(id) => { setAccountId(id); setLines([]); setName(""); }} />
        {account && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input ref={input} type="file" accept=".csv,.txt,text/csv" className="hidden" aria-label="Choose the statement" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) read(f); }} />
            <button type="button" className="ctl ctl-solid focus-ring inline-flex min-h-12 items-center gap-2 px-5 text-[15px] font-bold" onClick={() => input.current?.click()}><Upload className="h-4 w-4" aria-hidden /> {lines.length ? "Choose another statement" : `Choose the ${account.name} statement`}</button>
            <p className="min-w-0 flex-1 basis-60 text-sm text-ink-soft">{name || "A CSV file from the bank or mobile money. It is read here on your device and is not stored."}</p>
          </div>
        )}
      </section>
      {account && !!lines.length && (
        <>
          <div className="mb-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Lines on the statement" value={lines.length} hint={`${dayLabel(first)} to ${dayLabel(last)}`} />
            <Metric label="Already in the book" value={pairs.length} hint={`${pairs.length - pairs.filter((p) => !p.book.matched).length} matched before`} />
            <Metric label="Missing from the book" value={result.missing.length} tone={result.missing.length ? "signal" : "default"} />
            <Metric label="Difference" value={gap === null ? "Not known" : money(gap)} tone={gap ? "signal" : "default"} hint={gap === 0 ? "The book agrees with the statement" : gap === null ? "Enter the closing balance below" : "Statement minus our book"} />
          </div>
          <section className="surface mb-3.5 grid gap-4 p-4 sm:grid-cols-3 md:p-5">
            <label className="text-sm font-semibold text-ink-soft">Closing balance on the statement<input className="field num mt-1.5 min-h-12 w-full text-base font-bold" inputMode="numeric" placeholder={closing === null ? "From the statement" : money(closing)} value={said} onChange={(e) => setSaid(e.target.value ? money(wholeNumber(e.target.value)) : "")} /></label>
            <p className="text-sm text-ink-soft">Our book on {dayLabel(last)}<span className="num mt-3 block text-xl font-extrabold text-ink">{money(ours)}</span></p>
            <p className="text-sm text-ink-soft">{gap ? "To close the gap: add what is missing, check what is only in the book, and check the account's opening balance." : gap === 0 ? "Nothing more to do for these dates." : ""}</p>
          </section>
          {todo.some((p) => p.sure) && <div className="mb-3.5 flex justify-end"><button type="button" disabled={busy} className="ctl ctl-solid focus-ring min-h-12 px-5 text-[15px] font-bold" onClick={() => match(todo.filter((p) => p.sure).map((p) => p.book.id))}>{busy ? "Matching…" : todo.filter((p) => p.sure).length === 1 ? "Match the sure one" : `Match all ${todo.filter((p) => p.sure).length} sure ones`}</button></div>}
          <ListCard title="Missing from the book" empty="Every statement line is in the book." rows={result.missing.map((l) => ({ key: l.key, title: l.text, sub: `${dayLabel(l.date)}${l.ref ? `, ${l.ref}` : ""}`, tag: l.in ? "Money in" : "Money out", tone: l.in ? "lime" as const : "amber" as const, amount: money(l.in || l.out), action: <button type="button" className="tab-btn focus-ring" onClick={() => setAdd({ mode: l.in ? "in" : "out", accountId, date: l.date, amount: l.in || l.out, tid: l.ref, who: l.text.slice(0, 80) })}>Add to the book</button> }))} />
          <ListCard title="Found in the book" empty="No line pairs up yet." group={(r) => r.tag} rows={pairs.map(({ l, book: b, sure }) => ({ key: l.key, title: b.who || "Not recorded", sub: `Statement: ${l.text}, ${dayLabel(l.date)}. Book: ${dayLabel(b.date)}`, tag: b.matched ? "Matched" : no.has(l.key) ? "Not this one" : sure ? "Sure" : "Check it", tone: b.matched ? "lime" as const : no.has(l.key) ? "neutral" as const : sure ? "blue" as const : "amber" as const, amount: money(b.amount), action: b.matched ? undefined : <><button type="button" className="tab-btn focus-ring" disabled={busy} onClick={() => match([b.id])}>Match</button>{!no.has(l.key) && <button type="button" className="tab-btn focus-ring" onClick={() => setNo((s) => new Set(s).add(l.key))}>Not this one</button>}</> }))} />
          <ListCard title="Only in the book" hint="Not on this statement" empty="Nothing extra in the book for these dates." rows={extra.map((b) => ({ key: b.id, title: b.who || "Not recorded", sub: `${dayLabel(b.date)}. Wrong account, wrong date, or logged twice?`, tag: b.direction === "in" ? "Money in" : "Money out", tone: "neutral" as const, amount: money(b.amount) }))} />
        </>
      )}
      {add && <EntryForm start={add} accounts={accounts} balances={balancesNow(accounts, moves)} past={rows} residents={people.residents} projects={people.projects} contracts={[]} invoices={[]} onClose={() => setAdd(null)} onSaved={() => { setAdd(null); load(); }} />}
    </>
  );
}

export default function Match() {
  return <FinancePage title="Match a statement." lede="Bring in a bank or mobile money statement. See what is missing, what is matched, and whether the balance agrees." path="/app/finance/match"><Work /></FinancePage>;
}
