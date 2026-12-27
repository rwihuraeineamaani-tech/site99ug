import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownAZ, ArrowDownToLine, BarChart3, Ban, CalendarDays, Camera, Copy, Download, ExternalLink, Eye, FileText, FilterX, Hash, Link2, Link2Off, ListChecks, Maximize2, MessageSquareText, Minimize2, Plus, Repeat, SquareArrowOutUpRight, Table2, Undo2, WrapText } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { ink, Label, red } from "@/components/content/bits";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import { Btn, Group, useFullScreen } from "@/components/sheet/parts";
import { Caret, CellMenu, ColumnMenu, PickButton, PickedBar, type Option } from "@/components/sheet/menus";
import MonthGrid, { dayName } from "@/components/sheet/MonthGrid";
import { arrange, choices, pickRows, plusDays, repeatDates, sift, tally, type Filters, type Sort } from "@/lib/sheetTools";
import { useStudio, type Item, type Studio } from "@/hooks/useStudio";
import { supabase } from "@/integrations/supabase/client";
import { PLATFORMS, POST_WINDOWS, refCode } from "@/lib/contentFlow";
import { columns, dayOn, newRow, pathTo, planPaste, readPaste, readStatus, same, sheetStatus, SHEET_TYPES, shortDay, shown, STATUSES, toSave, totals, typeWord, value, windowTime, windowWord, type Col, type NewRow, type PastePlan, type Status } from "@/lib/contentSheet";
import { editorsOf, isEditorRole, may, webLink } from "@/lib/studio";
import { change } from "@/lib/studioMoves";
import { kampalaToday } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

const DOT: Record<Status, string> = { Planned: "bg-ink-faint", Editing: "bg-amber-500", "Under review": "bg-sky-500", Ready: "bg-lime-500", Posted: "bg-emerald-600", Cancelled: "bg-signal" };
const SHOW = [["all", "Everything"], ["caption", "No caption"], ["drive", "No Drive link"], ["link", "No post link"], ["numbers", "No numbers"]] as const;
type Show = (typeof SHOW)[number][0];
const blank = (month: string): NewRow => ({ date: month === "none" ? null : kampalaToday().startsWith(month) ? kampalaToday() : `${month}-01`, time: "19:00", title: "", type: SHEET_TYPES[0], caption: "", drive: "", notes: "", ready: null });
const LISTS: Col["kind"][] = ["status", "type", "window", "apps", "person"];
const STATUS_LIST: Option[] = STATUSES.map((s) => ({ v: s, label: s, dot: DOT[s], hint: { Planned: "Not started", Editing: "Filmed, being cut", "Under review": "Waiting for a yes", Ready: "Approved, can go out", Posted: "It is live", Cancelled: "Not going out" }[s] }));
const windowList = (now: string): Option[] => [...(now && !POST_WINDOWS.some((w) => windowTime(w.key) === now) ? [{ v: now, label: now }] : []), ...POST_WINDOWS.map((w) => ({ v: windowTime(w.key) as string, label: w.label.replace(" traffic", ""), hint: w.range }))];
const input = "w-full min-w-0 bg-transparent px-2 py-2 text-[13px] text-ink outline-none focus-visible:shadow-[inset_0_0_0_2px_hsl(var(--signal))]";
const Windows = ({ now }: { now?: string }) => <>{now && !POST_WINDOWS.some((w) => windowTime(w.key) === now) && <option value={now}>{now}</option>}{POST_WINDOWS.map((w) => <option key={w.key} value={windowTime(w.key) as string}>{w.label.replace(" traffic", "")}, {w.range}</option>)}</>;
const Types = ({ now }: { now?: string }) => <>{[...new Set([...(now ? [now] : []), ...SHEET_TYPES])].map((t) => <option key={t} value={t}>{typeWord(t)}</option>)}</>;
const StatusWord = ({ s }: { s: Status }) => <span className="inline-flex items-center gap-2 font-semibold"><span className={cn("h-2 w-2 shrink-0 rounded-full round", DOT[s])} aria-hidden />{s}</span>;

