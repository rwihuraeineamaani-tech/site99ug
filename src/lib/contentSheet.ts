import type { Item } from "@/hooks/useStudio";
import { PLATFORMS, POST_WINDOWS, contentKind } from "@/lib/contentFlow";
import { TYPE_NAMES, typeShort } from "@/lib/making";
import { buildMetrics, readNumber, toByPlatform } from "@/lib/contentMetrics";
import { postDay, postTime, webLink } from "@/lib/studio";

/** The words on the sheet, and the steps of the pipeline behind each. */
export const STATUSES = ["Planned", "Editing", "Under review", "Ready", "Posted", "Cancelled"] as const;
export type Status = (typeof STATUSES)[number];
export const sheetStatus = (i: Pick<Item, "stage" | "cancelled_at" | "posted_at">): Status =>
  (i.cancelled_at && !i.posted_at) || i.stage === "Rejected" ? "Cancelled" : ["Posted", "Archived"].includes(i.stage) ? "Posted" : i.stage === "Handover" ? "Ready" : i.stage === "Review" ? "Under review" : ["Shooting", "Editing"].includes(i.stage) ? "Editing" : "Planned";
export const DOT: Record<Status, string> = { Planned: "bg-ink-faint", Editing: "bg-amber-500", "Under review": "bg-sky-500", Ready: "bg-lime-500", Posted: "bg-emerald-600", Cancelled: "bg-signal" };
export const STATUS_LIST = STATUSES.map((s) => ({ v: s, label: s, dot: DOT[s], hint: { Planned: "Not started", Editing: "Being edited or designed", "Under review": "Waiting for a yes", Ready: "Approved, can go out", Posted: "It is live", Cancelled: "Not going out" }[s] }));
export const STAGE_FOR: Record<Exclude<Status, "Cancelled">, string> = { Planned: "Approved", Editing: "Editing", "Under review": "Review", Ready: "Handover", Posted: "Posted" };

export const SHEET_TYPES = TYPE_NAMES;
export const typeWord = (t: string) => (TYPE_NAMES.includes(t) ? typeShort(t) : t);
export const windowWord = (t: string | null) => { if (!t) return ""; const h = Number(t.slice(0, 2)), w = POST_WINDOWS.find((x) => x.from === h && t.endsWith(":00")); return w ? `${w.label.replace(" traffic", "")}, ${t}` : t; };
export const windowTime = (key: string) => { const w = POST_WINDOWS.find((x) => x.key === key); return w ? `${String(w.from).padStart(2, "0")}:00` : null; };

