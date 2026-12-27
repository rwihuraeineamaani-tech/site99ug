import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, Ban, CalendarDays, Copy, Download, ExternalLink, FileText, Hash, Link2, Link2Off, Maximize2, MessageSquareText, Minimize2, Plus, SquareArrowOutUpRight, Undo2, WrapText } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { ink, Label, red } from "@/components/content/bits";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import { Btn, Group, useFullScreen } from "@/components/sheet/parts";
import { useStudio, type Item, type Studio } from "@/hooks/useStudio";
import { supabase } from "@/integrations/supabase/client";
import { POST_WINDOWS, refCode } from "@/lib/contentFlow";
import { columns, dayOn, newRow, pathTo, planPaste, readPaste, readStatus, same, sheetStatus, SHEET_TYPES, shown, STATUSES, toSave, totals, typeWord, value, windowTime, type Col, type NewRow, type PastePlan, type Status } from "@/lib/contentSheet";
import { may, webLink } from "@/lib/studio";
import { change } from "@/lib/studioMoves";
import { kampalaToday } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

const DOT: Record<Status, string> = { Planned: "bg-ink-faint", Editing: "bg-amber-500", "Under review": "bg-sky-500", Ready: "bg-lime-500", Posted: "bg-emerald-600", Cancelled: "bg-signal" };
const SHOW = [["all", "Everything"], ["caption", "No caption"], ["drive", "No Drive link"], ["link", "No post link"], ["numbers", "No numbers"]] as const;
type Show = (typeof SHOW)[number][0];
const blank = (month: string): NewRow => ({ date: month === "none" ? null : kampalaToday().startsWith(month) ? kampalaToday() : `${month}-01`, time: "19:00", title: "", type: SHEET_TYPES[0], caption: "", drive: "", notes: "", ready: null });
const input = "w-full min-w-0 bg-transparent px-2 py-2 text-[13px] text-ink outline-none focus-visible:shadow-[inset_0_0_0_2px_hsl(var(--signal))]";
const Windows = ({ now }: { now?: string }) => <>{now && !POST_WINDOWS.some((w) => windowTime(w.key) === now) && <option value={now}>{now}</option>}{POST_WINDOWS.map((w) => <option key={w.key} value={windowTime(w.key) as string}>{w.label.replace(" traffic", "")}, {w.range}</option>)}</>;
const Types = ({ now }: { now?: string }) => <>{[...new Set([...(now ? [now] : []), ...SHEET_TYPES])].map((t) => <option key={t} value={t}>{typeWord(t)}</option>)}</>;
const StatusWord = ({ s }: { s: Status }) => <span className="inline-flex items-center gap-2 font-semibold"><span className={cn("h-2 w-2 shrink-0 rounded-full round", DOT[s])} aria-hidden />{s}</span>;

