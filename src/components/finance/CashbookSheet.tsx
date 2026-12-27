import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeftRight, BarChart3, Check, CheckCheck, Copy, Download, FileText, HelpCircle, Landmark, Link2, Maximize2, Minimize2, PanelRight, Pencil, Plus, Printer, Receipt, Sigma, Undo2, Upload, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { calculate } from "@/lib/sheetFormula";
import { cn } from "@/lib/utils";

export type SheetLine = {
  id: string; date: string; number: string; who: string; what: string; category: string; account: string;
  in: number | null; out: number | null; balance: number; matched: boolean; receipt: "yes" | "missing" | "not needed";
  tid: string; reference: string; invoice: string; contract: string; reversal: boolean; fromBoard: boolean;
};
type Props = {
  month: string; onMonth: (m: string) => void; lines: SheetLine[]; opening: number; canLog: boolean; canLink: boolean; showTotals: boolean; showHelp: boolean;
  full: boolean; onFull: (v: boolean) => void; title: string; onMove: () => void; onEdit: (id: string) => void; onSort: () => void;
  onNew: () => void; onMatch: (id: string, on: boolean) => void; onLink: (id: string) => void; onReverse: (id: string) => void; onReceipt: (id: string) => void;
  attach: (id: string) => ReactNode; onExport: () => void; onTotals: () => void; onHelp: () => void;
};

const COLS = [
  { k: "date", l: "Date", w: 74 }, { k: "number", l: "Number", w: 112 }, { k: "who", l: "Who", w: 122 }, { k: "what", l: "What for", w: 106 }, { k: "category", l: "Category", w: 106 }, { k: "account", l: "Account", w: 100 },
  { k: "in", l: "Money in", w: 88, n: true }, { k: "out", l: "Money out", w: 88, n: true }, { k: "balance", l: "Balance", w: 100, n: true }, { k: "receipt", l: "Receipt", w: 88 }, { k: "matched", l: "Matched", w: 80 },
] as const;
const L = (i: number) => String.fromCharCode(65 + i);
const money = (v: number) => v.toLocaleString("en-GB", { maximumFractionDigits: 2 });
const TABS = ["File", "Home", "Formulas", "Data", "Review", "View"] as const;
const SHOW = [["all", "Everything"], ["in", "Money in"], ["out", "Money out"], ["open", "Not matched"], ["norec", "No receipt"]] as const;
type Show = (typeof SHOW)[number][0];

const raw = (r: SheetLine, c: number): number | string | null => {
  const v = r[COLS[c].k];
  return typeof v === "boolean" ? (v ? "Yes" : "No") : v;
};
const shown = (r: SheetLine, c: number) => { const v = raw(r, c); return typeof v === "number" ? money(v) : v ?? ""; };

const Btn = ({ icon: I, label, run, off, on }: { icon: LucideIcon; label: string; run: () => void; off?: boolean; on?: boolean }) => (
  <button type="button" onClick={run} disabled={off} aria-pressed={on} className={cn("focus-ring flex min-w-16 flex-col items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold text-ink hover:bg-paper-sunken disabled:opacity-40", on && "bg-paper-sunken text-signal")}><I className="h-4 w-4" aria-hidden />{label}</button>
);
const Group = ({ name: n, children }: { name: string; children: ReactNode }) => <div className="border-r border-rule px-2 pb-1 pt-1.5"><div className="flex">{children}</div><div className="text-center text-[11px] text-ink-soft">{n}</div></div>;

