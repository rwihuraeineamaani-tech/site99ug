import { isMaker, wayOf } from "@/lib/making";

/**
 * The one set of rules for content: which step a piece is in, whose move it is, and what each person may do.
 * Every screen asks here, and the rules match the ones the database enforces, so a button never fails when pressed.
 */
export type Step = "plan" | "shoot" | "edit" | "review" | "post" | "live";
export type Tone = "neutral" | "blue" | "amber" | "teal" | "lime" | "stop" | "violet";

export const STEPS: { key: Step; label: string; stages: string[]; note: string }[] = [
  { key: "plan", label: "Plan", stages: ["Idea", "Approved"], note: "Choose the team" },
  { key: "shoot", label: "Shoot", stages: ["Crewed", "Scheduled", "Shooting"], note: "Film or photograph" },
  { key: "edit", label: "Make", stages: ["Editing"], note: "Edit or design" },
  { key: "review", label: "Review", stages: ["Review"], note: "Look, comment, decide" },
  { key: "post", label: "Post", stages: ["Handover"], note: "Put it out" },
  { key: "live", label: "Live", stages: ["Posted", "Archived"], note: "Add the numbers" },
];
export const stepOf = (stage: string): Step | null => STEPS.find((s) => s.stages.includes(stage))?.key ?? null;
export const stepIndex = (stage: string) => STEPS.findIndex((s) => s.stages.includes(stage));

export type Piece = {
  id: string; ref_no: number; title: string; content_type: string; stage: string;
  resident_id: string | null; project_id: string | null;
  planned_at: string | null; scheduled_post_at?: string | null; shoot_at: string | null;
  posted_at: string | null; cancelled_at?: string | null;
  metrics_due_at: string | null; metrics_filled_at?: string | null;
  client_review_state?: string | null; edit_file_url: string | null; sent_direct: boolean;
};
export type Crew = { role: string; user_id: string | null; due_at?: string | null };
export type Around = {
  crew: Crew[];
  /** The client's handler, who is also their contact person. */
  handler: string | null;
  clientApproves: boolean;
  hasVideo: boolean;
  /** Comments not yet ticked off. */
  openNotes: number;
  today: string;
};

const KLA = "Africa/Kampala";
const kDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: KLA }).format(new Date(iso));
/**
 * The day it should go out. Confirming a shoot day writes the shoot date into planned_at, so a planned day
 * that equals the shoot day is not a posting day. Without this every piece looks late the day after its shoot.
 */
export function postDay(p: Pick<Piece, "planned_at" | "scheduled_post_at" | "shoot_at">): string | null {
  if (p.scheduled_post_at) return kDay(p.scheduled_post_at);
  const d = p.planned_at?.slice(0, 10) ?? null;
  return d && d !== p.shoot_at?.slice(0, 10) ? d : null;
}
/** For screens that only read planned_at: puts the real posting day there. */
export const withPostDay = <T extends object>(rows: T[] | null | undefined): T[] => (rows ?? []).map((r) => ({ ...r, planned_at: postDay(r as unknown as Piece) }));
export const postTime = (p: Pick<Piece, "scheduled_post_at">) => (p.scheduled_post_at ? new Date(p.scheduled_post_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: KLA }) : null);
const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const niceDay = (d: string, today?: string) => { const n = today ? between(today, d.slice(0, 10)) : null; return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); };
export function lateDays(p: Piece, today: string): number {
  const d = postDay(p), i = stepIndex(p.stage);
  return d && i >= 0 && i < 5 && !p.cancelled_at && d < today ? between(d, today) : 0;
}
export const stopped = (p: Piece) => p.stage === "Rejected" || (!!p.cancelled_at && !p.posted_at);