export type Num = "views" | "likes" | "comments" | "shares" | "reposts" | "avg_watch_time";
export const NUMS: { k: Num; l: string }[] = [{ k: "views", l: "Views" }, { k: "likes", l: "Likes" }, { k: "comments", l: "Comments" }, { k: "shares", l: "Shares" }, { k: "reposts", l: "Reposts" }, { k: "avg_watch_time", l: "Watch time (s)" }];
export type Col = { id: string; l: string; group: string; w: number; kind: "date" | "status" | "text" | "window" | "type" | "long" | "link" | "num" | "rate" | "apps" | "person"; app?: string; num?: Num };
/** The columns of the calendar: the same as the shared Google Sheet, with one block of numbers for each app. */
export function columns(apps: string[], readyBy: boolean): Col[] {
  return [
    { id: "date", l: "Posting date", group: "Timeline", w: 118, kind: "date" }, ...(readyBy ? [{ id: "ready", l: "Ready by", group: "Timeline", w: 112, kind: "date" } as Col] : []),
    { id: "status", l: "Status", group: "Content", w: 118, kind: "status" }, { id: "title", l: "Content name", group: "Content", w: 210, kind: "text" }, { id: "window", l: "Posting window", group: "Content", w: 146, kind: "window" }, { id: "type", l: "Type", group: "Content", w: 112, kind: "type" }, { id: "caption", l: "Caption", group: "Content", w: 260, kind: "long" },
    { id: "drive", l: "Drive link", group: "Links", w: 112, kind: "link" }, ...apps.map((a): Col => ({ id: `link:${a}`, l: `${a} link`, group: "Links", w: 122, kind: "link", app: a })),
    ...apps.flatMap((a): Col[] => [...NUMS.map((n): Col => ({ id: `${a}:${n.k}`, l: n.l, group: a, w: n.k === "avg_watch_time" ? 104 : 82, kind: "num", app: a, num: n.k })), { id: `${a}:rate`, l: "Engagement", group: a, w: 98, kind: "rate", app: a }]),
    { id: "notes", l: "Notes", group: "Notes", w: 220, kind: "long" },
    /* Last, so a row copied from the Google Sheet still lines up. */
    { id: "apps", l: "Posting on", group: "Team", w: 168, kind: "apps" }, { id: "editor", l: "Made by", group: "Team", w: 150, kind: "person" },
  ];
}
export const linkOf = (i: Pick<Item, "posted_links">, app: string) => { const l = i.posted_links.find((x) => x.startsWith(`${app}: `)); return l ? l.slice(app.length + 2) : ""; };
/** Likes, comments, shares and reposts for every 100 views. */
export function rate(n: Record<string, string> | undefined): number | null {
  const v = readNumber(n?.views ?? n?.impressions);
  return v ? Math.round((["likes", "comments", "shares", "reposts"].reduce((a, k) => a + (readNumber(n?.[k]) ?? 0), 0) / v) * 10000) / 100 : null;
}
const kDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(new Date(iso));
export const dayOn = (i: Item) => (i.posted_at ? kDay(i.posted_at) : postDay(i));
type Loose = Item & { ready_by?: string | null };
/** What a cell holds, as plain text. Dates are yyyy-mm-dd. */
export function value(i: Item, c: Col): string {
  switch (c.id) {
    case "date": return dayOn(i) ?? "";
    case "ready": return (i as Loose).ready_by?.slice(0, 10) ?? "";
    case "status": return sheetStatus(i);
    case "title": return i.title;
    case "window": return postTime(i) ?? postTime({ scheduled_post_at: i.posted_from }) ?? "";
    case "type": return i.content_type;
    case "caption": return i.client_caption || i.caption_suggestions || "";
    case "drive": return i.edit_file_url ?? "";
    case "notes": return i.notes ?? "";
    case "apps": return i.platforms.join(", ");
    case "editor": return "";
  }
  if (c.kind === "link") return linkOf(i, c.app as string);
  const n = toByPlatform(i.metrics, i.platforms)[c.app as string];
  if (c.kind === "rate") { const r = rate(n); return r === null ? "" : `${r.toFixed(2)}%`; }
  return (c.num === "views" ? n?.views || n?.impressions : n?.[c.num as string]) ?? "";
}
export const shortDay = (d: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "") : "");
/** What a cell shows. */
export function shown(i: Item, c: Col): string {
  const v = value(i, c);
  if (c.kind === "date") return shortDay(v);
  if (c.kind === "window") return windowWord(v || null);
  if (c.kind === "type") return typeWord(v);
  if (c.kind === "num" && v) { const n = readNumber(v); return n === null ? v : n.toLocaleString("en-GB"); }
  return v;
}

