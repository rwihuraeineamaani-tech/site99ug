import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowDownAZ, ArrowDownToLine, ArrowLeftRight, BarChart3, CalendarDays, Check, CheckCheck, Copy, Download, Eye, FileText, FilterX, HelpCircle, Landmark, Link2, ListChecks, Maximize2, Minimize2, PanelRight, Pencil, Plus, Printer, Receipt, Sigma, Table2, Trash2, Undo2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Btn, Group, useFullScreen } from "@/components/sheet/parts";
import { Caret, CellMenu, ColumnMenu, PickButton, PickedBar, type Option } from "@/components/sheet/menus";
import CashMonth from "@/components/finance/CashMonth";
import type { CashField } from "@/lib/cashEdit";
import { arrange, choices, pickRows, sift, type Filters, type Sort } from "@/lib/sheetTools";
import { calculate } from "@/lib/sheetFormula";
import { cn } from "@/lib/utils";

export type SheetLine = {
  id: string; date: string; number: string; who: string; what: string; category: string; account: string;
  in: number | null; out: number | null; balance: number; matched: boolean; receipt: "yes" | "missing" | "not needed";
  tid: string; reference: string; invoice: string; contract: string; reversal: boolean; fromBoard: boolean;
  iso: string; dir: string; cat: string; wallet: string; client: string; owner: string;
};
export type Choices = { category: (dir: string) => Option[]; account: Option[]; client: Option[] };
type Props = {
  /** The number of a line to stand on, from an alert. */
  goTo?: string;
  choices: Choices; can: (id: string, field: CashField) => string | null; onChange: (ids: string[], field: CashField, value: string) => Promise<boolean>; onNewOn: (day: string) => void;
  month: string; onMonth: (m: string) => void; lines: SheetLine[]; opening: number; canLog: boolean; canLink: boolean; showTotals: boolean; showHelp: boolean;
  full: boolean; onFull: (v: boolean) => void; title: string; onMove: () => void; onEdit: (id: string) => void; onSort: () => void;
  /** Opens the place to set opening and closing balances. */ onBalances?: () => void; onNew: () => void; onMatch: (id: string, on: boolean) => void; onLink: (id: string) => void; onReverse: (id: string) => void; /** Missing when lines cannot be deleted. */ onDelete?: (ids: string[]) => void; onDeleted?: () => void; onReceipt: (id: string) => void;
  attach: (id: string) => ReactNode; onExport: () => void; onTotals: () => void; onHelp: () => void;
};

const COLS = [
  { k: "date", l: "Date", w: 74 }, { k: "number", l: "Number", w: 112 }, { k: "who", l: "Who", w: 122 }, { k: "what", l: "What for", w: 106 }, { k: "category", l: "Category", w: 128 }, { k: "account", l: "Account", w: 118 },
  { k: "in", l: "Money in", w: 108, n: true }, { k: "out", l: "Money out", w: 114, n: true }, { k: "balance", l: "Balance", w: 100, n: true }, { k: "receipt", l: "Receipt", w: 88 }, { k: "matched", l: "Matched", w: 92 },
  { k: "client", l: "Client or project", w: 142 }, { k: "tid", l: "Transaction ID", w: 126 },
] as const;
type Key = (typeof COLS)[number]["k"];
/** Which cells can be changed here, and what each one saves. */
const EDITS: Partial<Record<Key, CashField>> = { who: "counterparty_name", what: "note", category: "category", account: "wallet_id", matched: "matched", client: "owner", tid: "tid" };
const LISTS: Key[] = ["category", "account", "matched", "client"];
const YES: Option[] = [{ v: "Yes", label: "Yes", hint: "It is on the statement", dot: "bg-emerald-600" }, { v: "No", label: "No", hint: "Not checked yet", dot: "bg-ink-faint" }];
const held = (r: SheetLine, k: Key) => (k === "category" ? r.cat : k === "account" ? r.wallet : k === "client" ? r.owner : k === "matched" ? (r.matched ? "Yes" : "No") : k === "who" ? r.who : k === "what" ? r.what : r.tid);
const L = (i: number) => String.fromCharCode(65 + i);
const cellText = (r: SheetLine, k: string) => { const v = k === "date" ? r.iso : k === "receipt" ? { yes: "Yes", missing: "Missing", "not needed": "Not needed" }[r.receipt] : k === "matched" ? (r.matched ? "Yes" : "No") : r[k as Key]; return String(v ?? ""); };
const sortText = cellText;
const money = (v: number) => v.toLocaleString("en-GB", { maximumFractionDigits: 2 });
const TABS = ["File", "Home", "Rows", "Formulas", "Data", "Review", "View"] as const;
const SHOW = [["all", "Everything"], ["in", "Money in"], ["out", "Money out"], ["open", "Not matched"], ["norec", "No receipt"]] as const;
type Show = (typeof SHOW)[number][0];