/** The steps one post goes through. A design has no shoot, unless somebody put it on a shoot day. */
export const stepsFor = (p: Pick<Piece, "content_type" | "stage" | "shoot_at">) => { const w = wayOf(p.content_type); return STEPS.filter((s) => s.key !== "shoot" || w.shoot || !!p.shoot_at || ["Scheduled", "Shooting"].includes(p.stage)).map((s) => (s.key === "edit" ? { ...s, label: w.step, note: w.note } : s)); };
export const isEditorRole = (role: string, type?: string | null) => isMaker(role, type);
export const editorsOf = (crew: Crew[], type?: string | null) => [...new Set(crew.filter((c) => c.user_id && isEditorRole(c.role, type)).map((c) => c.user_id as string))];

/** Filming jobs are over when editing starts, editing and design when the cut is sent. */
export const jobOpen = (p: Pick<Piece, "stage" | "cancelled_at">, role: string) => !p.cancelled_at && p.stage !== "Rejected" && stepIndex(p.stage) <= (/edit|design/i.test(role) ? 2 : 1);
/** The deadline of the step it is in now, if one was set. */
export function stepDue(p: Piece, crew: Crew[]): string | null {
  const i = stepIndex(p.stage);
  if (i > 2 || p.cancelled_at) return null;
  return crew.filter((c) => c.due_at && jobOpen(p, c.role) && (i === 2) === /edit|design/i.test(c.role)).map((c) => c.due_at as string).sort()[0] ?? null;
}

export function statusOf(p: Piece, a: Around): { text: string; tone: Tone } {
  if (p.cancelled_at && !p.posted_at) return { text: "Cancelled", tone: "stop" };
  switch (p.stage) {
    case "Idea": return { text: "New idea", tone: "neutral" };
    case "Approved": return { text: a.crew.some((c) => c.user_id) ? (wayOf(p.content_type).shoot ? "Team not full" : "Ready to design") : "Needs a team", tone: "amber" };
    case "Crewed": return { text: wayOf(p.content_type).shoot ? "Needs a shoot day" : "Ready to design", tone: "amber" };
    case "Scheduled": return !p.shoot_at ? { text: "Shoot planned", tone: "blue" } : p.shoot_at.slice(0, 10) < a.today ? { text: "Shoot day passed", tone: "stop" } : { text: `Shoot ${niceDay(p.shoot_at, a.today)}`, tone: "blue" };
    case "Shooting": return { text: wayOf(p.content_type).still ? "Being shot" : "Being filmed", tone: "blue" };
    case "Editing": return p.client_review_state === "changes" || a.openNotes ? { text: a.openNotes ? `${a.openNotes} to fix` : "Changes asked for", tone: "stop" } : { text: wayOf(p.content_type).doing, tone: "blue" };
    case "Review": return a.clientApproves && p.client_review_state !== "approved" ? { text: "With the client", tone: "violet" } : { text: "To approve", tone: "amber" };
    case "Handover": return { text: "Ready to post", tone: "teal" };
    case "Posted": return p.metrics_due_at && p.metrics_due_at.slice(0, 10) <= a.today ? { text: "Numbers due", tone: "amber" } : { text: "Live", tone: "lime" };
    case "Archived": return { text: "Live, numbers in", tone: "lime" };
    case "Rejected": return { text: "Not going ahead", tone: "stop" };
    default: return { text: p.stage, tone: "neutral" };
  }
}