/** The finance cashbook on a computer: a sheet with a ribbon, a formula bar, month tabs and a details panel. */
export default function CashbookSheet(p: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Home");
  const [show, setShow] = useState<Show>(() => (new URLSearchParams(location.search).get("show") === "norec" ? "norec" : "all"));
  const [find, setFind] = useState("");
  const [at, setAt] = useState({ r: 0, c: 2 });
  const [panel, setPanel] = useState(() => window.innerWidth >= 1024);
  const [sum, setSum] = useState("");
  const [answer, setAnswer] = useState("");
  const grid = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const q = find.trim().toLowerCase();
    return p.lines.filter((l) =>
      (show === "all" || (show === "in" ? l.in !== null : show === "out" ? l.out !== null : show === "open" ? !l.matched : l.receipt === "missing")) &&
      (!q || [l.number, l.who, l.what, l.category, l.account, l.tid, l.reference, l.invoice, l.in, l.out].some((v) => String(v ?? "").toLowerCase().includes(q))));
  }, [p.lines, show, find]);
  const sel = rows[at.r];
  useEffect(() => { setAt((a) => ({ r: Math.min(a.r, Math.max(0, rows.length - 1)), c: a.c })); }, [rows.length]);
  useEffect(() => { setSum(""); setAnswer(""); }, [at.r, at.c, p.month]);

  const read = (c: string, n: number) => { const r = rows[n - 2], i = c.charCodeAt(0) - 65; return r && COLS[i] ? raw(r, i) : null; };
  const work = (t: string) => { try { setAnswer(money(calculate(t, read))); } catch (e) { setAnswer((e as Error).message); } };
  const quick = (fn: string) => {
    const c = "n" in COLS[at.c] || fn === "COUNTA" ? at.c : 6, t = `=${fn}(${L(c)}2:${L(c)}${Math.max(2, rows.length + 1)})`;
    setSum(t); work(t);
  };
  const go = (r: number, c: number, focus = true) => {
    const n = { r: Math.max(0, Math.min(rows.length - 1, r)), c: Math.max(0, Math.min(COLS.length - 1, c)) };
    setAt(n);
    if (focus) requestAnimationFrame(() => { const el = grid.current?.querySelector<HTMLElement>(`[data-cell="${n.r}-${n.c}"]`); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  };
  const keys = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageDown: [15, 0], PageUp: [-15, 0] };
    if (step[e.key]) { e.preventDefault(); go(at.r + step[e.key][0], at.c + step[e.key][1]); }
    else if (e.key === "Home") { e.preventDefault(); go(e.ctrlKey ? 0 : at.r, 0); }
    else if (e.key === "End") { e.preventDefault(); go(e.ctrlKey ? rows.length - 1 : at.r, COLS.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); setPanel(true); }
  };
  const copy = () => sel && navigator.clipboard.writeText(COLS.map((_, i) => String(raw(sel, i) ?? "")).join("\t")).then(() => toast.success("Row copied. Paste it into any sheet.")).catch(() => toast.error("The row did not copy."));

  // Full screen: the sheet covers the app, and the browser hides its own bars where it can. Esc leaves it.
  const { full, onFull } = p;
  useEffect(() => {
    if (!full) return;
    const root = document.documentElement, was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.requestFullscreen?.().catch(() => undefined);
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[role="dialog"]')) onFull(false); };
    let entered = false;
    const change = () => { if (document.fullscreenElement) entered = true; else if (entered) { entered = false; if (!document.querySelector('[role="dialog"]')) onFull(false); } };
    const back = () => onFull(false);
    history.pushState({ ...history.state, full: true }, "");
    addEventListener("keydown", esc, true); addEventListener("popstate", back); document.addEventListener("fullscreenchange", change);
    return () => {
      document.body.style.overflow = was;
      removeEventListener("keydown", esc, true); removeEventListener("popstate", back); document.removeEventListener("fullscreenchange", change);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, [full, onFull]);

  const months = useMemo(() => {
    const [y, m] = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" }).split("-").map(Number);
    const list = Array.from({ length: 10 }, (_, i) => new Date(Date.UTC(y, m - 10 + i, 1)).toISOString().slice(0, 7));
    return list.includes(p.month) ? list : [p.month, ...list];
  }, [p.month]);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = strip.current, on = s?.querySelector<HTMLElement>('[aria-selected="true"]'); if (s && on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2; }, [p.month, full]);
  const name = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC", ...(m.slice(0, 4) !== months[months.length - 1].slice(0, 4) ? { year: "2-digit" as const } : {}) });
  const inn = rows.reduce((a, r) => a + (r.in ?? 0), 0), out = rows.reduce((a, r) => a + (r.out ?? 0), 0);
  const closing = p.lines.length ? p.lines[p.lines.length - 1].balance : p.opening;
  const open = p.lines.filter((l) => !l.matched).length, norec = p.lines.filter((l) => l.receipt === "missing").length;

  const filters = SHOW.map(([k, l]) => <button key={k} type="button" onClick={() => setShow(k)} aria-pressed={show === k} className={cn("tab-btn focus-ring mx-1", show === k && "hero-ink")}>{l}{k === "open" ? ` ${open}` : k === "norec" ? ` ${norec}` : ""}</button>);

  return (
    <section aria-label="Cashbook sheet" className={cn("overflow-hidden print:hidden", full ? "sheet-full fixed inset-0 z-[45] flex flex-col bg-paper-raised pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]" : "surface mb-6 !p-0")}>
      <div className="flex shrink-0 items-center border-b border-rule pr-2">
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pl-3" role="tablist" aria-label="Cashbook menu">
        <span className="pr-3 text-sm font-extrabold tracking-tight">{p.title}</span>
        {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("focus-ring min-h-11 border-b-2 px-3 text-sm font-semibold", tab === t ? "border-signal text-signal" : "border-transparent text-ink")}>{t}</button>)}
      </div>
      <button type="button" onClick={() => onFull(!full)} aria-pressed={full} className={cn("focus-ring ml-2 inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-bold", full ? "hero-ink" : "bg-paper-sunken text-ink")}>{full ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}{full ? "Close full screen" : "Full screen"}</button>
      </div>
      <div className="flex min-h-[78px] shrink-0 items-stretch overflow-x-auto border-b border-rule bg-paper-sunken/40" role="tabpanel" aria-label={tab}>
        {tab === "File" && <Group name="Take it out"><Btn icon={Download} label="Download" run={p.onExport} off={!p.lines.length} /><Btn icon={Printer} label="Print" run={() => printSheet(p.month, rows, inn, out, closing)} off={!rows.length} /></Group>}
        {tab === "Home" && <>
          {p.canLog && <Group name="Entries"><Btn icon={Plus} label="New entry" run={p.onNew} /><Btn icon={ArrowLeftRight} label="Move money" run={p.onMove} /><Btn icon={Pencil} label="Edit" run={() => sel && p.onEdit(sel.id)} off={!sel} /><Btn icon={Check} label={sel?.matched ? "Unmatch" : "Match"} run={() => sel && p.onMatch(sel.id, !sel.matched)} off={!sel} /><Btn icon={Undo2} label="Reverse" run={() => sel && p.onReverse(sel.id)} off={!sel || sel.reversal} /></Group>}
          <Group name="This row">{p.canLink && <Btn icon={Link2} label="Link invoice" run={() => sel && p.onLink(sel.id)} off={!sel} />}<Btn icon={Receipt} label="Open receipt" run={() => sel && p.onReceipt(sel.id)} off={sel?.receipt !== "yes"} /><Btn icon={Copy} label="Copy" run={copy} off={!sel} /></Group>
          <Group name="Panel"><Btn icon={PanelRight} label="Details" run={() => setPanel((v) => !v)} on={panel} /><Btn icon={BarChart3} label="Totals" run={p.onTotals} on={p.showTotals} /></Group>
        </>}
        {tab === "Formulas" && <><Group name="Work out the column you are in"><Btn icon={Sigma} label="Sum" run={() => quick("SUM")} off={!rows.length} /><Btn icon={Sigma} label="Average" run={() => quick("AVERAGE")} off={!rows.length} /><Btn icon={Sigma} label="Largest" run={() => quick("MAX")} off={!rows.length} /><Btn icon={Sigma} label="Smallest" run={() => quick("MIN")} off={!rows.length} /><Btn icon={Sigma} label="Count" run={() => quick("COUNTA")} off={!rows.length} /></Group><p className="max-w-md self-center px-4 text-sm text-ink-soft">Or type your own below, like =SUM(G2:G9)-SUM(H2:H9). Answers are for you to read and are never saved in the book.</p></>}
        {tab === "Data" && <><Group name="Bring in"><Link to="/app/finance/match" className="focus-ring flex min-w-16 flex-col items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold hover:bg-paper-sunken"><Upload className="h-4 w-4" aria-hidden />Bank statement</Link></Group><div className="flex items-center px-2">{filters}</div></>}
        {tab === "Review" && <><Group name="Things to fix"><Btn icon={CheckCheck} label={`${open} not matched`} run={() => setShow(show === "open" ? "all" : "open")} on={show === "open"} /><Btn icon={AlertTriangle} label={`${norec} no receipt`} run={() => setShow(show === "norec" ? "all" : "norec")} on={show === "norec"} />{p.canLog && <Btn icon={Landmark} label="Check accounts" run={p.onSort} />}</Group><Group name="Month end"><Btn icon={CheckCheck} label="Sign off" run={() => document.getElementById("month-close")?.scrollIntoView({ behavior: "smooth", block: "center" })} /></Group></>}
        {tab === "View" && <Group name="Show"><Btn icon={full ? Minimize2 : Maximize2} label={full ? "Close full" : "Full screen"} run={() => onFull(!full)} on={full} /><Btn icon={PanelRight} label="Details" run={() => setPanel((v) => !v)} on={panel} /><Btn icon={BarChart3} label="Totals" run={p.onTotals} on={p.showTotals} /><Btn icon={HelpCircle} label="How it works" run={p.onHelp} on={p.showHelp} /></Group>}
      </div>
      <form className="flex shrink-0 items-center gap-2 border-b border-rule px-3 py-2" onSubmit={(e) => { e.preventDefault(); if (sum.trim()) work(sum); }}>
        <span className="num w-16 shrink-0 rounded-md border border-rule bg-paper-raised py-2 text-center text-sm font-bold" aria-label="Selected cell">{sel ? `${L(at.c)}${at.r + 2}` : ""}</span>
        <span className="font-serif text-sm font-bold italic" aria-hidden>fx</span>
        <input aria-label="Formula bar" className="field min-h-10 !w-auto min-w-0 flex-1 text-sm" value={sum} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (sum.trim()) work(sum); } }} placeholder={sel ? String(shown(sel, at.c)) : ""} onChange={(e) => { setSum(e.target.value); setAnswer(""); }} />
        {answer && <output className="num max-w-xs text-sm font-bold text-ink">{answer}</output>}
        <input type="search" aria-label="Find in this sheet" placeholder="Find in this sheet" className="field min-h-10 !w-52 shrink-0 text-sm max-sm:!w-28" value={find} onChange={(e) => setFind(e.target.value)} />
      </form>
      <div className={cn("relative flex", full ? "min-h-0 flex-1" : "h-[min(62vh,640px)]")}>
        <div ref={grid} className="min-w-0 flex-1 overflow-auto" onKeyDown={keys}>
          <table role="grid" aria-label={`Cashbook for ${name(p.month)}`} aria-rowcount={rows.length + 1} className="border-separate border-spacing-0 text-[13px]" style={{ tableLayout: "fixed", width: "100%", minWidth: 44 + COLS.reduce((a, c) => a + c.w, 0) }}>
            <colgroup><col style={{ width: 44 }} />{COLS.map((c) => <col key={c.k} style={{ width: c.w }} />)}</colgroup>
            <thead><tr><th className="sticky left-0 top-0 z-20 border-b border-r border-rule bg-paper-sunken" aria-label="Row" />{COLS.map((c, i) => <th key={c.k} scope="col" className={cn("sticky top-0 z-10 border-b border-r border-rule bg-paper-sunken px-2 py-1 font-bold", "n" in c ? "text-right" : "text-left", at.c === i && "text-signal")}><span className="block text-center text-[11px] font-medium text-ink-soft">{L(i)}</span>{c.l}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, y) => (
                <tr key={r.id} aria-selected={at.r === y} className={at.r === y ? "bg-signal/5" : undefined}>
                  <th scope="row" className={cn("num sticky left-0 z-[5] border-b border-r border-rule bg-paper-sunken py-2 text-center font-medium", at.r === y ? "text-signal" : "text-ink-soft")}>{y + 2}</th>
                  {COLS.map((c, x) => {
                    const on = at.r === y && at.c === x, miss = c.k === "receipt" && r.receipt === "missing";
                    return <td key={c.k} role="gridcell" data-cell={`${y}-${x}`} tabIndex={on ? 0 : -1} aria-selected={on} title={String(shown(r, x))} onClick={() => go(y, x)} onDoubleClick={() => setPanel(true)}
                      className={cn("cursor-cell truncate border-b border-r border-rule px-2 py-2 outline-none", "n" in c && "num text-right", c.k === "in" && "money-in", c.k === "balance" && "font-semibold", c.k === "balance" && r.balance < 0 && "text-signal", miss && "font-semibold text-signal", on && "shadow-[inset_0_0_0_2px_hsl(var(--signal))]")}>{c.k === "receipt" ? (miss ? "Missing" : r.receipt === "yes" ? "Yes" : "Not needed") : shown(r, x)}</td>;
                  })}
                </tr>
              ))}
              {p.canLog && show === "all" && !find && <tr><th className="num sticky left-0 border-b border-r border-rule bg-paper-sunken py-2 text-center font-medium text-ink-soft">{rows.length + 2}</th><td colSpan={COLS.length} className="border-b border-rule bg-signal/5"><button type="button" onClick={p.onNew} className="focus-ring min-h-9 px-2 text-left font-bold text-signal">New row</button></td></tr>}
              {!rows.length && <tr><td colSpan={COLS.length + 1} className="px-4 py-8 text-sm text-ink-soft">{p.lines.length ? "Nothing matches. Change the filter or the search." : "Nothing recorded for this month yet."}</td></tr>}
            </tbody>
          </table>
        </div>
        {panel && sel && (
          <aside className="w-56 shrink-0 max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-30 max-md:w-72 max-md:bg-paper-raised overflow-y-auto border-l border-rule p-4" aria-label="Details of this entry">
            <div className="flex items-start justify-between gap-2"><h3 className="text-base font-extrabold leading-snug">{sel.who}</h3><button type="button" className="focus-ring min-h-9 text-sm font-bold text-signal" onClick={() => setPanel(false)}>Close</button></div>
            <p className="text-sm text-ink-soft">{sel.what}</p>
            <p className={cn("display num mt-2 text-2xl", sel.in !== null ? "money-in" : "text-ink")}>{sel.in !== null ? `+${money(sel.in)}` : `-${money(sel.out ?? 0)}`}</p>
            <dl className="mt-3 divide-y divide-rule border-y border-rule text-sm">
              {[["Date", sel.date], ["Account", sel.account], ["Category", sel.category], ["Number", sel.number], ["Transaction ID", sel.tid], ["Reference", sel.reference], ["Invoice", sel.invoice], ["Contract", sel.contract], ["Receipt", sel.receipt === "yes" ? "On file" : sel.receipt === "missing" ? "Missing" : "Not needed"], ["Statement", sel.matched ? "Matched" : "Not matched yet"], ["Came from", sel.fromBoard ? "Payment board" : "Logged by hand"]].filter(([, v]) => v).map(([k, v]) => <div key={k} className="py-2"><dt className="text-xs text-ink-soft">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {p.canLog && <button type="button" className="tab-btn focus-ring" onClick={() => p.onEdit(sel.id)}>Edit</button>}
              {p.canLog && <button type="button" className="ctl ctl-solid focus-ring min-h-10 px-3 text-sm font-bold" onClick={() => p.onMatch(sel.id, !sel.matched)}>{sel.matched ? "Unmatch" : "Match"}</button>}
              {sel.receipt === "yes" && <button type="button" className="tab-btn focus-ring" onClick={() => p.onReceipt(sel.id)}><FileText className="h-4 w-4" aria-hidden /> Receipt</button>}
              {sel.receipt === "missing" && p.canLog && p.attach(sel.id)}
              {p.canLink && <button type="button" className="tab-btn focus-ring" onClick={() => p.onLink(sel.id)}>{sel.invoice || sel.contract ? "Change link" : "Link"}</button>}
              {p.canLog && !sel.reversal && <button type="button" className="tab-btn focus-ring" onClick={() => p.onReverse(sel.id)}>Reverse</button>}
            </div>
          </aside>
        )}
      </div>
      <div className="flex shrink-0 items-center border-t max-md:flex-col max-md:items-stretch border-rule bg-paper-sunken/40">
        <div ref={strip} className="no-scrollbar relative flex min-w-0 flex-1 overflow-x-auto" role="tablist" aria-label="Months">
          {months.map((m) => <button key={m} type="button" role="tab" aria-selected={p.month === m} onClick={() => p.onMonth(m)} className={cn("focus-ring min-h-11 shrink-0 border-r border-t-2 border-r-rule px-3 text-sm font-bold", p.month === m ? "border-t-signal bg-paper-raised text-signal" : "border-t-transparent text-ink")}>{name(m)}</button>)}
          <label className="flex shrink-0 items-center px-2"><span className="sr-only">Another month</span><input type="month" value={p.month} onChange={(e) => e.target.value && p.onMonth(e.target.value)} className="field h-9 !w-40 text-sm" /></label>
          <Link to="/app/finance/reports" className="focus-ring flex min-h-11 shrink-0 items-center px-3 text-sm font-bold">Year</Link>
        </div>
        <p className="num shrink-0 px-4 text-sm font-semibold max-md:border-t max-md:border-rule max-md:py-2">Brought in {money(p.opening)}<span className="mx-3">In {money(inn)}</span>Out {money(out)}<span className="ml-3 font-extrabold">Balance {money(closing)}</span></p>
      </div>
    </section>
  );
}

function printSheet(month: string, rows: SheetLine[], inn: number, out: number, closing: number) {
  const w = window.open("", "_blank");
  if (!w) return toast.error("Allow pop-ups to print the sheet.");
  const d = w.document, el = (tag: string, text = "", right = false) => { const e = d.createElement(tag); e.textContent = text; if (right) e.style.textAlign = "right"; return e; };
  d.title = `Cashbook ${month}`;
  const css = d.createElement("style");
  css.textContent = "@page{size:A4 landscape;margin:12mm}body{font:11px Montserrat,Arial,sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}";
  d.head.append(css);
  const table = el("table"), head = el("tr");
  COLS.forEach((c) => head.append(el("th", c.l, "n" in c)));
  table.append(head);
  rows.forEach((r) => { const tr = el("tr"); COLS.forEach((c, i) => tr.append(el("td", String(shown(r, i)), "n" in c))); table.append(tr); });
  d.body.append(el("h1", `Site 99 cashbook, ${month}`), table, el("p", `Money in ${money(inn)}. Money out ${money(out)}. Balance ${money(closing)}. All amounts in UGX.`));
  w.focus(); w.print();
}