const raw = (r: SheetLine, c: number): number | string | null => {
  const v = r[COLS[c].k];
  return typeof v === "boolean" ? (v ? "Yes" : "No") : v;
};
const dayWord = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const shown = (r: SheetLine, c: number) => { const v = raw(r, c); return typeof v === "number" ? money(v) : v ?? ""; };

/** The finance cashbook on a computer: a sheet with a ribbon, a formula bar, month tabs and a details panel. */
export default function CashbookSheet(p: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Home");
  const [show, setShow] = useState<Show>(() => (new URLSearchParams(location.search).get("show") === "norec" ? "norec" : "all"));
  const [find, setFind] = useState("");
  const [at, setAt] = useState({ r: 0, c: 2 });
  const [panel, setPanel] = useState(() => window.innerWidth >= 1024);
  const [sum, setSum] = useState("");
  const [answer, setAnswer] = useState("");
  const [view, setView] = useState<"sheet" | "month">("sheet"), [edit, setEdit] = useState<string | null>(null), [typed, setTyped] = useState(""), [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<Sort>(null), [filters, setFilters] = useState<Filters>({}), [hidden, setHidden] = useState<Key[]>([]), [picked, setPicked] = useState<string[]>([]);
  const past = useRef<{ ids: string[]; field: CashField; value: string }[][]>([]), [canUndo, setCanUndo] = useState(false), last = useRef<string | null>(null), shut = useRef(false);
  const grid = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const q = find.trim().toLowerCase();
    return arrange(sift(p.lines.filter((l) =>
      (show === "all" || (show === "in" ? l.in !== null : show === "out" ? l.out !== null : show === "open" ? !l.matched : l.receipt === "missing")) &&
      (!q || [l.client, l.number, l.who, l.what, l.category, l.account, l.tid, l.reference, l.invoice, l.in, l.out].some((v) => String(v ?? "").toLowerCase().includes(q)))), filters, cellText), sort, sortText);
  }, [p.lines, show, find, filters, sort]);
  const sel = rows[at.r], vis = COLS.map((c, i) => ({ c, i })).filter((x) => !hidden.includes(x.c.k)), key = COLS[at.c].k, picks = rows.filter((l) => picked.includes(l.id)), narrowed = Object.values(filters).some((l) => l.length) || show !== "all" || !!find;
  useEffect(() => { setPicked([]); setFilters({}); setEdit(null); past.current = []; setCanUndo(false); }, [p.month]);
  const been = useRef("");
  useEffect(() => { if (!p.goTo || been.current === p.goTo) return; const r = rows.findIndex((l) => l.number === p.goTo); if (r < 0) return; been.current = p.goTo; setAt({ r, c: 2 }); requestAnimationFrame(() => grid.current?.querySelector(`[data-cell="${r}-2"]`)?.scrollIntoView({ block: "center" })); }, [p.goTo, rows]);
  const lock = (r: SheetLine, k: Key) => { const f = EDITS[k]; return !p.canLog || !f ? "no" : p.can(r.id, f); };
  const change = async (ids: string[], k: Key, value: string) => {
    const field = EDITS[k], list = p.lines.filter((l) => ids.includes(l.id) && held(l, k) !== value); if (!field || !list.length) return;
    setBusy(true); const before = [...list.reduce((m, l) => m.set(held(l, k), [...(m.get(held(l, k)) ?? []), l.id]), new Map<string, string[]>())].map(([v, i]) => ({ ids: i, field, value: v }));
    const ok = await p.onChange(list.map((l) => l.id), field, value); setBusy(false); if (ok) { past.current.push(before); setCanUndo(true); }
  };
  const undo = async () => { const u = past.current.pop(); setCanUndo(!!past.current.length); if (!u) return; setBusy(true); for (const x of u) await p.onChange(x.ids, x.field, x.value); setBusy(false); };
  const open = (first?: string) => {
    if (!sel || busy) return; const f = EDITS[key]; setTyped(""); shut.current = false;
    if (key === "balance" && p.onBalances) return p.onBalances();
    if (!f) return ["in", "out", "date", "balance"].includes(key) && p.canLog ? void toast(p.onDelete ? "Amounts and dates never change. Delete the line and log it again." : "Amounts and dates never change. Reverse the line and log it again.") : setPanel(true);
    if (!p.canLog) return setPanel(true);
    const no = p.can(sel.id, f); if (no) return void toast(no);
    const isList = LISTS.includes(key); if (isList && first) setTyped(first); setEdit(isList ? held(sel, key) : first ?? held(sel, key));
  };
  const done = (value: string, dy = 0, dx = 0) => { if (shut.current) return; shut.current = true; if (sel) void change([sel.id], key, value); setEdit(null); go(at.r + dy, dx ? next(at.c, dx) : at.c); };
  const next = (c: number, d: number) => { const i = vis.findIndex((x) => x.i === c); return vis[Math.max(0, Math.min(vis.length - 1, (i < 0 ? 0 : i) + d))].i; };
  const pick1 = (id: string, k: { shift: boolean; ctrl: boolean }) => { setPicked((l) => pickRows(rows.map((r) => r.id), l, last.current, id, k)); last.current = id; };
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
    if (edit !== null) return;
    const mod = e.ctrlKey || e.metaKey;
    const step: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageDown: [15, 0], PageUp: [-15, 0] };
    if (step[e.key]) { e.preventDefault(); go(at.r + step[e.key][0], step[e.key][1] ? next(at.c, step[e.key][1]) : at.c); }
    else if (e.key === "Home") { e.preventDefault(); go(e.ctrlKey ? 0 : at.r, 0); }
    else if (e.key === "End") { e.preventDefault(); go(e.ctrlKey ? rows.length - 1 : at.r, COLS.length - 1); }
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); open(); }
    else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); void undo(); }
    else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); fillDown(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && p.onDelete && (picks.length || sel)) { e.preventDefault(); if (picks.length || mod) p.onDelete(picks.length ? picks.map((l) => l.id) : [sel.id]); else toast("Press the row number first to delete the whole row."); }
    else if (e.key === "Escape" && picked.length) setPicked([]);
    else if (e.key.length === 1 && e.key !== " " && !mod && !e.altKey && EDITS[key] && p.canLog) { e.preventDefault(); open(e.key); }
  };
  const fillDown = () => { if (!sel || picks.length < 2 || !EDITS[key] || !p.canLog) return void toast("Pick the rows first by their numbers, then stand on the cell to copy."); void change(picks.map((l) => l.id), key, held(picks.some((l) => l.id === sel.id) ? sel : picks[0], key)); };
  const copy = () => sel && navigator.clipboard.writeText(COLS.map((_, i) => String(raw(sel, i) ?? "")).join("\t")).then(() => toast.success("Row copied. Paste it into any sheet.")).catch(() => toast.error("The row did not copy."));

  const { full, onFull } = p;
  useFullScreen(full, onFull);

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
  const loose = p.lines.filter((l) => !l.matched).length, norec = p.lines.filter((l) => l.receipt === "missing").length;

  const showOnly = SHOW.map(([k, l]) => <button key={k} type="button" onClick={() => setShow(k)} aria-pressed={show === k} className={cn("tab-btn focus-ring mx-1", show === k && "hero-ink")}>{l}{k === "open" ? ` ${loose}` : k === "norec" ? ` ${norec}` : ""}</button>);

  return (
    <section aria-label="Cashbook sheet" className={cn("overflow-hidden print:hidden", full ? "sheet-full fixed inset-0 z-[45] flex flex-col bg-paper-raised pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]" : "surface mb-6 !p-0")}>
      <div className="flex shrink-0 items-center border-b border-rule pr-2">
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pl-3" role="tablist" aria-label="Cashbook menu">
        <span className="pr-3 text-sm font-extrabold tracking-tight">{p.title}</span>
        {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("focus-ring min-h-11 border-b-2 px-3 text-sm font-semibold", tab === t ? "border-signal text-signal" : "border-transparent text-ink")}>{t}</button>)}
      </div>
      <div role="group" aria-label="See it as" className="ml-2 flex shrink-0 gap-1 rounded-lg bg-paper-sunken p-1">{([["sheet", "Sheet", Table2], ["month", "Calendar", CalendarDays]] as const).map(([k, l, I]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setEdit(null); setView(k); }} className={cn("focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-bold", view === k ? "bg-paper-raised text-signal shadow-sm" : "text-ink")}><I className="h-4 w-4" aria-hidden /><span className="max-sm:sr-only">{l}</span></button>)}</div>
      <button type="button" onClick={() => onFull(!full)} aria-pressed={full} className={cn("focus-ring ml-2 inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-bold", full ? "hero-ink" : "bg-paper-sunken text-ink")}>{full ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}{full ? "Close full screen" : "Full screen"}</button>
      </div>
      <div className="flex min-h-[78px] shrink-0 items-stretch overflow-x-auto border-b border-rule bg-paper-sunken/40" role="tabpanel" aria-label={tab}>
        {tab === "File" && <Group name="Take it out"><Btn icon={Download} label="Download" run={p.onExport} off={!p.lines.length} /><Btn icon={Printer} label="Print" run={() => printSheet(p.month, rows, inn, out, closing)} off={!rows.length} /></Group>}
        {tab === "Home" && <>
          {p.canLog && <Group name="Entries"><Btn icon={Plus} label="New entry" run={p.onNew} /><Btn icon={ArrowLeftRight} label="Move money" run={p.onMove} />{p.onBalances && <Btn icon={Landmark} label="Set balances" run={p.onBalances} />}<Btn icon={Pencil} label="Edit" run={() => sel && p.onEdit(sel.id)} off={!sel} /><Btn icon={Check} label={sel?.matched ? "Unmatch" : "Match"} run={() => sel && p.onMatch(sel.id, !sel.matched)} off={!sel} /><Btn icon={Undo2} label="Reverse" run={() => sel && p.onReverse(sel.id)} off={!sel || sel.reversal} />{p.onDelete && <Btn icon={Trash2} label="Delete" run={() => sel && p.onDelete?.([sel.id])} off={!sel} />}</Group>}
          <Group name="This row">{p.canLink && <Btn icon={Link2} label="Link invoice" run={() => sel && p.onLink(sel.id)} off={!sel} />}<Btn icon={Receipt} label="Open receipt" run={() => sel && p.onReceipt(sel.id)} off={sel?.receipt !== "yes"} /><Btn icon={Copy} label="Copy" run={copy} off={!sel} /></Group>
          <Group name="Panel"><Btn icon={PanelRight} label="Details" run={() => setPanel((v) => !v)} on={panel} /><Btn icon={BarChart3} label="Totals" run={p.onTotals} on={p.showTotals} /></Group>
        </>}
        {tab === "Rows" && <><Group name="Picked rows"><Btn icon={ListChecks} label={picked.length ? "Unpick" : "Pick all"} run={() => setPicked(picked.length ? [] : rows.map((r) => r.id))} off={!rows.length} on={picked.length > 0} />{p.canLog && <Btn icon={ArrowDownToLine} label="Fill down" run={fillDown} off={picks.length < 2 || busy} />}{p.canLog && <Btn icon={Undo2} label="Undo" run={() => void undo()} off={!canUndo || busy} />}{p.onDelete && <Btn icon={Trash2} label="Delete" run={() => p.onDelete?.(picks.map((l) => l.id))} off={!picks.length} />}</Group><Group name="Order and filter"><Btn icon={ArrowDownAZ} label="By date" run={() => setSort(null)} on={!sort} /><Btn icon={FilterX} label="Clear filters" run={() => { setFilters({}); setShow("all"); setFind(""); }} off={!narrowed} /><Btn icon={Eye} label={hidden.length ? `Show ${hidden.length} hidden` : "None hidden"} run={() => setHidden([])} off={!hidden.length} /></Group></>}
        {tab === "Formulas" && <><Group name="Work out the column you are in"><Btn icon={Sigma} label="Sum" run={() => quick("SUM")} off={!rows.length} /><Btn icon={Sigma} label="Average" run={() => quick("AVERAGE")} off={!rows.length} /><Btn icon={Sigma} label="Largest" run={() => quick("MAX")} off={!rows.length} /><Btn icon={Sigma} label="Smallest" run={() => quick("MIN")} off={!rows.length} /><Btn icon={Sigma} label="Count" run={() => quick("COUNTA")} off={!rows.length} /></Group><p className="max-w-md self-center px-4 text-sm text-ink-soft">Or type your own below, like =SUM(G2:G9)-SUM(H2:H9). Answers are for you to read and are never saved in the book.</p></>}
        {tab === "Data" && <><Group name="Bring in"><Link to="/app/finance/match" className="focus-ring flex min-w-16 flex-col items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold hover:bg-paper-sunken"><Upload className="h-4 w-4" aria-hidden />Bank statement</Link></Group><div className="flex items-center px-2">{showOnly}</div></>}
        {tab === "Review" && <><Group name="Things to fix"><Btn icon={CheckCheck} label={`${loose} not matched`} run={() => setShow(show === "open" ? "all" : "open")} on={show === "open"} /><Btn icon={AlertTriangle} label={`${norec} no receipt`} run={() => setShow(show === "norec" ? "all" : "norec")} on={show === "norec"} />{p.canLog && <Btn icon={Landmark} label="Check accounts" run={p.onSort} />}</Group>{p.onDeleted && <Group name="Record"><Btn icon={Trash2} label="Deleted lines" run={p.onDeleted} /></Group>}<Group name="Month end"><Btn icon={CheckCheck} label="Sign off" run={() => document.getElementById("month-close")?.scrollIntoView({ behavior: "smooth", block: "center" })} /></Group></>}
        {tab === "View" && <Group name="Show"><Btn icon={full ? Minimize2 : Maximize2} label={full ? "Close full" : "Full screen"} run={() => onFull(!full)} on={full} /><Btn icon={PanelRight} label="Details" run={() => setPanel((v) => !v)} on={panel} /><Btn icon={BarChart3} label="Totals" run={p.onTotals} on={p.showTotals} /><Btn icon={HelpCircle} label="How it works" run={p.onHelp} on={p.showHelp} /></Group>}
      </div>
      <form className={cn("flex shrink-0 items-center gap-2 border-b border-rule px-3 py-2", view === "month" && "hidden")} onSubmit={(e) => { e.preventDefault(); if (sum.trim()) work(sum); }}>
        <span className="num w-16 shrink-0 rounded-md border border-rule bg-paper-raised py-2 text-center text-sm font-bold" aria-label="Selected cell">{sel ? `${L(at.c)}${at.r + 2}` : ""}</span>
        <span className="font-serif text-sm font-bold italic" aria-hidden>fx</span>
        <input aria-label="Formula bar" className="field min-h-10 !w-auto min-w-0 flex-1 text-sm" value={sum} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (sum.trim()) work(sum); } }} placeholder={sel ? String(shown(sel, at.c)) : ""} onChange={(e) => { setSum(e.target.value); setAnswer(""); }} />
        {answer && <output className="num max-w-xs text-sm font-bold text-ink">{answer}</output>}
        <input type="search" aria-label="Find in this sheet" placeholder="Find in this sheet" className="field min-h-10 !w-52 shrink-0 text-sm max-sm:!w-28" value={find} onChange={(e) => setFind(e.target.value)} />
      </form>
      {view === "sheet" && picks.length > 0 && <PickedBar n={picks.length} one="line picked" many="lines picked" onClear={() => setPicked([])}>
        {p.canLog && <><PickButton label="Category" options={p.choices.category(picks.every((l) => l.dir === "in") ? "in" : "out")} onPick={(v) => void change(picks.map((l) => l.id), "category", v)} /><PickButton label="Account" options={p.choices.account} onPick={(v) => void change(picks.map((l) => l.id), "account", v)} /><PickButton label="Client or project" options={p.choices.client} onPick={(v) => void change(picks.map((l) => l.id), "client", v)} /><PickButton label="Matched" options={YES} onPick={(v) => void change(picks.map((l) => l.id), "matched", v)} />{p.onDelete && <button type="button" onClick={() => p.onDelete?.(picks.map((l) => l.id))} className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-md bg-paper-raised px-3 text-sm font-bold text-signal"><Trash2 className="h-4 w-4" aria-hidden />Delete</button>}</>}
        <span className="num text-sm">In <b>{money(picks.reduce((a, l) => a + (l.in ?? 0), 0))}</b>, out <b>{money(picks.reduce((a, l) => a + (l.out ?? 0), 0))}</b></span></PickedBar>}
      {view === "month" ? <div className={cn("flex", full ? "min-h-0 flex-1" : "min-h-[640px]")}><CashMonth key={p.month} month={p.month} lines={p.lines} canLog={p.canLog} onNew={p.onNewOn} onEdit={p.onEdit} /></div> : <div className={cn("relative flex", full ? "min-h-0 flex-1" : "h-[min(62vh,640px)]")}>
        <div ref={grid} className="min-w-0 flex-1 overflow-auto" onKeyDown={keys}>
          <table role="grid" aria-label={`Cashbook for ${name(p.month)}`} aria-rowcount={rows.length + 1} className="border-separate border-spacing-0 text-[13px]" style={{ tableLayout: "fixed", width: "100%", minWidth: 44 + vis.reduce((a, x) => a + x.c.w, 0) }}>
            <colgroup><col style={{ width: 44 }} />{vis.map(({ c }) => <col key={c.k} style={{ width: c.w }} />)}</colgroup>
            <thead><tr><th className="sticky left-0 top-0 z-20 border-b border-r border-rule bg-paper-sunken p-0"><button type="button" aria-label={picked.length ? "Unpick every row" : "Pick every row"} onClick={() => setPicked(picked.length ? [] : rows.map((r) => r.id))} className="focus-ring grid min-h-11 w-full place-items-center"><span aria-hidden className={cn("h-4 w-4 rounded border-2", picked.length ? "border-signal bg-signal" : "border-rule-strong")} /></button></th>{vis.map(({ c, i }) => <th key={c.k} scope="col" className={cn("sticky top-0 z-10 border-b border-r border-rule bg-paper-sunken px-2 py-1 font-bold", "n" in c ? "text-right" : "text-left", at.c === i && "text-signal")}><span className="block text-center text-[11px] font-medium text-ink-soft">{L(i)}</span>{"n" in c && c.k === "balance" ? c.l : <ColumnMenu label={c.l} id={c.k} sort={sort} onSort={setSort} right={"n" in c} filter={filters[c.k] ?? []} onFilter={(l) => setFilters((f) => ({ ...f, [c.k]: l }))} values={choices(p.lines, c.k, cellText).map((o) => ({ v: o.v, label: o.v ? ("n" in c ? money(Number(o.v)) : c.k === "date" ? dayWord(o.v) : o.v) : "Empty", hint: o.n > 1 ? `${o.n} lines` : undefined }))} onHide={c.k === "who" ? undefined : () => setHidden((h) => [...h, c.k])} />}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, y) => (
                <tr key={r.id} aria-selected={at.r === y} className={at.r === y || picked.includes(r.id) ? "bg-signal/5" : undefined}>
                  <th scope="row" className={cn("num sticky left-0 z-[5] border-b border-r border-rule bg-paper-sunken p-0 text-center font-medium")}><button type="button" tabIndex={-1} aria-pressed={picked.includes(r.id)} aria-label={`Pick row ${y + 2}`} onClick={(e) => pick1(r.id, { shift: e.shiftKey, ctrl: true })} className={cn("block min-h-9 w-full", picked.includes(r.id) ? "bg-signal font-bold text-white" : at.r === y ? "text-signal" : "text-ink-soft")}>{y + 2}</button></th>
                  {vis.map(({ c, i: x }) => {
                    const on = at.r === y && at.c === x, editing = on && edit !== null, isList = LISTS.includes(c.k), box = editing && !isList, miss = c.k === "receipt" && r.receipt === "missing";
                    return <td key={c.k} role="gridcell" data-cell={`${y}-${x}`} tabIndex={on ? 0 : -1} aria-selected={on} title={String(shown(r, x))} onClick={() => !editing && (on && EDITS[c.k] ? open() : go(y, x))} onDoubleClick={() => !editing && open()}
                      className={cn("group/cell relative cursor-cell truncate border-b border-r border-rule outline-none", box ? "p-0" : "px-2 py-2", "n" in c && "num text-right", c.k === "in" && "money-in", c.k === "balance" && "font-semibold", c.k === "balance" && r.balance < 0 && "text-signal", miss && "font-semibold text-signal", on && "shadow-[inset_0_0_0_2px_hsl(var(--signal))]")}>{box ? <input data-cell-editor autoFocus aria-label={`${c.l} for ${r.number}`} value={edit ?? ""} onChange={(e) => setEdit(e.target.value)} onBlur={() => done(edit ?? "")} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") { setEdit(null); go(y, x); } else if (e.key === "Enter") { e.preventDefault(); done(edit ?? "", 1); } else if (e.key === "Tab") { e.preventDefault(); done(edit ?? "", 0, e.shiftKey ? -1 : 1); } }} className="w-full bg-paper-raised px-2 py-2 text-[13px] outline-none" /> : c.k === "matched" ? <span className="inline-flex items-center gap-2"><span aria-hidden className={cn("round h-2 w-2 rounded-full", r.matched ? "bg-emerald-600" : "bg-ink-faint")} />{r.matched ? "Yes" : "No"}</span> : c.k === "receipt" ? (miss ? "Missing" : r.receipt === "yes" ? "Yes" : "Not needed") : shown(r, x)}{editing && isList && <CellMenu label={c.l} typed={typed} value={held(r, c.k)} options={c.k === "category" ? p.choices.category(r.dir) : c.k === "account" ? p.choices.account : c.k === "client" ? p.choices.client : YES} onPick={(v) => done(v)} onClose={() => { setEdit(null); go(y, x); }} />}{isList && !lock(r, c.k) && <Caret show={on} />}</td>;
                  })}
                </tr>
              ))}
              {p.canLog && !narrowed && !sort && <tr><th className="num sticky left-0 border-b border-r border-rule bg-paper-sunken py-2 text-center font-medium text-ink-soft">{rows.length + 2}</th><td colSpan={vis.length} className="border-b border-rule bg-signal/5"><button type="button" onClick={p.onNew} className="focus-ring min-h-9 px-2 text-left font-bold text-signal">New row</button></td></tr>}
              {!rows.length && <tr><td colSpan={vis.length + 1} className="px-4 py-8 text-sm text-ink-soft">{p.lines.length ? "Nothing matches. Change the filter or the search." : "Nothing recorded for this month yet."}</td></tr>}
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
              {p.onDelete && <button type="button" className="tab-btn focus-ring !text-signal" onClick={() => p.onDelete?.([sel.id])}>Delete</button>}
            </div>
          </aside>
        )}
      </div>}
      <div className="flex shrink-0 items-center border-t max-md:flex-col max-md:items-stretch border-rule bg-paper-sunken/40">
        <div ref={strip} className="no-scrollbar relative flex min-w-0 flex-1 overflow-x-auto" role="tablist" aria-label="Months">
          {months.map((m) => <button key={m} type="button" role="tab" aria-selected={p.month === m} onClick={() => p.onMonth(m)} className={cn("focus-ring min-h-11 shrink-0 border-r border-t-2 border-r-rule px-3 text-sm font-bold", p.month === m ? "border-t-signal bg-paper-raised text-signal" : "border-t-transparent text-ink")}>{name(m)}</button>)}
          <label className="flex shrink-0 items-center px-2"><span className="sr-only">Another month</span><input type="month" value={p.month} onChange={(e) => e.target.value && p.onMonth(e.target.value)} className="field h-9 !w-40 text-sm" /></label>
          <Link to="/app/finance/reports" className="focus-ring flex min-h-11 shrink-0 items-center px-3 text-sm font-bold">Year</Link>
        </div>
        <p className="num shrink-0 px-4 text-sm font-semibold max-md:border-t max-md:border-rule max-md:py-2">{p.onBalances ? <button type="button" onClick={p.onBalances} title="Set what the account really held" className="focus-ring min-h-10 rounded-md underline decoration-dotted underline-offset-4 hover:text-signal">Brought in {money(p.opening)}</button> : <>Brought in {money(p.opening)}</>}<span className="mx-3">In {money(inn)}</span>Out {money(out)}<span className="ml-3 font-extrabold">Balance {money(closing)}</span></p>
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