/** What happens next and who does it. `who` are people, `role` says it in words when nobody is named. */
export type Move = { what: string; who: string[]; role: "founder" | "handler" | "team" | "editor" | "client" | "nobody" };
export function nextMove(p: Piece, a: Around): Move {
  const handler = a.handler ? [a.handler] : [], team = [...new Set(a.crew.map((c) => c.user_id).filter(Boolean) as string[])], editors = editorsOf(a.crew, p.content_type), w = wayOf(p.content_type);
  if (stopped(p)) return { what: "Nothing to do", who: [], role: "nobody" };
  switch (p.stage) {
    case "Idea": return { what: "Say yes or no to the idea", who: [], role: "founder" };
    case "Approved": return { what: !w.shoot && team.length ? "Start the design" : "Choose the team", who: handler, role: handler.length ? "handler" : "founder" };
    case "Crewed": return { what: w.shoot ? "Set the shoot day" : "Start the design", who: handler, role: handler.length ? "handler" : "founder" };
    case "Scheduled": return { what: p.shoot_at && p.shoot_at.slice(0, 10) <= a.today ? "Mark the shoot as done" : w.still ? "Take the photos on the shoot day" : "Film it on the shoot day", who: team, role: "team" };
    case "Shooting": return { what: "Mark the shoot as done", who: team, role: "team" };
    case "Editing": return editors.length ? { what: a.openNotes || p.client_review_state === "changes" ? "Make the changes and send it back" : `Send the ${w.noun} for review`, who: editors, role: "editor" } : { what: w.maker === "designer" ? "Choose a designer" : "Choose an editor", who: handler, role: handler.length ? "handler" : "founder" };
    case "Review": return a.clientApproves && p.client_review_state !== "approved" ? { what: w.still ? "Client looks and answers" : "Client watches and answers", who: [], role: "client" } : { what: `${w.look} the ${w.noun} and decide`, who: [], role: "founder" };
    case "Handover": return { what: "Post it and paste the links", who: handler, role: handler.length ? "handler" : "founder" };
    case "Posted": return p.metrics_due_at && p.metrics_due_at.slice(0, 10) > a.today ? { what: `Add the numbers on ${niceDay(p.metrics_due_at)}`, who: [], role: "nobody" } : { what: "Add the numbers", who: handler, role: handler.length ? "handler" : "founder" };
    default: return { what: "All done", who: [], role: "nobody" };
  }
}

/** The person looking. `founder` is admin, founder, managing director or creative director; `content` may edit content. */
export type Me = { id: string | null; founder: boolean; content: boolean; admin: boolean; handler: boolean; ops?: boolean };
export type Act = "decideIdea" | "team" | "teamReady" | "startMaking" | "startShoot" | "shootDone" | "handIn" | "upload" | "note" | "decideCut" | "forClient" | "post" | "numbers" | "archive" | "details" | "names" | "stop" | "restore" | "reject" | "putBack" | "remove";
export function may(act: Act, p: Piece, me: Me, crew: Crew[]): boolean {
  if (!me.id) return false;
  const onTeam = crew.some((c) => c.user_id === me.id), editor = editorsOf(crew, p.content_type).includes(me.id), off = stopped(p), s = p.stage;
  /* The database lets these people change a post at all; each move then has its own rule. */
  const touch = me.content || onTeam || me.handler;
  if (act === "restore") return !!p.cancelled_at && !p.posted_at && (me.content || me.handler);
  if (act === "putBack") return s === "Rejected" && me.founder && touch;
  if (act === "remove") return me.content;
  if (off) return false;
  switch (act) {
    case "decideIdea": return s === "Idea" && touch && (me.founder || me.content || me.handler);
    case "team": return me.founder || me.handler || ((me.content || !!me.ops) && stepIndex(s) < 5);
    case "teamReady": return s === "Approved" && touch && (me.founder || me.handler);
    case "startMaking": return (s === "Approved" || s === "Crewed") && touch && (me.founder || me.handler);
    case "startShoot": return s === "Scheduled" && touch && (me.founder || me.handler || onTeam);
    case "shootDone": return (s === "Scheduled" || s === "Shooting") && touch && (me.founder || me.handler || onTeam);
    case "upload": return touch && ["Shooting", "Editing", "Review", "Handover"].includes(s);
    case "handIn": return s === "Editing" && touch && (me.founder || editor || onTeam);
    case "note": return touch && ["Editing", "Review", "Handover"].includes(s);
    case "decideCut": return s === "Review" && touch && me.founder;
    case "forClient": return s === "Review" && me.admin;
    case "post": return s === "Handover" && touch && (me.founder || me.handler);
    case "archive": return s === "Posted" && touch && (me.founder || me.handler);
    case "numbers": return (s === "Posted" || s === "Archived") && touch && (me.founder || me.handler);
    case "details": return touch && s !== "Archived";
    case "names": return s === "Idea" && touch;
    case "stop": return !p.posted_at && (me.content || me.handler);
    case "reject": return s !== "Archived" && s !== "Posted" && me.founder && touch;
    default: return false;
  }
}
/** Is this piece waiting on the person looking? */
export function isMine(p: Piece, a: Around, me: Me): boolean {
  const m = nextMove(p, a);
  if (m.role === "nobody" || m.role === "client" || !me.id) return false;
  /* A shoot that has not come yet is a plan, not something to do now. */
  if (p.stage === "Scheduled" && p.shoot_at && p.shoot_at.slice(0, 10) > a.today) return false;
  return m.who.includes(me.id) || (m.role === "founder" && me.founder) || (m.role === "team" && !m.who.length && (me.founder || me.handler));
}