/** One client's content calendar as a sheet: a tab for each month, a row for each post. Everything typed here is the real post. */
export default function CalendarSheet({ residentId, name }: { residentId: string; name: string }) {
  const st = useStudio(), qc = useQueryClient();
  const [month, setMonth] = useState(st.today.slice(0, 7));
  const [tab, setTab] = useState<"Home" | "Review" | "View">("Home");
  const [show, setShow] = useState<Show>("all"), [find, setFind] = useState("");
  const [full, setFull] = useState(false), [links, setLinks] = useState(true), [nums, setNums] = useState(true), [wrap, setWrap] = useState(false), [mix, setMix] = useState(false);
  const [at, setAt] = useState<{ id: string; col: string }>({ id: "", col: "title" });
  const [edit, setEdit] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewRow | null>(null);
  const [paste, setPaste] = useState<PastePlan | null>(null);
  const [stop, setStop] = useState<Item | null>(null);
  const [form, setForm] = useState<Item | "new" | null>(null);
  const [busy, setBusy] = useState(0);
  const undo = useRef<{ id: string; col: Col; text: string }[]>([]), [canUndo, setCanUndo] = useState(false);
  const grid = useRef<HTMLDivElement>(null), draftName = useRef<HTMLInputElement>(null), queue = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0);
  useFullScreen(full, setFull);

  const mine = useMemo(() => st.items.filter((i) => i.resident_id === residentId && i.stage !== "Rejected"), [st.items, residentId]);
  const apps = useMemo(() => [...new Set([...(st.apps[residentId]?.length ? st.apps[residentId] : ["Instagram", "TikTok"]), ...mine.flatMap((i) => i.posted_links.map((l) => l.split(": ")[0])).filter((a) => /^[A-Za-z ]+$/.test(a))])].sort((a, b) => ["Instagram", "TikTok"].indexOf(b) - ["Instagram", "TikTok"].indexOf(a)).sort((a, b) => Number(b === "Instagram") - Number(a === "Instagram")), [st.apps, residentId, mine]);
  const readyBy = !!mine[0] && "ready_by" in mine[0];
  const all = useMemo(() => columns(apps, readyBy), [apps, readyBy]);
  const cols = useMemo(() => all.filter((c) => (links || c.kind !== "link") && (nums || (c.kind !== "num" && c.kind !== "rate"))), [all, links, nums]);
  const inMonth = useMemo(() => mine.filter((i) => (dayOn(i)?.slice(0, 7) ?? "none") === month).sort((a, b) => (dayOn(a) ?? "").localeCompare(dayOn(b) ?? "") || a.ref_no - b.ref_no), [mine, month]);
  const lacks = useCallback((i: Item, k: Show) => {
    const s = sheetStatus(i); if (k === "all") return true; if (s === "Cancelled") return false;
    if (k === "caption") return !(i.client_caption ?? i.caption_suggestions)?.trim();
    if (k === "drive") return !i.edit_file_url && !st.video[i.id] && s !== "Planned";
    if (k === "link") return s === "Posted" && !i.posted_links.length;
    return s === "Posted" && !all.some((c) => c.num === "views" && value(i, c));
  }, [all, st.video]);
  const rows = useMemo(() => { const q = find.trim().toLowerCase(); return inMonth.filter((i) => lacks(i, show) && (!q || all.some((c) => shown(i, c).toLowerCase().includes(q)))); }, [inMonth, show, find, lacks, all]);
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
  const back = () => { const u = undo.current.pop(); setCanUndo(!!undo.current.length); const i = u && fresh(u.id); if (u && i) { save(i, u.col, u.text, false); setAt({ id: u.id, col: u.col.id }); } };
  const add = async (list: NewRow[]) => {
    const { error } = await supabase.from("content_items").insert(list.map((r) => newRow(r, residentId, st.userId)) as never);
    if (error) { toast.error(error.message); return false; }
    toast.success(list.length === 1 ? `${list[0].title} is on the calendar.` : `${list.length} posts added.`);
    if (list.length === 1 && (list[0].date?.slice(0, 7) ?? "none") !== month) setMonth(list[0].date?.slice(0, 7) ?? "none");
    await st.refresh(); return true;
  };
  const addDraft = async () => { if (!draft) return; if (!draft.title.trim()) return void toast.error("Type the name first."); if (draft.drive && !webLink(draft.drive)) return void toast.error("The Drive link is not a web link."); if (await add([{ ...draft, title: draft.title.trim(), drive: webLink(draft.drive) ?? "" }])) { setDraft(blank(month)); draftName.current?.focus(); } };
  const startDraft = () => { setShow("all"); setFind(""); setDraft((d) => d ?? blank(month)); requestAnimationFrame(() => { draftName.current?.scrollIntoView({ block: "nearest" }); draftName.current?.focus(); }); };

  const go = (r: number, c: number) => {
    const i = rows[Math.max(0, Math.min(rows.length - 1, r))], k = cols[Math.max(0, Math.min(cols.length - 1, c))]; if (!i) return;
    setEdit(null); setAt({ id: i.id, col: k.id });
    requestAnimationFrame(() => { const el = grid.current?.querySelector<HTMLElement>(`[data-cell="${i.id}|${k.id}"]`); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  };
  const open = (first?: string) => { if (!sel) return; const no = can(sel, col); if (no) return void toast(no); setEdit(first ?? value(sel, col)); };
  const done = (text: string, dy = 0, dx = 0) => { if (sel) save(sel, col, text); if (dy || dx) go(y + dy, x + dx); else setEdit(null); };
  const keys = (e: KeyboardEvent) => {
    if (edit !== null || (e.target as HTMLElement).closest("[data-draft]")) return;
    const step: Record<string, [number, number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageDown: [12, 0], PageUp: [-12, 0], Tab: [0, e.shiftKey ? -1 : 1] };
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === "Tab" && ((e.shiftKey && x === 0) || (!e.shiftKey && x === cols.length - 1))) return;
    if (step[e.key]) { e.preventDefault(); go(y + step[e.key][0], x + step[e.key][1]); }
    else if (e.key === "Home") { e.preventDefault(); go(mod ? 0 : y, 0); } else if (e.key === "End") { e.preventDefault(); go(mod ? rows.length - 1 : y, cols.length - 1); }
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); open(); }
    else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); back(); }
    else if (mod && e.key.toLowerCase() === "c" && sel && !window.getSelection()?.toString()) { e.preventDefault(); void navigator.clipboard.writeText(value(sel, col)).then(() => toast.success("Copied.")).catch(() => toast.error("It did not copy.")); }
    else if ((e.key === "Delete" || e.key === "Backspace") && sel && !["status", "title", "type"].includes(col.id)) { e.preventDefault(); save(sel, col, ""); }
    else if (e.key.length === 1 && !mod && !e.altKey) { e.preventDefault(); open(["text", "long", "link", "num"].includes(col.kind) ? e.key : undefined); }
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (edit !== null || (e.target as HTMLElement).closest("[data-draft]")) return;
    const block = readPaste(e.clipboardData.getData("text/plain")); if (!col) return;
    e.preventDefault();
    if (block.length === 1 && block[0].length === 1 && sel) return save(sel, col, block[0][0]);
    setPaste(planPaste(block, { row: sel ? y : 0, col: x }, rows, cols, month === "none" ? st.today.slice(0, 7) : month, can));
  };
  const keepPaste = async () => { const p = paste; setPaste(null); if (!p) return; p.cells.forEach((c) => c.col.id !== "status" && save(c.item, c.col, c.text)); p.cells.forEach((c) => c.col.id === "status" && save(c.item, c.col, c.text)); if (p.rows.length) await add(p.rows); };
  const csv = () => {
    const q = (t: string) => `"${t.replace(/"/g, '""').replace(/^([=+@-])/, "'$1")}"`;
    const text = "\ufeff" + [all.map((c) => q(c.app && c.kind !== "link" ? `${c.app} ${c.l}` : c.l)).join(","), ...rows.map((r) => all.map((c) => q(value(r, c))).join(","))].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `${name} content calendar ${month}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const copyRow = () => sel && void navigator.clipboard.writeText(all.map((c) => { const v = value(sel, c); return /[\t\n"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join("\t")).then(() => toast.success("Row copied. Paste it into any sheet.")).catch(() => toast.error("The row did not copy."));
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { const s = strip.current, on = s?.querySelector<HTMLElement>('[aria-selected="true"]'); if (s && on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2; }, [month, full]);

  if (st.loading) return <p className="py-10 text-sm text-ink-soft">Loading the calendar.</p>;
  if (st.error) return <p className="py-10 text-sm font-semibold text-signal">The calendar did not load. {st.error.message}</p>;

  const editor = (): ReactNode => {
    if (!sel || edit === null) return null;
    const base = { "data-cell-editor": true, autoFocus: true, "aria-label": `${col.l} for ${sel.title}` } as const, k = (e: KeyboardEvent, text: string) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); setEdit(null); go(y, x); } else if (e.key === "Enter" && !(e.shiftKey || e.altKey)) { e.preventDefault(); done(text, 1); } else if (e.key === "Tab") { e.preventDefault(); done(text, 0, e.shiftKey ? -1 : 1); } };
    const pick = (list: ReactNode) => <select {...base} value={edit} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") go(y, x); }} onBlur={() => setEdit(null)} onChange={(e) => done(e.target.value)} className={cn(input, "bg-paper-raised")}>{list}</select>;
    if (col.kind === "status") return pick(STATUSES.map((s) => <option key={s}>{s}</option>));
    if (col.kind === "type") return pick(<Types now={edit} />);
    if (col.kind === "window") return pick(<>{!edit && <option value="">Choose</option>}<Windows now={edit} /></>);
    if (col.kind === "long") return <textarea {...base} value={edit} rows={5} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => k(e, edit)} onBlur={() => done(edit)} className="absolute left-0 top-0 z-30 w-[min(420px,80vw)] rounded-md border-2 border-signal bg-paper-raised p-2 text-[13px] text-ink shadow-xl outline-none" />;
    return <input {...base} type={col.kind === "date" ? "date" : "text"} inputMode={col.kind === "num" ? "decimal" : undefined} value={edit} onChange={(e) => setEdit(e.target.value)} onKeyDown={(e) => k(e, edit)} onBlur={() => done(edit)} className={cn(input, "bg-paper-raised", col.kind === "num" && "text-right")} />;
  };
  const cell = (r: Item, c: Col): ReactNode => {
    const v = value(r, c), s = shown(r, c);
    if (c.kind === "status") return <StatusWord s={v as Status} />;
    if (c.kind === "link" && v) return <a href={webLink(v) ?? undefined} target="_blank" rel="noopener noreferrer" tabIndex={-1} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1.5 font-semibold text-signal underline-offset-2 hover:underline">{c.id === "drive" ? "Open file" : "Open post"}<ExternalLink className="h-3.5 w-3.5" aria-hidden /></a>;
    if (c.id === "drive" && st.video[r.id]) return <span className="text-ink-soft">Uploaded</span>;
    return s;
  };
  const groups = cols.reduce<{ g: string; n: number }[]>((a, c) => { const l = a[a.length - 1]; if (l?.g === c.group) l.n++; else a.push({ g: c.group, n: 1 }); return a; }, []);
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
  const canAdd = st.content;
  const tabs = <div ref={strip} className="no-scrollbar relative flex min-w-0 flex-1 overflow-x-auto" role="tablist" aria-label="Months">
    {[...months, ...(undated || month === "none" ? ["none"] : [])].map((m) => <button key={m} type="button" role="tab" aria-selected={month === m} onClick={() => { setMonth(m); setDraft(null); setPaste(null); setEdit(null); }} className={cn("focus-ring min-h-11 shrink-0 border-r border-t-2 border-r-rule px-3 text-sm font-bold", month === m ? "border-t-signal bg-paper-raised text-signal" : "border-t-transparent text-ink")}>{monthName(m)}{m === "none" && ` ${undated}`}</button>)}
    <label className="flex shrink-0 items-center px-2"><span className="sr-only">Another month</span><input type="month" value={month === "none" ? "" : month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="field h-9 !w-40 text-sm" /></label>
  </div>;
  const facts = <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:flex md:flex-wrap md:gap-x-10">{[["Scheduled", String(sum.all)], ["Ready or posted", `${sum.done} (${sum.share}%)`], ...sum.apps.map((a) => [`${a.app} views`, `${a.views.toLocaleString("en-GB")}${pct(a.rate)}`])].map(([k, v]) => <div key={k}><dt className="text-[13px] text-ink-soft">{k}</dt><dd className="num text-base font-extrabold">{v}</dd></div>)}</dl>;
  const breakdown = <div className="grid gap-6 sm:grid-cols-2">{([["What we post", count(inMonth.filter((i) => sheetStatus(i) !== "Cancelled").map((i) => typeWord(i.content_type)))], ["Where it stands", count(inMonth.map(sheetStatus))]] as const).map(([t, l]) => <div key={t}><h3 className="mb-2 text-sm font-extrabold">{t}</h3><ul className="grid gap-2">{l.map(([k, n]) => <li key={k} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 text-sm"><span>{k}</span><span className="h-2 overflow-hidden rounded-sm bg-paper-sunken"><span className="block h-full bg-signal" style={{ width: `${(n / Math.max(1, inMonth.length)) * 100}%` }} /></span><span className="num text-right font-bold">{n}</span></li>)}</ul></div>)}</div>;

  return (
    <>
      <section aria-label={`${name} content calendar`} className={cn("max-md:hidden overflow-hidden", full ? "sheet-full fixed inset-0 z-[45] !flex flex-col bg-paper-raised" : "surface mb-6 !p-0")}>
        <div className="flex shrink-0 items-center border-b border-rule pr-2">
          <div className="flex min-w-0 flex-1 items-center gap-1 pl-3" role="tablist" aria-label="Calendar menu"><span className="truncate pr-3 text-sm font-extrabold tracking-tight">{name}, {monthName(month, true)}</span>
            {(["Home", "Review", "View"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("focus-ring min-h-11 border-b-2 px-3 text-sm font-semibold", tab === t ? "border-signal text-signal" : "border-transparent text-ink")}>{t}</button>)}</div>
          <span role="status" className="px-3 text-sm text-ink-soft">{busy ? "Saving" : "All saved"}</span>
          <button type="button" onClick={() => setFull(!full)} aria-pressed={full} className={cn("focus-ring inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-bold", full ? "hero-ink" : "bg-paper-sunken text-ink")}>{full ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}{full ? "Close full screen" : "Full screen"}</button>
        </div>
        <div className="flex min-h-[78px] shrink-0 items-stretch overflow-x-auto border-b border-rule bg-paper-sunken/40" role="tabpanel" aria-label={tab}>
          {tab === "Home" && <><Group name="Posts">{canAdd && <Btn icon={Plus} label="New post" run={startDraft} />}{sel ? <Link to={`/app/content/${sel.ref_no}`} className="focus-ring flex min-w-16 flex-col items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold text-ink hover:bg-paper-sunken"><SquareArrowOutUpRight className="h-4 w-4" aria-hidden />Open post</Link> : null}<Btn icon={Copy} label="Copy row" run={copyRow} off={!sel} /><Btn icon={Ban} label="Cancel post" run={() => sel && setStop(sel)} off={!sel || !may("stop", sel, st.meFor(sel), st.crew[sel.id] ?? [])} /></Group><Group name="Mistakes"><Btn icon={Undo2} label="Undo" run={back} off={!canUndo} /></Group><Group name="Take it out"><Btn icon={Download} label="Download" run={csv} off={!rows.length} /></Group></>}
          {tab === "Review" && <Group name="Show only what is missing">{SHOW.map(([k, l]) => <Btn key={k} icon={{ all: CalendarDays, caption: MessageSquareText, drive: FileText, link: Link2Off, numbers: Hash }[k]} label={k === "all" ? l : `${l} ${inMonth.filter((i) => lacks(i, k)).length}`} run={() => setShow(k)} on={show === k} />)}</Group>}
          {tab === "View" && <Group name="Show"><Btn icon={Link2} label="Links" run={() => setLinks(!links)} on={links} /><Btn icon={Hash} label="Numbers" run={() => setNums(!nums)} on={nums} /><Btn icon={WrapText} label="Full captions" run={() => setWrap(!wrap)} on={wrap} /><Btn icon={BarChart3} label="Breakdown" run={() => setMix(!mix)} on={mix} /></Group>}
        </div>
        <div className="shrink-0 border-b border-rule px-4 py-3">{facts}{mix && <div className="mt-4 max-w-3xl">{breakdown}</div>}</div>
        <div className="flex shrink-0 items-start gap-2 border-b border-rule px-3 py-2">
          <span className="w-32 shrink-0 truncate rounded-md border border-rule bg-paper-raised px-2 py-2 text-center text-sm font-bold" aria-label="Selected cell">{sel ? col.app && col.kind !== "link" ? `${col.app} ${col.l.toLowerCase()}` : col.l : ""}</span>
          <p className="max-h-24 min-h-10 min-w-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-rule bg-paper-raised px-3 py-2 text-sm" aria-live="off">{sel ? shown(sel, col) || <span className="text-ink-soft">Empty. Press Enter to type.</span> : ""}</p>
          <input type="search" aria-label="Find in this calendar" placeholder="Find" className="field min-h-10 !w-44 shrink-0 text-sm" value={find} onChange={(e) => setFind(e.target.value)} />
        </div>
        {paste && <div role="alert" className="flex shrink-0 flex-wrap items-center gap-3 border-b border-rule bg-signal/5 px-4 py-3 text-sm"><p className="min-w-0 flex-1"><b>{[paste.cells.length && `${paste.cells.length} ${paste.cells.length === 1 ? "cell" : "cells"} to change`, paste.rows.length && `${paste.rows.length} new ${paste.rows.length === 1 ? "post" : "posts"} to add`].filter(Boolean).join(", ") || "Nothing here to change"}.</b>{paste.left.length > 0 && <span className="block text-ink-soft" title={paste.left.join("\n")}>{paste.left.length} left out. {paste.left[0]}</span>}</p>{(paste.cells.length > 0 || (paste.rows.length > 0 && canAdd)) && <button type="button" className="btn-red focus-ring min-h-10 rounded-lg bg-signal px-4 font-bold !text-white" onClick={() => void keepPaste()}>Save them</button>}<button type="button" className="tab-btn focus-ring" onClick={() => setPaste(null)}>Leave it</button></div>}
        <div ref={grid} onKeyDown={keys} onPaste={onPaste} className={cn("overflow-auto", full ? "min-h-0 flex-1" : "max-h-[min(62vh,640px)] min-h-64")}>
          <table role="grid" aria-label={`Content for ${monthName(month, true)}`} aria-rowcount={rows.length + 2} className="border-separate border-spacing-0 text-[13px]" style={{ tableLayout: "fixed", width: 44 + cols.reduce((a, c) => a + c.w, 0), minWidth: "100%" }}>
            <colgroup><col style={{ width: 44 }} />{cols.map((c) => <col key={c.id} style={{ width: c.w }} />)}</colgroup>
            <thead>
              <tr><th className="sticky left-0 top-0 z-20 h-8 border-b border-r border-rule bg-paper-sunken" aria-label="Row" />{groups.map((g, i) => <th key={g.g} scope="colgroup" colSpan={g.n} className={cn("sticky top-0 z-10 h-8 border-b border-r border-rule bg-paper-sunken px-2 text-left font-extrabold", i === 0 && "z-10")}><span className="sticky left-[52px] inline-flex items-center gap-1.5">{apps.includes(g.g) && <PlatformBadge name={g.g} className="!h-5 !w-5" />}{g.g}</span></th>)}</tr>
              <tr><th className="sticky left-0 top-8 z-20 border-b border-r border-rule bg-paper-sunken" aria-hidden />{cols.map((c) => <th key={c.id} scope="col" className={cn("sticky top-8 z-10 border-b border-r border-rule bg-paper-sunken px-2 py-2 font-bold", c.kind === "num" || c.kind === "rate" ? "text-right" : "text-left", c.id === "title" && "left-11 z-20", col?.id === c.id && sel && "text-signal")}>{c.l}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, n) => { const off = sheetStatus(r) === "Cancelled", row = sel?.id === r.id; return (
                <tr key={r.id} aria-selected={row}>
                  <th scope="row" title={refCode(r.ref_no)} className={cn("num sticky left-0 z-[6] border-b border-r border-rule bg-paper-sunken py-2 text-center font-medium", row ? "text-signal" : "text-ink-soft")}>{n + 1}</th>
                  {cols.map((c) => { const on = row && col.id === c.id, editing = on && edit !== null; return (
                    <td key={c.id} role="gridcell" data-cell={`${r.id}|${c.id}`} tabIndex={on ? 0 : -1} aria-selected={on} aria-readonly={!!can(r, c)} title={wrap || editing ? undefined : shown(r, c)} onClick={() => !editing && (on ? open() : go(n, cols.indexOf(c)))}
                      className={cn("relative cursor-cell border-b border-r border-rule outline-none", !editing && "px-2 py-2", wrap && c.kind === "long" ? "whitespace-pre-wrap break-words align-top" : !editing && "truncate", row && "bg-[color-mix(in_srgb,hsl(var(--signal))_5%,hsl(var(--paper-raised)))]", c.id === "title" && cn("sticky left-11 z-[5] font-semibold", !row && "bg-paper-raised"), (c.kind === "num" || c.kind === "rate") && "num text-right", c.kind === "rate" && "text-ink-soft", off && !["status"].includes(c.id) && "text-ink-soft line-through decoration-ink-faint", on && "shadow-[inset_0_0_0_2px_hsl(var(--signal))]", editing && "z-30 !overflow-visible p-0")}>{editing ? editor() : cell(r, c)}</td>); })}
                </tr>); })}
              {draft && dr && <tr data-draft>{[<th key="n" className="num sticky left-0 z-[6] border-b border-r border-rule bg-paper-sunken text-center font-medium text-ink-soft">{rows.length + 1}</th>, ...cols.map((c) => <td key={c.id} className={cn("border-b border-r border-rule bg-signal/5 p-0", c.id === "title" && "sticky left-11 z-[5] !bg-paper-raised")}>{dr(c)}</td>)]}</tr>}
              {canAdd && !draft && show === "all" && !find && <tr><th className="num sticky left-0 z-[6] border-b border-r border-rule bg-paper-sunken py-2 text-center font-medium text-ink-soft">{rows.length + 1}</th><td colSpan={cols.length} className="border-b border-rule bg-signal/5" tabIndex={rows.length ? -1 : 0}><button type="button" onClick={startDraft} className="focus-ring sticky left-11 min-h-9 px-2 text-left font-bold text-signal">New post</button></td></tr>}
              {!rows.length && !draft && <tr><td colSpan={cols.length + 1} className="px-4 py-8 text-sm text-ink-soft"><span className="sticky left-4">{inMonth.length ? "Nothing matches. Change the filter or the search." : "Nothing planned for this month yet. Add a post, or copy rows from another sheet and paste them here."}</span></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex shrink-0 items-center border-t border-rule bg-paper-sunken/40">{tabs}</div>
      </section>

      <div className="md:hidden">
        <div className="surface mb-3 overflow-hidden !p-0">{tabs}</div>
        <div className="surface mb-3 p-4">{facts}</div>
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto p-0.5">{SHOW.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={cn("tab-btn focus-ring shrink-0", show === k && "hero-ink")}>{l}{k !== "all" && ` ${inMonth.filter((i) => lacks(i, k)).length}`}</button>)}</div>
        {canAdd && <button type="button" onClick={() => setForm("new")} className={cn(red, "mb-3 w-full")}><Plus className="h-5 w-5" aria-hidden />New post</button>}
        <ul className="grid gap-2">{rows.map((r) => { const views = all.filter((c) => c.num === "views").map((c) => [c.app as string, shown(r, c)]).filter(([, v]) => v); return <li key={r.id}><button type="button" onClick={() => setForm(r)} className="surface focus-ring block w-full p-4 text-left"><span className="flex items-baseline justify-between gap-3 text-sm text-ink-soft"><span>{shown(r, { id: "date", l: "", group: "", w: 0, kind: "date" }) || "No date"}</span><StatusWord s={sheetStatus(r)} /></span><span className="mt-1 block text-base font-bold leading-snug">{r.title}</span><span className="mt-1 line-clamp-2 block text-sm text-ink-soft">{(r.client_caption ?? r.caption_suggestions) || "No caption yet"}</span>{views.length > 0 && <span className="num mt-2 block text-sm font-semibold">{views.map(([a, v]) => `${a} ${v} views`).join(", ")}</span>}</button></li>; })}</ul>
        {!rows.length && <p className="px-1 py-6 text-[15px] text-ink-soft">{inMonth.length ? "Nothing is missing here." : "Nothing planned for this month yet."}</p>}
      </div>
      {form && <RowForm key={form === "new" ? "new" : form.id} item={form === "new" ? null : form} cols={all} month={month} can={can} onClose={() => setForm(null)} onAdd={add} onSave={save} />}
      {stop && <StopPost item={stop} onClose={() => setStop(null)} onDone={() => void st.refresh()} />}
    </>
  );
}

function StopPost({ item, onClose, onDone }: { item: Item; onClose: () => void; onDone: () => void }) {
  const [why, setWhy] = useState(item.cancelled_reason ?? "");
  return <Panel title="Cancel the post" sub={item.title} open onClose={onClose}><div className="grid gap-4"><Label text="Why?" hint="The client and the handler see these words."><textarea rows={3} value={why} onChange={(e) => setWhy(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink" /></Label><button type="button" disabled={!why.trim()} className={red} onClick={async () => { const { error } = await supabase.rpc("cancel_post", { _id: item.id, _reason: why.trim() }); if (error) return void toast.error(error.message); toast.success("Cancelled."); onClose(); onDone(); }}>Cancel the post</button></div></Panel>;
}

/** The same row as a form, for a phone. */
function RowForm({ item, cols, month, can, onClose, onAdd, onSave }: { item: Item | null; cols: Col[]; month: string; can: (i: Item, c: Col) => string | null; onClose: () => void; onAdd: (l: NewRow[]) => Promise<boolean>; onSave: (i: Item, c: Col, t: string) => void }) {
  const list = item ? cols.filter((c) => !can(item, c)) : cols.filter((c) => ["date", "ready", "title", "window", "type", "caption", "drive", "notes"].includes(c.id));
  const start = blank(month), [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(list.map((c) => [c.id, item ? value(item, c) : ({ date: start.date ?? "", window: start.time, type: start.type } as Record<string, string>)[c.id] ?? ""])));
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
