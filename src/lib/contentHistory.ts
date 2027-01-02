import { supabase } from "@/integrations/supabase/client";
import { parsePostLink } from "@/lib/postLinks";
import { sizeName } from "@/lib/files";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
export type Line = { id: number; at: string; actor: string | null; kind: "staff" | "client" | "system" | "unknown"; what: string; note: string | null; detail: Record<string, unknown>; old: boolean };
export type Group = "file" | "words" | "yes" | "post" | "team" | "plan";
export const GROUPS: [Group | "all", string][] = [["all", "Everything"], ["file", "Files"], ["words", "Comments"], ["yes", "Approvals"], ["post", "Posting"], ["team", "Team"], ["plan", "Planning"]];
export type Said = { text: string; group: Group; /** Somebody's own words, shown as a quote. */ quote?: string | null; url?: string | null };

const day = (d: unknown) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const clock = (s: unknown) => { const n = Math.floor(Number(s)); return Number.isFinite(n) ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}` : ""; };
const job = (r: unknown) => String(r ?? "the team").replace(/^Other: ?/, "");
/** How a move between two steps reads. */
function moved(from: string, to: string): [string, Group] {
  const a = ["Idea", "Approved", "Crewed", "Scheduled", "Shooting", "Editing", "Review", "Handover", "Posted", "Archived"], back = a.indexOf(to) < a.indexOf(from);
  if (to === "Handover") return from === "Review" ? ["approved it", "yes"] : ["put it back to ready to post", "post"];
  if (to === "Editing") return from === "Review" ? ["sent it back for changes", "yes"] : back ? ["put it back to the editor", "plan"] : ["sent it to the editor", "plan"];
  if (to === "Review") return back ? ["put it back for approval", "yes"] : ["sent it for approval", "yes"];
  if (to === "Posted") return back ? ["opened the numbers again", "post"] : ["marked it as posted", "post"];
  if (to === "Archived") return ["finished it", "post"];
  if (to === "Rejected") return ["put the idea aside", "yes"];
  if (to === "Approved") return from === "Idea" ? ["said yes to the idea", "yes"] : ["put it back to planning", "plan"];
  if (to === "Crewed") return back ? ["took it off the confirmed shoot", "plan"] : ["said the team is ready", "plan"];
  if (to === "Scheduled") return ["confirmed the shoot", "plan"];
  if (to === "Shooting") return ["started the shoot", "plan"];
  return ["put it back to an idea", "plan"];
}
/** One line of history in plain words, without the name of who did it. */
export function say(l: Line, name: (id: string) => string): Said {
  const d = l.detail ?? {}, who = (k: string) => (d[k] ? name(String(d[k])) : "nobody yet"), at = Number(d.second) > 0 ? ` at ${clock(d.second)}` : "", ver = Number(d.version) > 1 ? ` on version ${d.version}` : "";
  switch (l.what) {
    case "added": return { text: d.spontaneous ? "added it on the shoot" : "added it", group: "plan" };
    case "renamed": return { text: [d.title ? `renamed it from "${d.was}"` : "", d.type ? `made it a ${String(d.type).toLowerCase()}` : ""].filter(Boolean).join(" and ") || "changed the name", group: "plan" };
    case "brief": return { text: "changed the brief", group: "plan", quote: l.note };
    case "drive_link": return { text: "added the Drive link", group: "file", url: String(d.url ?? "") || null };
    case "drive_removed": return { text: "took the Drive link off", group: "file" };
    case "uploaded": return { text: `uploaded ${Number(d.files) > 1 ? `${d.files} files, ` : ""}version ${d.version ?? 1}${d.size ? `, ${sizeName(Number(d.size))}` : ""}`, group: "file" };
    case "file_deleted": return { text: `deleted the file of version ${d.version ?? 1}`, group: "file" };
    case "file_saved": return { text: "saved the file to their device", group: "file" };
    case "comment": return { text: `commented${at}${ver}`, group: "words", quote: l.note };
    case "comment_done": return { text: "ticked a comment as done", group: "words", quote: l.note };
    case "comment_open": return { text: "opened a comment again", group: "words", quote: l.note };
    case "comment_removed": return { text: "removed a comment", group: "words", quote: l.note };
    case "client_approved": return { text: "approved it", group: "yes", quote: l.note };
    case "client_changes": return { text: "asked for changes", group: "yes", quote: l.note };
    case "for_client": return { text: "approved it for the client", group: "yes", quote: l.note };
    case "client_collab": return { text: l.note === "accepted" ? "agreed to the collab" : "said no to the collab", group: "yes" };
    case "caption": return l.note ? { text: d.first ? "wrote the caption" : d.final ? "wrote the final caption" : "changed the caption", group: "post", quote: l.note } : { text: "cleared the caption", group: "post" };
    case "caption_copied": return { text: "copied the caption", group: "post" };
    case "tags": return { text: l.note ? "set the tags" : "cleared the tags", group: "post", quote: l.note };
    case "apps": return { text: l.note ? `chose ${l.note}` : "cleared the apps", group: "post" };
    case "post_day": return { text: d.day ? `set the posting day to ${day(d.day)}${d.time ? ` at ${d.time}` : ""}` : "cleared the posting day", group: "post" };
    case "link_added": case "link_removed": { const p = parsePostLink(l.note ?? ""), web = /^https?:\/\//.test(p.url); return { text: `${l.what === "link_added" ? "pasted" : "took off"} the ${p.platform || "post"} link`, group: "post", url: web ? p.url : null, quote: web ? null : l.note }; }
    case "posted_day": return { text: `changed the day it went out from ${day(d.was)} to ${day(d.day)}`, group: "post" };
    case "numbers": return { text: `saved the numbers${d.views ? `, ${d.views} views` : ""}`, group: "post", quote: l.note };
    case "link_copied": return { text: "copied the link to this page", group: "plan" };
    case "crew_on": return { text: `put ${who("user")} on ${job(d.role)}`, group: "team" };
    case "crew_off": return { text: `took ${who("user")} off ${job(d.role)}`, group: "team" };
    case "crew_changed": return { text: d.user !== d.was_user ? `changed ${job(d.role)} from ${who("was_user")} to ${who("user")}` : `changed ${who("user")} from ${job(d.was_role)} to ${job(d.role)}`, group: "team" };
    case "crew_due": return { text: d.due ? `set the deadline for ${who("user")} to ${day(new Date(Date.parse(String(d.due)) + 3 * 36e5).toISOString())}` : `removed the deadline for ${who("user")}`, group: "team" };
    case "team_changed": return { text: "changed the team", group: "team" };
    case "shoot_on": return { text: `put it on ${d.day ? `the shoot on ${day(d.day)}` : "a shoot day"}`, group: "plan" };
    case "shoot_off": return { text: `took it off ${d.day ? `the shoot on ${day(d.day)}` : "the shoot day"}`, group: "plan" };
    case "shoot_outcome": return { text: d.outcome === "shot" ? "marked it as shot" : d.outcome === "partly" ? "marked it as partly shot" : d.outcome === "planned" ? "put it back on the shot list" : "marked it as missed", group: "plan", quote: l.note };
    case "cancelled": return { text: "cancelled it", group: "yes", quote: l.note };
    case "restored": return { text: "brought it back", group: "yes" };
    case "stage": { const [text, group] = moved(String(d.from), String(d.to)); return { text, group, quote: l.note && d.to !== "Posted" ? l.note : null }; }
    default: return { text: "changed it", group: "plan" };
  }
}
/** Posting day, video and sign-off answered at a glance: the last person who did each. */
const ROLES: [string, (l: Line) => boolean][] = [
  ["Uploaded by", (l) => l.what === "uploaded" || l.what === "drive_link"],
  ["Commented", (l) => l.what === "comment"],
  ["Approved by", (l) => l.what === "client_approved" || l.what === "for_client" || (l.what === "stage" && l.detail.to === "Handover" && l.detail.from === "Review")],
  ["Caption by", (l) => l.what === "caption" && !!l.note],
  ["Copied the caption", (l) => l.what === "caption_copied"],
  ["Saved the file", (l) => l.what === "file_saved"],
  ["Pasted the links", (l) => l.what === "link_added"],
  ["Added the numbers", (l) => l.what === "numbers"],
];
export type Role = { label: string; lines: Line[] };
/** Who did each important job, newest first, one line for each person. */
export function whoDid(lines: Line[]): Role[] {
  const sorted = [...lines].sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id);
  return ROLES.map(([label, is]) => { const hit = sorted.filter(is), named = hit.filter((l) => l.kind !== "unknown"), seen = new Set<string>(); return { label, lines: (named.length ? named : hit.slice(0, 1)).filter((l) => { const k = l.actor ?? l.kind; if (seen.has(k)) return false; seen.add(k); return true; }) }; }).filter((r) => r.lines.length);
}
/** A caption saved many times by one person within an hour is one line, with the last words. */
export function tidy(lines: Line[]): Line[] {
  const out: Line[] = [];
  for (const l of [...lines].sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id)) {
    const p = out[out.length - 1];
    if (p && ["caption", "brief", "numbers", "post_day", "tags", "apps"].includes(l.what) && p.what === l.what && p.actor === l.actor && p.detail.final === l.detail.final && Date.parse(p.at) - Date.parse(l.at) < 36e5) { if (l.detail.first) p.detail = { ...p.detail, first: true }; continue; }
    out.push({ ...l, detail: l.detail ?? {} });
  }
  return out;
}
export async function loadHistory(id: string): Promise<Line[] | null> {
  const { data, error } = await db.from("content_history").select("*").eq("content_id", id).order("at", { ascending: false }).order("id", { ascending: false }).limit(1000);
  if (error) { if (["42P01", "PGRST205"].includes(error.code)) return null; throw new Error(error.message); }
  return (data as Line[]) ?? [];
}
/** Notes that somebody copied the words or saved the file. Never gets in the way of the copying itself. */
export const noteUse = (id: string, what: "caption_copied" | "file_saved" | "link_copied") => void Promise.resolve(db.rpc("note_content_use", { _id: id, _what: what })).catch(() => undefined);