/* ---------- reading what someone types or pastes ---------- */
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** Reads "2026-11-02", "Mon, Nov 2", "2 Nov" or "2/11/2026" (day first). The year comes from the open month when it is missing. */
export function readDay(text: string, month: string): string | null {
  const t = text.trim().toLowerCase(); let y = 0, m = -1, d = 0;
  let x = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (x) { y = +x[1]; m = +x[2] - 1; d = +x[3]; }
  else if ((x = t.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?$/))) { d = +x[1]; m = +x[2] - 1; y = x[3] ? (x[3].length === 2 ? 2000 : 0) + +x[3] : 0; }
  else {
    const w = t.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+/, ""), a = w.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/), b = w.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?(?:,?\s+(\d{4}))?$/);
    if (a) { m = MON.indexOf(a[1]); d = +a[2]; y = a[3] ? +a[3] : 0; } else if (b) { m = MON.indexOf(b[2]); d = +b[1]; y = b[3] ? +b[3] : 0; } else return null;
  }
  if (m < 0 || m > 11 || d < 1) return null;
  if (!y) { const [cy, cm] = month.split("-").map(Number), gap = m + 1 - cm; y = cy + (gap > 6 ? -1 : gap < -6 ? 1 : 0); }
  const at = new Date(Date.UTC(y, m, d));
  return at.getUTCMonth() === m ? at.toISOString().slice(0, 10) : null;
}
export function readStatus(t: string): Status | null {
  const s = t.trim().toLowerCase();
  if (/cancel|reject/.test(s)) return "Cancelled"; if (/post|live/.test(s)) return "Posted"; if (/ready|sched/.test(s)) return "Ready"; if (/review|approv/.test(s)) return "Under review"; if (/edit|record|shoot|shot/.test(s)) return "Editing"; if (/plan|idea/.test(s)) return "Planned";
  return null;
}
export function readTime(t: string): string | null {
  const s = t.trim().toLowerCase(), exact = s.match(/^(\d{1,2}):(\d{2})$/);
  if (exact) return +exact[1] < 24 && +exact[2] < 60 ? `${exact[1].padStart(2, "0")}:${exact[2]}` : null;
  if (/sweet/.test(s)) return "18:00";
  const w = POST_WINDOWS.find((x) => s.replace(/[\s_]/g, "").startsWith(x.key.replace("_", "")) || s.startsWith(x.label.toLowerCase().replace(" traffic", "")));
  if (w) return windowTime(w.key);
  const h = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  return h ? `${String((+h[1] % 12) + (h[3] === "pm" ? 12 : 0)).padStart(2, "0")}:${h[2] ?? "00"}` : null;
}
export function readType(t: string): string | null {
  const s = t.trim().toLowerCase();
  return SHEET_TYPES.find((x) => x.toLowerCase() === s || typeShort(x).toLowerCase() === s) ?? (/motion|animat/.test(s) ? "Motion graphic video" : /story|stories/.test(s) ? "Story graphic" : /banner|flyer|flier/.test(s) ? "Banner or flyer graphic" : null) ?? (/carousel|slide/.test(s) ? "Carousel" : /long/.test(s) ? "Long-form video" : /video|reel|short/.test(s) ? "Vertical short-form video" : /photo/.test(s) ? "Photo set" : /poster|still|graphic/.test(s) ? "Poster" : null);
}
/** Cells copied from Google Sheets or Excel. Quoted cells may hold line breaks. */
export function readPaste(text: string): string[][] {
  const out: string[][] = [[]]; let cell = "", q = false;
  const t = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === "\t") { out[out.length - 1].push(cell); cell = ""; }
    else if (c === "\n") { out[out.length - 1].push(cell); cell = ""; out.push([]); }
    else cell += c;
  }
  out[out.length - 1].push(cell);
  return out;
}