/* ---------- comments on a cut that is not in the system ---------- */
/**
 * A cut sent by link or directly has no video to hang comments on, so they are kept with the post, one on each line:
 * [ ] 0:12 Trim the intro (Rwihura). Older free text is read as one open comment.
 */
export type Note = { at: number | null; body: string; by: string; done: boolean };
const LINE = /^\[( |x)\] (?:(\d+(?::\d\d){1,2}) )?(.*?)(?: \(([^()]{1,60})\))?$/;
export const seconds = (t: string): number | null => { const m = t.trim().match(/^(\d{1,3})(?::([0-5]?\d))?(?::([0-5]\d))?$/); if (!m) return null; return m[3] !== undefined ? +m[1] * 3600 + +m[2] * 60 + +m[3] : m[2] !== undefined ? +m[1] * 60 + +m[2] : +m[1]; };
const stamp = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(Math.floor(s % 60)).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`; };
export function readNotes(text: string | null | undefined): Note[] {
  const out: Note[] = []; let loose: string[] = [];
  const flush = () => { const b = loose.join("\n").trim(); if (b) out.push({ at: null, body: b, by: "", done: false }); loose = []; };
  (text ?? "").split("\n").forEach((l) => { const m = l.match(LINE); if (m && m[3].trim()) { flush(); out.push({ at: m[2] ? seconds(m[2]) : null, body: m[3].trim(), by: m[4] ?? "", done: m[1] === "x" }); } else loose.push(l); });
  flush();
  return out;
}
export const writeNotes = (list: Note[]) => list.map((n) => `[${n.done ? "x" : " "}] ${n.at !== null ? `${stamp(n.at)} ` : ""}${n.body.replace(/\s*\n\s*/g, " ").trim()}${n.by ? ` (${n.by.replace(/[()\n]/g, " ").trim().slice(0, 60)})` : ""}`).join("\n");

/** A Google Drive file that can be watched inside the page. */
export function drivePreview(url: string | null | undefined): string | null {
  const m = (url ?? "").match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
}
/** A shared Google Drive folder, shown as a grid. Carousels and photo sets are often kept in one. */
export function driveFolder(url: string | null | undefined): string | null {
  const m = (url ?? "").match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]{10,})/);
  return m ? `https://drive.google.com/embeddedfolderview?id=${m[1]}#grid` : null;
}
export function webLink(value: string | null | undefined): string | null {
  const t = value?.trim();
  if (!t) return null;
  try { const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : `https://${t}`); return ["http:", "https:"].includes(u.protocol) && u.hostname.includes(".") ? u.toString() : null; } catch { return null; }
}
const HOST: Record<string, RegExp> = { Instagram: /instagram\.com$/, TikTok: /tiktok\.com$/, YouTube: /(youtube\.com|youtu\.be)$/, Facebook: /(facebook\.com|fb\.watch|fb\.com)$/, X: /(^|\.)(x|twitter)\.com$/, LinkedIn: /(linkedin\.com|lnkd\.in)$/, WhatsApp: /(whatsapp\.com|wa\.me)$/ };
/** True when a link clearly belongs to another app, so a TikTok link is not saved as the Instagram one. */
export function wrongApp(platform: string, url: string): boolean { const l = webLink(url), r = HOST[platform]; return !!l && !!r && !r.test(new URL(l).hostname); }