/** One client's content calendar as a sheet: a tab for each month, a row for each post. Everything typed here is the real post. */
export default function CalendarSheet({ residentId, name }: { residentId: string; name: string }) {
  const st = useStudio(), qc = useQueryClient();
  const [month, setMonth] = useState(st.today.slice(0, 7));
  const [tab, setTab] = useState<"Home" | "Rows" | "Review" | "View">("Home");
  const [show, setShow] = useState<Show>("all"), [find, setFind] = useState("");
  const [full, setFull] = useState(false), [links, setLinks] = useState(true), [nums, setNums] = useState(true), [wrap, setWrap] = useState(false), [mix, setMix] = useState(false);
  const [at, setAt] = useState<{ id: string; col: string }>({ id: "", col: "title" });
  const [edit, setEdit] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewRow | null>(null);
  const [paste, setPaste] = useState<PastePlan | null>(null);
  const [stop, setStop] = useState<Item | null>(null);
  const [form, setForm] = useState<Item | "new" | null>(null);
  const [busy, setBusy] = useState(0), [typed, setTyped] = useState("");
  const [view, setView] = useState<"sheet" | "month">("sheet"), [addOn, setAddOn] = useState<string | null>(null), [dayOpen, setDayOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>(null), [filters, setFilters] = useState<Filters>({}), [hidden, setHidden] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]), [again, setAgain] = useState<Item | null>(null), last = useRef<string | null>(null);
  const undo = useRef<{ id: string; col: Col; text: string }[]>([]), [canUndo, setCanUndo] = useState(false);
  const grid = useRef<HTMLDivElement>(null), draftName = useRef<HTMLInputElement>(null), queue = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0);
  useFullScreen(full, setFull);

  const mine = useMemo(() => st.items.filter((i) => i.resident_id === residentId && i.stage !== "Rejected"), [st.items, residentId]);
  const apps = useMemo(() => [...new Set([...(st.apps[residentId]?.length ? st.apps[residentId] : ["Instagram", "TikTok"]), ...mine.flatMap((i) => i.posted_links.map((l) => l.split(": ")[0])).filter((a) => /^[A-Za-z ]+$/.test(a))])].sort((a, b) => ["Instagram", "TikTok"].indexOf(b) - ["Instagram", "TikTok"].indexOf(a)).sort((a, b) => Number(b === "Instagram") - Number(a === "Instagram")), [st.apps, residentId, mine]);
  const readyBy = !!mine[0] && "ready_by" in mine[0];
  const all = useMemo(() => columns(apps, readyBy), [apps, readyBy]);
  const cols = useMemo(() => all.filter((c) => !hidden.includes(c.id) && (links || c.kind !== "link") && (nums || (c.kind !== "num" && c.kind !== "rate"))), [all, links, nums, hidden]);
  const inMonth = useMemo(() => mine.filter((i) => (dayOn(i)?.slice(0, 7) ?? "none") === month).sort((a, b) => (dayOn(a) ?? "").localeCompare(dayOn(b) ?? "") || a.ref_no - b.ref_no), [mine, month]);
  const { crew: crews, person } = st;
  const editorOf = useCallback((i: Item) => editorsOf(crews[i.id] ?? [])[0] ?? "", [crews]);
  /* The editor lives with the crew, not on the post, so these two read it from there. */
  const val = useCallback((i: Item, c: Col) => (c.id === "editor" ? person(editorOf(i))?.name ?? "" : value(i, c)), [editorOf, person]);
  const say = useCallback((i: Item, c: Col) => (c.id === "editor" ? val(i, c) : shown(i, c)), [val]);
  const byCol = useCallback((i: Item, id: string) => { const c = all.find((x) => x.id === id); return c ? val(i, c) : ""; }, [all, val]);
  const lacks = useCallback((i: Item, k: Show) => {
    const s = sheetStatus(i); if (k === "all") return true; if (s === "Cancelled") return false;
    if (k === "caption") return !(i.client_caption || i.caption_suggestions)?.trim();
    if (k === "drive") return !i.edit_file_url && !st.video[i.id] && s !== "Planned";
    if (k === "link") return s === "Posted" && !i.posted_links.length;
    return s === "Posted" && !all.some((c) => c.num === "views" && value(i, c));
  }, [all, st.video]);
  const rows = useMemo(() => { const q = find.trim().toLowerCase(); return arrange(sift(inMonth.filter((i) => lacks(i, show) && (!q || all.some((c) => say(i, c).toLowerCase().includes(q)))), filters, byCol), sort, byCol); }, [inMonth, show, find, lacks, all, filters, sort, byCol, say]);
  const picks = rows.filter((i) => picked.includes(i.id)), narrowed = Object.values(filters).some((l) => l.length) || show !== "all" || !!find;
  const y = Math.max(0, rows.findIndex((r) => r.id === at.id)), x = Math.max(0, cols.findIndex((c) => c.id === at.col)), sel = rows[y] as Item | undefined, col = cols[x];
  const sum = totals(inMonth, apps);

  const months = useMemo(() => {
    const has = new Set(mine.map((i) => dayOn(i)?.slice(0, 7)).filter((m): m is string => !!m)), [yy, mm] = st.today.split("-").map(Number);
    for (let i = -1; i <= 2; i++) has.add(new Date(Date.UTC(yy, mm - 1 + i, 1)).toISOString().slice(0, 7));
    if (month !== "none") has.add(month);
    return [...has].sort();
  }, [mine, st.today, month]);
  const undated = mine.filter((i) => !dayOn(i)).length;
  const monthName = (m: string, long = false) => (m === "none" ? "No date" : new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: long ? "long" : "short", year: long ? "numeric" : "2-digit", timeZone: "UTC" }));

  /** Says in words why a cell cannot be changed, or null when it can. */
  const can = useCallback((i: Item, c: Col): string | null => {
    const me = st.meFor(i), crew = st.crew[i.id] ?? [], s = sheetStatus(i), ok = (a: Parameters<typeof may>[0]) => may(a, i, me, crew);
    if (c.kind === "rate") return "This is worked out from the numbers.";
    if (c.id === "title" || c.id === "type") return ok("names") ? null : "The name and type are fixed once a post is added.";
    if (c.id === "status") return ok("restore") || ok("details") ? null : "You cannot move this post.";
    if (s === "Cancelled") return "This post is cancelled. Change its status first.";
    if (c.id === "editor") return ok("team") ? null : "Only the client's handler or a founder changes the editor.";
    if (c.kind === "num") return ok("numbers") ? null : s === "Posted" ? "Only the client's handler or a founder adds numbers." : "Numbers go in after it is posted.";
    return ok("details") ? null : "You cannot change this post.";
  }, [st]);

  /* Saves run one after another. The sheet shows each change at once, and reads the lists again when the last one lands. */
  const run = useCallback((job: () => Promise<void>) => {
    waiting.current++; setBusy(waiting.current);
    const p = queue.current.then(job).then(() => true, (e: Error) => { toast.error(e.message); return false; });
    queue.current = p.finally(() => { waiting.current--; setBusy(waiting.current); if (!waiting.current) void st.refresh(); });
    return p;
  }, [st]);
  const fresh = useCallback((id: string) => (qc.getQueryData(["studio"]) as Studio | undefined)?.items.find((i) => i.id === id), [qc]);
  const show1 = useCallback((id: string, values: Record<string, unknown>) => {
    void qc.cancelQueries({ queryKey: ["studio"] });
    qc.setQueryData(["studio"], (d: Studio | undefined) => d && { ...d, items: d.items.map((i) => (i.id === id ? ({ ...i, ...values } as Item) : i)) });
  }, [qc]);
  const move = useCallback((i: Item, to: Status) => {
    if (to === "Cancelled") return void setStop(i);
    const cancelled = sheetStatus(i) === "Cancelled";
    let path: string[];
    try { path = pathTo(i.stage, to); } catch (e) { if (!(cancelled && to === "Planned")) return void toast.error((e as Error).message); path = []; }
    const day = dayOn(i);
    if (to === "Posted" && !day) return void toast.error("Give it a posting date first.");
    if (to === "Posted" && (day as string) > st.today) return void toast.error("Its posting date is still ahead. Change the date first.");
    void run(async () => {
      if (cancelled) { const { error } = await supabase.rpc("restore_post", { _id: i.id }); if (error) throw new Error(error.message); }
      for (const stage of path) {
        const from = Date.parse(`${day}T${value(i, { id: "window", l: "", group: "", w: 0, kind: "window" }) || "18:00"}:00+03:00`);
        await change(i.id, { stage, ...(stage === "Posted" ? { posted_from: new Date(from).toISOString(), posted_to: new Date(from + 2 * 3600_000).toISOString() } : {}) });
      }
      toast.success(`${i.title} is ${to.toLowerCase()} now.`);
    });
  }, [run, st.today]);
  const save = useCallback((i0: Item, c: Col, text: string, keep = true): void => {
    const i = fresh(i0.id) ?? i0;
    if (same(i, c, text, month === "none" ? st.today.slice(0, 7) : month)) return;
    const no = can(i, c); if (no) return void toast.error(no);
    if (c.id === "status") { const s = readStatus(text); return s ? move(i, s) : void toast.error("Choose a status from the list."); }
    if (c.id === "title" || c.id === "type") {
      if (!text.trim()) return void toast.error("A post needs a name.");
      const v = { [c.id === "title" ? "title" : "content_type"]: text.trim() }; show1(i.id, v); return void run(() => change(i.id, v));
    }
    try {
      const v = toSave(i, c, text, month === "none" ? st.today.slice(0, 7) : month), old = value(i, c);
      if (c.id === "date" && i.posted_at) {
        if (!v.planned_at) throw new Error("A posted video needs its date.");
        return void run(async () => { const { error } = await supabase.rpc("set_posted_date", { _id: i.id, _day: v.planned_at as string }); if (error) throw new Error(error.message); });
      }
      if (keep) { undo.current.push({ id: i.id, col: c, text: old }); setCanUndo(true); }
      show1(i.id, v);
      void run(() => change(i.id, v));
    } catch (e) { toast.error((e as Error).message); }
  }, [can, fresh, month, move, run, show1, st.today]);
  const setEditor = useCallback((i: Item, who: string) => {
    const no = can(i, { id: "editor", l: "", group: "", w: 0, kind: "person" }); if (no) return void toast.error(no);
    const row = (crews[i.id] ?? []).find((c) => isEditorRole(c.role)); if ((row?.user_id ?? "") === who) return;
    void run(async () => { const { error } = row ? await supabase.from("content_crew").update({ user_id: who || null }).eq("id", row.id) : await supabase.from("content_crew").insert({ content_id: i.id, role: "Editor", user_id: who || null, sort: (crews[i.id] ?? []).length }); if (error) throw new Error(error.message); toast.success(who ? `${person(who)?.name ?? "They"} will edit ${i.title}.` : "No editor now."); });
  }, [can, crews, person, run]);
  /** Puts the same thing in one column of every picked row. Rows that cannot take it are skipped and counted. */
  const fillAll = (c: Col, text: string) => { const ok = picks.filter((i) => !can(i, c)); ok.forEach((i) => (c.id === "editor" ? setEditor(i, text) : save(i, c, text))); if (ok.length < picks.length) toast.warning(`${picks.length - ok.length} of ${picks.length} could not be changed.`); };
  const colOf = (id: string) => all.find((c) => c.id === id) as Col;
  const fillDown = () => { if (!sel || picks.length < 2) return void toast("Pick the rows first by their numbers, then stand on the cell to copy."); if (["title", "type", "status"].includes(col.id) || col.kind === "num" || col.kind === "rate") return void toast("This column cannot be filled down."); const from = picks.some((p) => p.id === sel.id) ? sel : picks[0]; fillAll(col, col.id === "editor" ? editorOf(from) : value(from, col)); };
  const shift = (n: number) => { const c = colOf("date"), l = picks.filter((i) => dayOn(i) && !i.posted_at); l.forEach((i) => save(i, c, plusDays(dayOn(i) as string, n))); if (l.length < picks.length) toast.warning("Posted and undated posts stay where they are."); };
  const back = () => { const u = undo.current.pop(); setCanUndo(!!undo.current.length); const i = u && fresh(u.id); if (u && i) { save(i, u.col, u.text, false); setAt({ id: u.id, col: u.col.id }); } };
  const add = async (list: NewRow[]) => {
    const { error } = await supabase.from("content_items").insert(list.map((r) => newRow(r, residentId, st.userId)) as never);
    if (error) { toast.error(error.message); return false; }
    toast.success(list.length === 1 ? `${list[0].title} is on the calendar.` : `${list.length} posts added.`);
    if (view === "sheet" && list.length === 1 && (list[0].date?.slice(0, 7) ?? "none") !== month) setMonth(list[0].date?.slice(0, 7) ?? "none");
    await st.refresh(); return true;
  };
  const addDraft = async () => { if (!draft) return; if (!draft.title.trim()) return void toast.error("Type the name first."); if (draft.drive && !webLink(draft.drive)) return void toast.error("The Drive link is not a web link."); if (await add([{ ...draft, title: draft.title.trim(), drive: webLink(draft.drive) ?? "" }])) { setDraft(blank(month)); draftName.current?.focus(); } };
  const startDraft = () => { setShow("all"); setFind(""); setFilters({}); setDraft((d) => d ?? blank(month)); requestAnimationFrame(() => { draftName.current?.scrollIntoView({ block: "nearest" }); draftName.current?.focus(); }); };

  const go = (r: number, c: number) => {
    const i = rows[Math.max(0, Math.min(rows.length - 1, r))], k = cols[Math.max(0, Math.min(cols.length - 1, c))]; if (!i) return;
    setEdit(null); setAt({ id: i.id, col: k.id });
    requestAnimationFrame(() => { const el = grid.current?.querySelector<HTMLElement>(`[data-cell="${i.id}|${k.id}"]`); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  };
  const open = (first?: string) => { setTyped(""); if (!sel) return; const no = can(sel, col); if (no) return void toast(no); const list = ["status", "type", "window", "apps", "person"].includes(col.kind); if (list && first) setTyped(first); setEdit(list ? value(sel, col) : first ?? value(sel, col)); };
  const done = (text: string, dy = 0, dx = 0) => { if (sel) save(sel, col, text); if (dy || dx) go(y + dy, x + dx); else setEdit(null); };
  const pick1 = (id: string, k: { shift: boolean; ctrl: boolean }) => { setPicked((l) => pickRows(rows.map((r) => r.id), l, last.current, id, k)); last.current = id; };
  const keys = (e: KeyboardEvent) => {
    if (edit !== null || (e.target as HTMLElement).closest("[data-draft]")) return;
    const step: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageDown: [12, 0], PageUp: [-12, 0], Tab: [0, e.shiftKey ? -1 : 1] };
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Tab" && ((e.shiftKey && x === 0) || (!e.shiftKey && x === cols.length - 1))) return;
    if (step[e.key]) { e.preventDefault(); go(y + step[e.key][0], x + step[e.key][1]); }
    else if (e.key === "Home") { e.preventDefault(); go(mod ? 0 : y, 0); } else if (e.key === "End") { e.preventDefault(); go(mod ? rows.length - 1 : y, cols.length - 1); }
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); open(); }
    else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); back(); }
    else if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); fillDown(); } else if (e.key === " " && e.shiftKey && sel) { e.preventDefault(); pick1(sel.id, { shift: false, ctrl: true }); } else if (e.key === "Escape" && picked.length) setPicked([]);
    else if (mod && e.key.toLowerCase() === "c" && sel && !window.getSelection()?.toString()) { e.preventDefault(); void navigator.clipboard.writeText(val(sel, col)).then(() => toast.success("Copied.")).catch(() => toast.error("It did not copy.")); }
    else if ((e.key === "Delete" || e.key === "Backspace") && sel && !["status", "title", "type"].includes(col.id)) { e.preventDefault(); if (col.id === "editor") setEditor(sel, ""); else save(sel, col, ""); }
    else if (e.key.length === 1 && !mod && !e.altKey) { e.preventDefault(); open(col.kind === "date" ? undefined : e.key); }
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (edit !== null || (e.target as HTMLElement).closest("[data-draft]")) return;
    const block = readPaste(e.clipboardData.getData("text/plain")); if (!col) return;
    e.preventDefault();
    if (block.length === 1 && block[0].length === 1 && sel) return save(sel, col, block[0][0]);
    setPaste(planPaste(block, { row: sel ? y : 0, col: all.indexOf(col) }, rows, all, month === "none" ? st.today.slice(0, 7) : month, can));
  };
  const keepPaste = async () => { const p = paste; setPaste(null); if (!p) return; p.cells.forEach((c) => c.col.id !== "status" && save(c.item, c.col, c.text)); p.cells.forEach((c) => c.col.id === "status" && save(c.item, c.col, c.text)); if (p.rows.length) await add(p.rows); };
  const csv = () => {
    const q = (t: string) => `"${t.replace(/"/g, '""').replace(/^([=+@-])/, "'$1")}"`;
    const text = "\ufeff" + [all.map((c) => q(c.app && c.kind !== "link" ? `${c.app} ${c.l}` : c.l)).join(","), ...rows.map((r) => all.map((c) => q(val(r, c))).join(","))].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `${name} content calendar ${month}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const copyRow = () => sel && void navigator.clipboard.writeText(all.map((c) => { const v = val(sel, c); return /[\t\n"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join("\t")).then(() => toast.success("Row copied. Paste it into any sheet.")).catch(() => toast.error("The row did not copy."));
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = strip.current, on = s?.querySelector<HTMLElement>('[aria-selected="true"]'); if (s && on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2; }, [month, full]);

  if (st.loading) return <p className="py-10 text-sm text-ink-soft">Loading the calendar.</p>;
  if (st.error) return <p className="py-10 text-sm font-semibold text-signal">The calendar did not load. {st.error.message}</p>;

  const editor = (): ReactNode => {
    if (!sel || edit === null) return null;
    const base = { "data-cell-editor": true, autoFocus: true, "aria-label": `${col.l} for ${sel.title}` } as const, k = (e: KeyboardEvent, text: string) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); setEdit(null); go(y, x); } else if (e.key === "Enter" && !(e.shiftKey || e.altKey)) { e.preventDefault(); done(text, 1); } else if (e.key === "Tab") { e.preventDefault(); done(text, 0, e.shiftKey ? -1 : 1); } };
    const menu = (options: Option[], v: string, onPick = done) => <CellMenu label={col.l} options={options} value={v} typed={typed} onPick={onPick} onClose={() => { setEdit(null); go(y, x); }} />;
    if (col.kind === "status") return menu(STATUS_LIST, edit);
    if (col.kind === "type") return menu([...new Set([edit, ...SHEET_TYPES])].map((t) => ({ v: t, label: typeWord(t) })), edit);
    if (col.kind === "window") return <CellMenu label={col.l} options={windowList(edit)} value={edit} typed={typed} onPick={done} onClose={() => { setEdit(null); go(y, x); }} footer={<label className="flex items-center gap-2 border-t border-rule px-3 py-2 text-sm font-semibold">Exact time<input type="time" defaultValue={edit} onKeyDown={(e) => { if (e.key === "Enter") done(e.currentTarget.value); }} onBlur={(e) => { if (e.currentTarget.value && e.currentTarget.value !== edit) done(e.currentTarget.value); }} className="field ml-auto h-9 !w-28 text-sm" /></label>} />;
    if (col.kind === "person") return menu([{ v: "", label: "No editor yet" }, ...st.people.map((p) => ({ v: p.id, label: p.name, hint: p.title ?? undefined }))], editorOf(sel), (v) => { setEditor(sel, v); setEdit(null); });
    if (col.kind === "apps") { const now = (fresh(sel.id) ?? sel).platforms; return <CellMenu multi label={col.l} options={PLATFORMS.map((p) => ({ v: p, label: p }))} value={now} typed={typed} onPick={(p) => save(sel, col, (now.includes(p) ? now.filter((q) => q !== p) : [...now, p]).join(", "))} onClose={() => { setEdit(null); go(y, x); }} />; }
    if (col.kind === "long") return <textarea {...base} value={edit} rows={5} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => k(e, edit)} onBlur={() => done(edit)} className="absolute left-0 top-0 z-30 w-[min(420px,80vw)] rounded-md border-2 border-signal bg-paper-raised p-2 text-[13px] text-ink shadow-xl outline-none" />;
    return <input {...base} type={col.kind === "date" ? "date" : "text"} inputMode={col.kind === "num" ? "decimal" : undefined} value={edit} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => k(e, edit)} onBlur={() => done(edit)} className={cn(input, "bg-paper-raised", col.kind === "num" && "text-right")} />;
  };
  const cell = (r: Item, c: Col): ReactNode => {
    const v = val(r, c), s = say(r, c);
    if (c.kind === "apps") return r.platforms.length ? <span className="flex items-center gap-1.5">{r.platforms.map((p) => <PlatformBadge key={p} name={p} className="!h-5 !w-5" />)}</span> : null;
    if (c.kind === "status") return <StatusWord s={v as Status} />;
    if (c.kind === "link" && v) return <a href={webLink(v) ?? undefined} target="_blank" rel="noopener noreferrer" tabIndex={-1} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1.5 font-semibold text-signal underline-offset-2 hover:underline">{c.id === "drive" ? "Open file" : "Open post"}<ExternalLink className="h-3.5 w-3.5" aria-hidden /></a>;
    if (c.id === "drive" && st.video[r.id]) return <span className="text-ink-soft">Uploaded</span>;
    return s;
  };
  const groups = cols.reduce<{ g: string; n: number }[]>((a, c) => { const l = a[a.length - 1]; if (l?.g === c.group) l.n++; else a.push({ g: c.group, n: 1 }); return a; }, []);
  const late = (i: Item) => { const d = dayOn(i); return !!d && d < st.today && !["Posted", "Cancelled"].includes(sheetStatus(i)); };
  const dr = draft && ((c: Col): ReactNode => {
    const set = (v: Partial<NewRow>) => setDraft({ ...draft, ...v }), k = (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void addDraft(); } if (e.key === "Escape") { e.stopPropagation(); setDraft(null); } };
    switch (c.id) {
      case "date": return <input type="date" aria-label="Posting date of the new post" value={draft.date ?? ""} onChange={(e) => set({ date: e.target.value || null })} onKeyDown={k} className={input} />;
      case "ready": return <input type="date" aria-label="Ready by, for the new post" value={draft.ready ?? ""} onChange={(e) => set({ ready: e.target.value || null })} onKeyDown={k} className={input} />;
      case "status": return <button type="button" onClick={() => void addDraft()} className="btn-red focus-ring mx-1 my-1 min-h-8 w-[calc(100%-8px)] rounded-md bg-signal px-2 text-[13px] font-bold !text-white">Add</button>;
      case "title": return <input ref={draftName} aria-label="Name of the new post" placeholder="Name of the post" value={draft.title} onChange={(e) => set({ title: e.target.value })} onKeyDown={k} className={input} />;
      case "window": return <select aria-label="Posting window of the new post" value={draft.time} onChange={(e) => set({ time: e.target.value })} className={input}><Windows now={draft.time} /></select>;
      case "type": return <select aria-label="Type of the new post" value={draft.type} onChange={(e) => set({ type: e.target.value })} className={input}><Types /></select>;
      case "caption": return <input aria-label="Caption of the new post" placeholder="Caption" value={draft.caption} onChange={(e) => set({ caption: e.target.value })} onKeyDown={k} className={input} />;
      case "drive": return <input aria-label="Drive link of the new post" placeholder="https://" value={draft.drive} onChange={(e) => set({ drive: e.target.value })} onKeyDown={k} className={input} />;
      case "notes": return <input aria-label="Notes for the new post" placeholder="Notes" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} onKeyDown={k} className={input} />;
      default: return null;
    }
  });
  const count = (l: string[]) => [...l.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const pct = (r: number | null) => (r === null ? "" : `, ${r.toFixed(2)}% engagement`);
  const tabs = <div ref={strip} className="no-scrollbar relative flex min-w-0 flex-1 overflow-x-auto" role="tablist" aria-label="Months">
    {[...months, ...(undated || month === "none" ? ["none"] : [])].map((m) => <button key={m} type="button" role="tab" aria-selected={month === m} onClick={() => { setMonth(m); setDraft(null); setPaste(null); setEdit(null); setPicked([]); setFilters({}); setDayOpen(null); }} className={cn("focus-ring min-h-11 shrink-0 border-r border-t-2 border-r-rule px-3 text-sm font-bold", month === m ? "border-t-signal bg-paper-raised text-signal" : "border-t-transparent text-ink")}>{monthName(m)}{m === "none" && ` ${undated}`}</button>)}
    <label className="flex shrink-0 items-center px-2"><span className="sr-only">Another month</span><input type="month" value={month === "none" ? "" : month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="field h-9 !w-40 text-sm" /></label>
  </div>;
  const canAdd = st.content;
  const views = <div role="group" aria-label="See it as" className="flex shrink-0 gap-1 rounded-lg bg-paper-sunken p-1">{([["sheet", "Sheet", Table2], ["month", "Calendar", CalendarDays]] as const).map(([k, l, I]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setEdit(null); setView(k); if (k === "month" && month === "none") setMonth(st.today.slice(0, 7)); }} className={cn("focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-bold", view === k ? "bg-paper-raised text-signal shadow-sm" : "text-ink")}><I className="h-4 w-4" aria-hidden />{l}</button>)}</div>;
  const onDay = (d: string) => mine.filter((i) => dayOn(i) === d && lacks(i, show)).sort((a, b) => (value(a, colOf("window")) || "99").localeCompare(value(b, colOf("window")) || "99"));
  const shoots = new Map(mine.flatMap((i) => { const s = st.shoot[i.id]; return s?.date ? [[s.date, s.day_id] as const] : []; }));
  const loose = mine.filter((i) => !dayOn(i) && sheetStatus(i) !== "Cancelled" && !i.posted_at);
  const chip = (i: Item, wide?: boolean) => { const s = sheetStatus(i), t = value(i, colOf("window")), drag = s !== "Posted" && !can(i, colOf("date")); return <button key={i.id} type="button" draggable={drag} onDragStart={(e) => { e.dataTransfer.setData("text/plain", i.id); e.dataTransfer.effectAllowed = "move"; }} onClick={() => setForm(i)} title={`${i.title}, ${s}`} className={cn("focus-ring flex w-full min-w-0 items-start gap-1.5 rounded-md border border-rule bg-paper-raised px-1.5 py-1 text-left text-[13px] leading-snug hover:border-rule-strong", drag && "cursor-grab active:cursor-grabbing", wide && "!w-auto max-w-56", s === "Cancelled" && "text-ink-soft line-through")}><span aria-hidden className={cn("round mt-[5px] h-2 w-2 shrink-0 rounded-full", DOT[s])} /><span className="line-clamp-2 min-w-0 flex-1 break-words font-semibold">{i.title}{t && <span className="num font-normal text-ink-soft"> {t}</span>}</span></button>; };
  const drop = (id: string, d: string) => { const i = mine.find((p) => p.id === id); if (i && i.posted_at === null) save(i, colOf("date"), d); };
  const monthView = (small: boolean) => <>
    {!small && loose.length > 0 && <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-rule px-3 py-2.5"><span className="text-sm font-bold">No date yet</span>{loose.slice(0, 12).map((i) => chip(i, true))}{loose.length > 12 && <button type="button" onClick={() => { setView("sheet"); setMonth("none"); }} className="focus-ring rounded text-sm font-bold text-signal">{loose.length - 12} more</button>}</div>}
    <MonthGrid month={month === "none" ? st.today.slice(0, 7) : month} today={st.today} compact={small} chosen={dayOpen} onDay={small ? (d) => setDayOpen(d) : undefined} onDrop={small ? undefined : drop} onAdd={!small && canAdd ? (d) => { setAddOn(d); setForm("new"); } : undefined}
      cell={(d) => { const l = onDay(d); return small ? <span className="flex min-h-4 flex-wrap justify-center gap-0.5">{shoots.has(d) && <Camera className="h-3.5 w-3.5 text-ink-soft" aria-label="Shoot day" />}{l.slice(0, 4).map((i) => <span key={i.id} className={cn("round h-2 w-2 rounded-full", DOT[sheetStatus(i)])} />)}{l.length > 0 && <span className="sr-only">{l.length} posts</span>}</span>
        : <div className="grid gap-1">{shoots.has(d) && <Link to={`/app/shoots/${shoots.get(d)}`} className="focus-ring flex items-center gap-1.5 rounded-md bg-signal/10 px-1.5 py-1 text-[13px] font-bold text-signal"><Camera className="h-3.5 w-3.5" aria-hidden />Shoot day</Link>}{l.map((i) => chip(i))}</div>; }} />
    <ul className="flex shrink-0 flex-wrap gap-x-4 gap-y-1 px-3 py-2.5 text-[13px]">{STATUSES.map((s) => <li key={s}><StatusWord s={s} /></li>)}{!small && <li className="ml-auto text-ink-soft">Drag a post to move its date. Posted ones stay put.</li>}</ul></>;
  const facts = <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:flex md:flex-wrap md:gap-x-10">{[["Scheduled", String(sum.all)], ["Ready or posted", `${sum.done} (${sum.share}%)`], ...sum.apps.map((a) => [`${a.app} views`, `${a.views.toLocaleString("en-GB")}${pct(a.rate)}`])].map(([k, v]) => <div key={k}><dt className="text-[13px] text-ink-soft">{k}</dt><dd className="num text-base font-extrabold">{v}</dd></div>)}</dl>;
  const breakdown = <div className="grid gap-6 sm:grid-cols-2">{([["What we post", count(inMonth.filter((i) => sheetStatus(i) !== "Cancelled").map((i) => typeWord(i.content_type)))], ["Where it stands", count(inMonth.map(sheetStatus))]] as const).map(([t, l]) => <div key={t}><h3 className="mb-2 text-sm font-extrabold">{t}</h3><ul className="grid gap-2">{l.map(([k, n]) => <li key={k} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 text-sm"><span>{k}</span><span className="h-2 overflow-hidden rounded-sm bg-paper-sunken"><span className="block h-full bg-signal" style={{ width: `${(n / Math.max(1, inMonth.length)) * 100}%` }} /></span><span className="num text-right font-bold">{n}</span></li>)}</ul></div>)}</div>;

  return (
    <>
      <section aria-label={`${name} content calendar`} className={cn("max-md:hidden overflow-hidden", full ? "sheet-full fixed inset-0 z-[45] !flex flex-col bg-paper-raised" : "surface mb-6 !p-0")}>
        <div className="flex shrink-0 items-center border-b border-rule pr-2">
          <div className="flex min-w-0 flex-1 items-center gap-1 pl-3" role="tablist" aria-label="Calendar menu"><span className="truncate pr-3 text-sm font-extrabold tracking-tight">{name}, {monthName(month, true)}</span>
            {(["Home", "Rows", "Review", "View"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("focus-ring min-h-11 border-b-2 px-3 text-sm font-semibold", tab === t ? "border-signal text-signal" : "border-transparent text-ink")}>{t}</button>)}</div>
          {views}<span role="status" className="px-3 text-sm text-ink-soft">{busy ? "Saving" : "All saved"}</span>
          <button type="button" onClick={() => setFull(!full)} aria-pressed={full} className={cn("focus-ring inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-bold", full ? "hero-ink" : "bg-paper-sunken text-ink")}>{full ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}{full ? "Close full screen" : "Full screen"}</button>
        </div>
        <div className="flex min-h-[78px] shrink-0 items-stretch overflow-x-auto border-b border-rule bg-paper-sunken/40" role="tabpanel" aria-label={tab}>
          {tab === "Home" && <><Group name="Posts">{canAdd && <Btn icon={Plus} label="New post" run={startDraft} />}{sel ? <Link to={`/app/content/${sel.ref_no}`} className="focus-ring flex min-w-16 flex-col items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold text-ink hover:bg-paper-sunken"><SquareArrowOutUpRight className="h-4 w-4" aria-hidden />Open post</Link> : null}<Btn icon={Copy} label="Copy row" run={copyRow} off={!sel} />{canAdd && <Btn icon={Repeat} label="Repeat" run={() => sel && setAgain(sel)} off={!sel} />}<Btn icon={Ban} label="Cancel post" run={() => sel && setStop(sel)} off={!sel || !may("stop", sel, st.meFor(sel), st.crew[sel.id] ?? [])} /></Group><Group name="Mistakes"><Btn icon={Undo2} label="Undo" run={back} off={!canUndo} /></Group><Group name="Take it out"><Btn icon={Download} label="Download" run={csv} off={!rows.length} /></Group></>}
          {tab === "Rows" && <><Group name="Picked rows"><Btn icon={ListChecks} label={picked.length ? "Unpick" : "Pick all"} run={() => setPicked(picked.length ? [] : rows.map((r) => r.id))} off={!rows.length} on={picked.length > 0} /><Btn icon={ArrowDownToLine} label="Fill down" run={fillDown} off={picks.length < 2} /></Group><Group name="Order and filter"><Btn icon={ArrowDownAZ} label="By date" run={() => setSort(null)} on={!sort} /><Btn icon={FilterX} label="Clear filters" run={() => { setFilters({}); setShow("all"); setFind(""); }} off={!narrowed} /><Btn icon={Eye} label={hidden.length ? `Show ${hidden.length} hidden` : "None hidden"} run={() => setHidden([])} off={!hidden.length} /></Group></>}
          {tab === "Review" && <Group name="Show only what is missing">{SHOW.map(([k, l]) => <Btn key={k} icon={{ all: CalendarDays, caption: MessageSquareText, drive: FileText, link: Link2Off, numbers: Hash }[k]} label={k === "all" ? l : `${l} ${inMonth.filter((i) => lacks(i, k)).length}`} run={() => setShow(k)} on={show === k} />)}</Group>}
          {tab === "View" && <Group name="Show"><Btn icon={Link2} label="Links" run={() => setLinks(!links)} on={links} /><Btn icon={Hash} label="Numbers" run={() => setNums(!nums)} on={nums} /><Btn icon={WrapText} label="Full captions" run={() => setWrap(!wrap)} on={wrap} /><Btn icon={BarChart3} label="Breakdown" run={() => setMix(!mix)} on={mix} /></Group>}
        </div>
        <div className="shrink-0 border-b border-rule px-4 py-3">{facts}{mix && <div className="mt-4 max-w-3xl">{breakdown}</div>}</div>
        {view === "sheet" && <div className="flex shrink-0 items-start gap-2 border-b border-rule px-3 py-2">
          <span className="w-32 shrink-0 truncate rounded-md border border-rule bg-paper-raised px-2 py-2 text-center text-sm font-bold" aria-label="Selected cell">{sel ? col.app && col.kind !== "link" ? `${col.app} ${col.l.toLowerCase()}` : col.l : ""}</span>
          <p className="max-h-24 min-h-10 min-w-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-rule bg-paper-raised px-3 py-2 text-sm" aria-live="off">{sel ? say(sel, col) || <span className="text-ink-soft">Empty. Press Enter to type.</span> : ""}</p>
          <input type="search" aria-label="Find in this calendar" placeholder="Find" className="field min-h-10 !w-44 shrink-0 text-sm" value={find} onChange={(e) => setFind(e.target.value)} />
        </div>}
        {paste && <div role="alert" className="flex shrink-0 flex-wrap items-center gap-3 border-b border-rule bg-signal/5 px-4 py-3 text-sm"><p className="min-w-0 flex-1"><b>{[paste.cells.length && `${paste.cells.length} ${paste.cells.length === 1 ? "cell" : "cells"} to change`, paste.rows.length && `${paste.rows.length} new ${paste.rows.length === 1 ? "post" : "posts"} to add`].filter(Boolean).join(", ") || "Nothing here to change"}.</b>{paste.left.length > 0 && <span className="block text-ink-soft" title={paste.left.join("\n")}>{paste.left.length} left out. {paste.left[0]}</span>}</p>{(paste.cells.length > 0 || (paste.rows.length > 0 && canAdd)) && <button type="button" className="btn-red focus-ring min-h-10 rounded-lg bg-signal px-4 font-bold !text-white" onClick={() => void keepPaste()}>Save them</button>}<button type="button" className="tab-btn focus-ring" onClick={() => setPaste(null)}>Leave it</button></div>}
        {view === "sheet" && picks.length > 0 && <PickedBar n={picks.length} one="post picked" many="posts picked" onClear={() => setPicked([])}>
          <PickButton label="Status" options={STATUS_LIST.filter((o) => o.v !== "Cancelled")} onPick={(v) => fillAll(colOf("status"), v)} /><PickButton label="Window" options={windowList("")} onPick={(v) => fillAll(colOf("window"), v)} /><PickButton label="Editor" options={st.people.map((p) => ({ v: p.id, label: p.name, hint: p.title ?? undefined }))} onPick={(v) => fillAll(colOf("editor"), v)} />
          <PickButton label="Move the date" options={[[-7, "A week earlier"], [-1, "A day earlier"], [1, "A day later"], [7, "A week later"]].map(([n, l]) => ({ v: String(n), label: String(l) }))} onPick={(v) => shift(Number(v))} />
          {(col.kind === "num" || col.kind === "rate") && (() => { const t = tally(picks.map((i) => val(i, col))); return t && <span className="num text-sm">{col.app} {col.l.toLowerCase()}: {col.kind === "num" && <>sum <b>{t.sum.toLocaleString("en-GB")}</b>, </>}average <b>{t.avg.toLocaleString("en-GB", { maximumFractionDigits: 2 })}</b></span>; })()}
        </PickedBar>}
        {view === "month" ? <div className={cn("flex min-h-0 flex-col overflow-auto", full ? "flex-1" : "max-h-[min(78vh,860px)]")}>{monthView(false)}</div> : <div ref={grid} onKeyDown={keys} onPaste={onPaste} className={cn("overflow-auto", full ? "min-h-0 flex-1" : "max-h-[min(62vh,640px)] min-h-64")}>
          <table role="grid" aria-label={`Content for ${monthName(month, true)}`} aria-rowcount={rows.length + 2} className="border-separate border-spacing-0 text-[13px]" style={{ tableLayout: "fixed", width: 44 + cols.reduce((a, c) => a + c.w, 0), minWidth: "100%" }}>
            <colgroup><col style={{ width: 44 }} />{cols.map((c) => <col key={c.id} style={{ width: c.w }} />)}</colgroup>
            <thead>
              <tr><th className="sticky left-0 top-0 z-20 h-8 border-b border-r border-rule bg-paper-sunken" aria-label="Row" />{groups.map((g, i) => <th key={g.g} scope="colgroup" colSpan={g.n} className={cn("sticky top-0 z-10 h-8 border-b border-r border-rule bg-paper-sunken px-2 text-left font-extrabold", i === 0 && "z-10")}><span className="sticky left-[52px] inline-flex items-center gap-1.5">{apps.includes(g.g) && <PlatformBadge name={g.g} className="!h-5 !w-5" />}{g.g}</span></th>)}</tr>
              <tr><th className="sticky left-0 top-8 z-20 border-b border-r border-rule bg-paper-sunken p-0"><button type="button" aria-label={picked.length ? "Unpick every row" : "Pick every row"} onClick={() => setPicked(picked.length ? [] : rows.map((r) => r.id))} className="focus-ring grid min-h-9 w-full place-items-center"><span aria-hidden className={cn("h-4 w-4 rounded border-2", picked.length ? "border-signal bg-signal" : "border-rule-strong")} /></button></th>{cols.map((c) => <th key={c.id} scope="col" className={cn("sticky top-8 z-10 border-b border-r border-rule bg-paper-sunken px-2 py-2 font-bold", c.kind === "num" || c.kind === "rate" ? "text-right" : "text-left", c.id === "title" && "left-11 z-20", col?.id === c.id && sel && "text-signal")}><ColumnMenu label={c.l} id={c.id} sort={sort} onSort={setSort} right={c.kind === "num" || c.kind === "rate"} filter={filters[c.id] ?? []} onFilter={(l) => setFilters((f) => ({ ...f, [c.id]: l }))} values={choices(inMonth, c.id, byCol).map((o) => ({ v: o.v, label: o.v ? (c.kind === "date" ? shortDay(o.v) : c.kind === "window" ? windowWord(o.v) : c.kind === "type" ? typeWord(o.v) : o.v) : "Empty", hint: o.n > 1 ? `${o.n} posts` : undefined, dot: c.kind === "status" ? DOT[o.v as Status] : undefined }))} onHide={c.id === "title" ? undefined : () => setHidden((h) => [...h, c.id])} /></th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, n) => { const off = sheetStatus(r) === "Cancelled", row = sel?.id === r.id; return (
                <tr key={r.id} aria-selected={row || picked.includes(r.id)}>
                  <th scope="row" title={refCode(r.ref_no)} className="sticky left-0 z-[6] border-b border-r border-rule bg-paper-sunken p-0"><button type="button" tabIndex={-1} aria-pressed={picked.includes(r.id)} aria-label={`Pick row ${n + 1}`} onClick={(e) => pick1(r.id, { shift: e.shiftKey, ctrl: true })} className={cn("num block min-h-9 w-full text-center font-medium", picked.includes(r.id) ? "bg-signal font-bold text-white" : row ? "text-signal" : "text-ink-soft")}>{n + 1}</button></th>
                  {cols.map((c) => { const on = row && col.id === c.id, editing = on && edit !== null, box = editing && !LISTS.includes(c.kind); return (
                    <td key={c.id} role="gridcell" data-cell={`${r.id}|${c.id}`} tabIndex={on ? 0 : -1} aria-selected={on} aria-readonly={!!can(r, c)} title={wrap || editing ? undefined : say(r, c)} onClick={() => !editing && (on ? open() : go(n, cols.indexOf(c)))} onDoubleClick={() => !editing && open()}
                      className={cn("group/cell relative cursor-cell border-b border-r border-rule outline-none", !box && "px-2 py-2", wrap && c.kind === "long" ? "whitespace-pre-wrap break-words align-top" : !box && "truncate", (row || picked.includes(r.id)) && "bg-[color-mix(in_srgb,hsl(var(--signal))_5%,hsl(var(--paper-raised)))]", c.id === "title" && cn("sticky left-11 z-[5] font-semibold", !row && !picked.includes(r.id) && "bg-paper-raised"), (c.kind === "num" || c.kind === "rate") && "num text-right", c.kind === "rate" && "text-ink-soft", off && !["status"].includes(c.id) && "text-ink-soft line-through decoration-ink-faint", on && "shadow-[inset_0_0_0_2px_hsl(var(--signal))]", box && "z-30 !overflow-visible p-0", c.kind === "date" && late(r) && "font-semibold text-signal")}>{editing && !LISTS.includes(c.kind) ? editor() : <>{cell(r, c)}{editing && editor()}{LISTS.includes(c.kind) && !can(r, c) && <Caret show={on} />}</>}</td>); })}
                </tr>); })}
              {draft && dr && <tr data-draft>{[<th key="n" className="num sticky left-0 z-[6] border-b border-r border-rule bg-paper-sunken text-center font-medium text-ink-soft">{rows.length + 1}</th>, ...cols.map((c) => <td key={c.id} className={cn("border-b border-r border-rule bg-signal/5 p-0", c.id === "title" && "sticky left-11 z-[5] !bg-paper-raised")}>{dr(c)}</td>)]}</tr>}
              {canAdd && !draft && !narrowed && <tr><th className="num sticky left-0 z-[6] border-b border-r border-rule bg-paper-sunken py-2 text-center font-medium text-ink-soft">{rows.length + 1}</th><td colSpan={cols.length} className="border-b border-rule bg-signal/5" tabIndex={rows.length ? -1 : 0}><button type="button" onClick={startDraft} className="focus-ring sticky left-11 min-h-9 px-2 text-left font-bold text-signal">New post</button></td></tr>}
              {!rows.length && !draft && <tr><td colSpan={cols.length + 1} className="px-4 py-8 text-sm text-ink-soft"><span className="sticky left-4">{inMonth.length ? "Nothing matches. Change the filter or the search." : "Nothing planned for this month yet. Add a post, or copy rows from another sheet and paste them here."}</span></td></tr>}
            </tbody>
          </table>
        </div>}
        <div className="flex shrink-0 items-center border-t border-rule bg-paper-sunken/40">{tabs}</div>
      </section>

      <div className="md:hidden">
        <div className="surface mb-3 overflow-hidden !p-0">{tabs}</div>
        <div className="surface mb-3 p-4">{facts}</div>
        <div className="mb-3 flex">{views}</div>
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto p-0.5">{SHOW.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={cn("tab-btn focus-ring shrink-0", show === k && "hero-ink")}>{l}{k !== "all" && ` ${inMonth.filter((i) => lacks(i, k)).length}`}</button>)}</div>
        {canAdd && <button type="button" onClick={() => { setAddOn(view === "month" ? dayOpen : null); setForm("new"); }} className={cn(red, "mb-3 w-full")}><Plus className="h-5 w-5" aria-hidden />New post</button>}
        {view === "month" && <div className="surface mb-3 overflow-hidden !p-0">{monthView(true)}</div>}
        {view === "month" && <h2 className="mb-2 mt-4 text-lg font-extrabold tracking-tight">{dayOpen ? dayName(dayOpen) : "Press a day to see its posts"}</h2>}
        <ul className="grid gap-2">{(view === "month" ? (dayOpen ? onDay(dayOpen) : []) : rows).map((r) => { const views = all.filter((c) => c.num === "views").map((c) => [c.app as string, shown(r, c)]).filter(([, v]) => v); return <li key={r.id}><button type="button" onClick={() => setForm(r)} className="surface focus-ring block w-full p-4 text-left"><span className="flex items-baseline justify-between gap-3 text-sm text-ink-soft"><span>{shown(r, { id: "date", l: "", group: "", w: 0, kind: "date" }) || "No date"}</span><StatusWord s={sheetStatus(r)} /></span><span className="mt-1 block text-base font-bold leading-snug">{r.title}</span><span className="mt-1 line-clamp-2 block text-sm text-ink-soft">{r.client_caption || r.caption_suggestions || "No caption yet"}</span>{views.length > 0 && <span className="num mt-2 block text-sm font-semibold">{views.map(([a, v]) => `${a} ${v} views`).join(", ")}</span>}</button></li>; })}</ul>
        {(view === "month" ? !!dayOpen && !onDay(dayOpen).length : !rows.length) && <p className="px-1 py-6 text-[15px] text-ink-soft">{view === "month" ? "Nothing on this day." : inMonth.length ? "Nothing is missing here." : "Nothing planned for this month yet."}</p>}
      </div>
      {form && <RowForm day={addOn} key={form === "new" ? "new" : form.id} item={form === "new" ? null : form} cols={all} month={month} can={can} onClose={() => { setForm(null); setAddOn(null); }} onAdd={add} onSave={save} />}
      {again && <RepeatPost item={again} onClose={() => setAgain(null)} onAdd={add} />}
      {stop && <StopPost item={stop} onClose={() => setStop(null)} onDone={() => void st.refresh()} />}
    </>
  );
}

/** Quiz nights and Tax Free Tuesdays: the same post again, every week or two. */
function RepeatPost({ item, onClose, onAdd }: { item: Item; onClose: () => void; onAdd: (l: NewRow[]) => Promise<boolean> }) {
  const from = dayOn(item), [every, setEvery] = useState(7), [times, setTimes] = useState(4), [words, setWords] = useState(false), [busy, setBusy] = useState(false), days = from ? repeatDates(from, every, times) : [];
  return <Panel title="Repeat this post" sub={item.title} open onClose={onClose}>{from ? <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const ok = await onAdd(days.map((d) => ({ date: d, time: value(item, { id: "window", l: "", group: "", w: 0, kind: "window" }) || "19:00", title: item.title, type: item.content_type, caption: words ? item.client_caption || item.caption_suggestions || "" : "", drive: "", notes: item.notes ?? "", ready: null }))); setBusy(false); if (ok) onClose(); }}>
    <div className="grid grid-cols-2 gap-3"><Label text="How often"><select value={every} onChange={(e) => setEvery(Number(e.target.value))} className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink"><option value={7}>Every week</option><option value={14}>Every 2 weeks</option><option value={28}>Every 4 weeks</option></select></Label><Label text="How many more"><select value={times} onChange={(e) => setTimes(Number(e.target.value))} className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink">{[1, 2, 3, 4, 5, 6, 8, 12].map((n) => <option key={n}>{n}</option>)}</select></Label></div>
    <p className="rounded-lg bg-paper-sunken p-3.5 text-[15px]">{days.map(shortDay).join(", ")}</p>
    <label className="flex min-h-11 items-center gap-3 text-base font-semibold"><input type="checkbox" checked={words} onChange={(e) => setWords(e.target.checked)} className="h-5 w-5 accent-[hsl(var(--signal))]" />Copy the caption too</label>
    <button type="submit" disabled={busy} className={red}>Add {times} {times === 1 ? "post" : "posts"}</button></form> : <p className="text-base">Give it a posting date first.</p>}</Panel>;
}

function StopPost({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const [why, setWhy] = useState(item.cancelled_reason ?? "");
  return <Panel title="Cancel the post" sub={item.title} open onClose={onClose}><div className="grid gap-4"><Label text="Why?" hint="The client and the handler see these words."><textarea rows={3} value={why} onChange={(e) => setWhy(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink" /></Label><button type="button" disabled={!why.trim()} className={red} onClick={async () => { const { error } = await supabase.rpc("cancel_post", { _id: item.id, _reason: why.trim() }); if (error) return void toast.error(error.message); toast.success("Cancelled."); onClose(); onDone(); }}>Cancel the post</button></div></Panel>;
}

/** The same row as a form, for a phone. */
function RowForm({ day, item, cols, month, can, onClose, onAdd, onSave }: { day?: string | null; item: Item | null; cols: Col[]; month: string; can: (i: Item, c: Col) => string | null; onClose: () => void; onAdd: (l: NewRow[]) => Promise<boolean>; onSave: (i: Item, c: Col, t: string) => void }) {
  const list = item ? cols.filter((c) => c.id !== "editor" && !can(item, c)) : cols.filter((c) => ["date", "ready", "title", "window", "type", "caption", "drive", "notes"].includes(c.id));
  const start = blank(month), [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(list.map((c) => [c.id, item ? value(item, c) : ({ date: day ?? start.date ?? "", window: start.time, type: start.type } as Record<string, string>)[c.id] ?? ""])));
  const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", set = (id: string, t: string) => setV((o) => ({ ...o, [id]: t }));
  const box = (c: Col) => c.kind === "status" ? <select value={v[c.id]} onChange={(e) => set(c.id, e.target.value)} className={f}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select> : c.kind === "type" ? <select value={v[c.id]} onChange={(e) => set(c.id, e.target.value)} className={f}><Types now={v[c.id]} /></select> : c.kind === "window" ? <select value={v[c.id]} onChange={(e) => set(c.id, e.target.value)} className={f}>{!v[c.id] && <option value="">Choose</option>}<Windows now={v[c.id]} /></select> : c.kind === "long" ? <textarea rows={3} value={v[c.id]} onChange={(e) => set(c.id, e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /> : <input type={c.kind === "date" ? "date" : "text"} inputMode={c.kind === "num" ? "decimal" : c.kind === "link" ? "url" : undefined} value={v[c.id]} onChange={(e) => set(c.id, e.target.value)} className={f} />;
  const go = async () => {
    if (!item) { if (!v.title?.trim()) return void toast.error("Type the name first."); if (v.drive && !webLink(v.drive)) return void toast.error("The Drive link is not a web link."); if (await onAdd([{ date: v.date || null, ready: v.ready || null, time: v.window || "18:00", title: v.title.trim(), type: v.type, caption: v.caption.trim(), drive: webLink(v.drive) ?? "", notes: v.notes.trim() }])) onClose(); return; }
    list.filter((c) => c.id !== "status" && v[c.id] !== value(item, c)).forEach((c) => onSave(item, c, v[c.id]));
    const s = list.find((c) => c.id === "status"); if (s && v.status !== value(item, s)) onSave(item, s, v.status);
    onClose();
  };
  const main = list.filter((c) => c.kind !== "num"), nums = list.filter((c) => c.kind === "num"), by = [...new Set(nums.map((c) => c.app as string))];
  return <Panel title={item ? item.title : "New post"} sub={item ? `${refCode(item.ref_no)}, ${typeWord(item.content_type).toLowerCase()}` : undefined} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    {main.map((c) => <Label key={c.id} text={c.l}>{box(c)}</Label>)}
    {by.map((a) => <fieldset key={a}><legend className="mb-2 text-base font-extrabold">{a} numbers</legend><div className="grid grid-cols-2 gap-3">{nums.filter((c) => c.app === a).map((c) => <Label key={c.id} text={c.l}>{box(c)}</Label>)}</div></fieldset>)}
    {!list.length && <p className="text-[15px] text-ink-soft">You can look at this post but not change it.</p>}
    {list.length > 0 && <button type="submit" className={red}>{item ? "Save" : "Add the post"}</button>}
    {item && <Link to={`/app/content/${item.ref_no}`} className={ink}>Open the post</Link>}
  </form></Panel>;
}