/** Turns one typed cell into what is saved. `status` and a posted day are moves, handled apart. Throws in plain words. */
export function toSave(i: Item, c: Col, text: string, month: string): Record<string, unknown> {
  const t = text.trim();
  if (c.id === "date" || c.id === "window") {
    const d = c.id === "date" ? (t ? readDay(t, month) : null) : dayOn(i), h = c.id === "window" ? (t ? readTime(t) : "18:00") : postTime(i) ?? "18:00";
    if (c.id === "date" && t && !d) throw new Error("That is not a date. Try 2 Nov."); if (!h) throw new Error("That is not a posting window. Try Evening or 19:00."); if (c.id === "window" && !d) throw new Error("Give it a posting date first.");
    return { planned_at: d, scheduled_post_at: d ? `${d}T${h}:00+03:00` : null };
  }
  if (c.id === "ready") { const d = t ? readDay(t, month) : null; if (t && !d) throw new Error("That is not a date. Try 30 Oct."); return { ready_by: d }; }
  if (c.id === "caption") return i.client_caption ? { client_caption: t || null } : { caption_suggestions: t || null };
  if (c.id === "notes") return { notes: t || null };
  if (c.id === "editor") throw new Error("Choose the person from the list.");
  if (c.id === "apps") {
    const want = t.split(/[,/+]/).map((x) => x.trim()).filter(Boolean), l = want.map((x) => PLATFORMS.find((p) => p.toLowerCase() === x.toLowerCase()));
    if (l.some((x) => !x)) throw new Error("Use app names, like Instagram, TikTok.");
    return { platforms: [...new Set(l)] };
  }
  if (c.kind === "link") {
    const u = t ? webLink(t) : null;
    if (t && !u) throw new Error("That is not a web link.");
    if (c.id === "drive") return { edit_file_url: u };
    const app = c.app as string, slots = { ...((i.posted_slots ?? {}) as Record<string, { url: string; windows: string[] }>) };
    if (u) slots[app] = { url: u, windows: slots[app]?.windows ?? [] }; else delete slots[app];
    return { posted_links: [...i.posted_links.filter((l) => !l.startsWith(`${app}: `)), ...(u ? [`${app}: ${u}`] : [])], posted_slots: slots, ...(u && !i.platforms.includes(app) ? { platforms: [...i.platforms, app] } : {}) };
  }
  if (c.kind === "num") {
    if (t && readNumber(t) === null) throw new Error("Type a number.");
    const app = c.app as string, all = toByPlatform(i.metrics, i.platforms), clean = t ? String(readNumber(t)) : "";
    all[app] = { ...(all[app] ?? {}), [c.num as string]: clean };
    if (c.num === "views" && contentKind(i.content_type) === "photo") all[app].impressions = clean;
    return { metrics: buildMetrics(all, String((i.metrics as { note?: string } | null)?.note ?? "")), ...(Object.values(all).some((n) => readNumber(n?.views)) && !i.metrics_filled_at ? { metrics_filled_at: new Date().toISOString() } : {}), ...(i.platforms.includes(app) ? {} : { platforms: [...i.platforms, app] }) };
  }
  throw new Error("This cell cannot be changed.");
}
/** The totals above the sheet. Cancelled posts are left out. */
export function totals(items: Item[], apps: string[]) {
  const l = items.filter((i) => sheetStatus(i) !== "Cancelled"), done = l.filter((i) => ["Ready", "Posted"].includes(sheetStatus(i))).length;
  return { all: l.length, done, share: l.length ? Math.round((done / l.length) * 100) : 0, cancelled: items.length - l.length, apps: apps.map((a) => { const n = l.map((i) => toByPlatform(i.metrics, i.platforms)[a]), r = n.map(rate).filter((x): x is number => x !== null); return { app: a, views: n.reduce((s, x) => s + (readNumber(x?.views || x?.impressions) ?? 0), 0), rate: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null }; }) };
}

/* ---------- moving a post by its status ---------- */
const CHAIN = ["Idea", "Approved", "Crewed", "Scheduled", "Editing", "Review", "Handover", "Posted"];
/** The steps between where a post is and the chosen status. The database checks each one. */
export function pathTo(stage: string, to: Exclude<Status, "Cancelled">): string[] {
  const from = CHAIN.indexOf(stage === "Shooting" ? "Scheduled" : stage === "Archived" ? "Posted" : stage), end = CHAIN.indexOf(STAGE_FOR[to]);
  if (from === 5 && to === "Editing") return ["Editing"];
  if (from < 0) throw new Error("This post was rejected. Put it back on its own page first.");
  if (from > end) throw new Error(from === 7 ? "It is already posted." : "It is already further along than that. Open the post to send it back.");
  return CHAIN.slice(from + 1, end + 1);
}
export type NewRow = { date: string | null; time: string; title: string; type: string; caption: string; drive: string; notes: string; ready: string | null };
export type PastePlan = { cells: { item: Item; col: Col; text: string }[]; rows: NewRow[]; left: string[] };
/** Works out what a block of pasted cells would change, before anything is saved. */
export function planPaste(block: string[][], at: { row: number; col: number }, rows: Item[], cols: Col[], month: string, can: (i: Item, c: Col) => string | null): PastePlan {
  const plan: PastePlan = { cells: [], rows: [], left: [] }, ready = cols.some((c) => c.id === "ready");
  block.forEach((line, y) => {
    const cells = [...line];
    /* A row copied from the Google Sheet has a "ready by" column that this sheet may not have. */
    if (!ready && at.col === 0 && cells.length > 3 && !readStatus(cells[1]) && readStatus(cells[2])) cells.splice(1, 1);
    if (!cells.some((c) => c.trim())) return;
    const pairs = cells.map((text, x) => ({ col: cols[at.col + x], text: text.trim() })).filter((p) => p.col && p.col.kind !== "rate"), item = rows[at.row + y];
    if (item) {
      pairs.forEach(({ col, text }) => {
        if (same(item, col, text, month)) return;
        const no = can(item, col); if (no) return void plan.left.push(`${item.title}, ${col.l}: ${no}`);
        try { if (col.id !== "status") toSave(item, col, text, month); else if (!readStatus(text)) throw new Error("That is not a status."); plan.cells.push({ item, col, text }); } catch (e) { plan.left.push(`${item.title}, ${col.l}: ${(e as Error).message}`); }
      });
      return;
    }
    const get = (id: string) => pairs.find((p) => p.col.id === id)?.text ?? "", title = get("title");
    if (!title) return void plan.left.push(`Row ${y + 1}: a new post needs a name.`);
    const date = get("date") ? readDay(get("date"), month) : null;
    if (get("date") && !date) return void plan.left.push(`${title}: the date is not one I can read.`);
    plan.rows.push({ date, time: readTime(get("window")) ?? "18:00", title, type: readType(get("type")) ?? SHEET_TYPES[0], caption: get("caption"), drive: webLink(get("drive")) ?? "", notes: get("notes"), ready: get("ready") ? readDay(get("ready"), month) : null });
  });
  return plan;
}
/** True when the typed text means what the cell already says. */
export function same(i: Item, c: Col, text: string, month: string): boolean {
  const now = value(i, c), t = text.trim();
  if (t === now || t === shown(i, c)) return true;
  if (c.kind === "date") return !!t && readDay(t, month) === now;
  if (c.kind === "status") return readStatus(t) === now;
  if (c.kind === "window") return !!t && readTime(t) === now;
  if (c.kind === "type") return readType(t) === now;
  if (c.kind === "num") return !!now && !!t && readNumber(t) === readNumber(now);
  return false;
}
export const newRow = (r: NewRow, resident: string, by: string | null) => ({ title: r.title, resident_id: resident, content_type: r.type, stage: "Idea", planned_at: r.date, scheduled_post_at: r.date ? `${r.date}T${r.time}:00+03:00` : null, caption_suggestions: r.caption || null, edit_file_url: r.drive || null, notes: r.notes || null, added_by: by, ...(r.ready ? { ready_by: r.ready } : {}) });
/** Whether a post can move to a status from where it is. `fix` is a founder who may send posts back; `shot` means it is on a shoot day, which can be unmarked. */
export function reachable(i: Pick<Item, "stage" | "cancelled_at" | "posted_at" | "editor_done_at">, to: Status, fix: boolean, shot: boolean): boolean {
  const now = sheetStatus(i);
  if (to === "Cancelled") return !i.posted_at && now !== "Cancelled";
  if (now === "Cancelled") return i.stage !== "Rejected" && (to === "Planned" ? STATUSES.indexOf(sheetStatus({ ...i, cancelled_at: null })) === 0 : forward(i.stage, to));
  return forward(i.stage, to) || (i.stage === "Review" && to === "Editing") || (shot && i.stage === "Editing" && !i.editor_done_at && to === "Planned") || (fix && STATUSES.indexOf(to) < STATUSES.indexOf(now));
}
const forward = (stage: string, to: Exclude<Status, "Cancelled">) => { try { return pathTo(stage, to).length > 0; } catch { return false; } };
