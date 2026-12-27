import { supabase } from "@/integrations/supabase/client";
import { pingInbox } from "@/lib/chatLive";
import { CREW_ROLES } from "@/lib/contentFlow";

/** Sends waiting phone alerts now, instead of at the next minute. If it fails, the minute run still sends them. */
export const pushNow = () => { void supabase.functions.invoke("send-push", { body: {} }).catch(() => undefined); };
const told = (ids: unknown) => { pushNow(); ((ids as string[] | null) ?? []).forEach((id) => void pingInbox(id)); return ((ids as string[] | null) ?? []).length; };

/** One job being changed. `id` is empty until it is saved. */
export type Job = { key: string; id: string | null; role: string; user_id: string | null; day: string; time: string };
export const roleName = (r: string) => r.replace(/^Other: ?/, "");
export const saveRole = (r: string) => ((CREW_ROLES as readonly string[]).includes(r) || /^Other:/.test(r) ? r : `Other: ${r}`);
const kla = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala", hourCycle: "h23", ...o }).format(new Date(iso));
export const dayOf = (iso: string | null | undefined) => (iso ? kla(iso, { year: "numeric", month: "2-digit", day: "2-digit" }) : "");
export const timeOf = (iso: string | null | undefined) => (iso ? kla(iso, { hour: "2-digit", minute: "2-digit" }) : "18:00");
export const toIso = (day: string, time: string) => (day ? `${day}T${time || "18:00"}:00+03:00` : null);
export const dueWords = (iso: string) => `${new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Kampala" }).replace(",", "")}, ${timeOf(iso)}`;

export const toJob = (c: { id: string; role: string; user_id: string | null; due_at?: string | null }): Job => ({ key: c.id, id: c.id, role: c.role, user_id: c.user_id, day: dayOf(c.due_at), time: timeOf(c.due_at) });
const same = (a: Job, b: Job) => a.role === b.role && a.user_id === b.user_id && a.day === b.day && (!a.day || a.time === b.time);
/** Who gets an alert if this is saved: everyone added, taken off, or whose job or deadline changed. Never yourself. */
export function whoIsTold(before: Job[], after: Job[], me: string | null): string[] {
  const view = (l: Job[], u: string) => l.filter((j) => j.user_id === u).map((j) => `${j.role}|${j.day ? `${j.day} ${j.time}` : ""}`).sort().join("/");
  return [...new Set([...before, ...after].map((j) => j.user_id).filter((u): u is string => !!u && u !== me))].filter((u) => view(before, u) !== view(after, u));
}
export const changed = (before: Job[], after: Job[]) => before.length !== after.length || after.some((j) => { const b = before.find((x) => x.key === j.key); return !b || !same(b, j); });

export async function saveTeam(contentId: string, before: Job[], after: Job[]): Promise<number> {
  const gone = before.filter((b) => !after.some((a) => a.id === b.id)).map((b) => b.id);
  const { data, error } = await supabase.rpc("save_content_team" as never, { _content: contentId, _team: after.map((j) => ({ id: j.id, role: j.role, user_id: j.user_id, due_at: toIso(j.day, j.time) })), _gone: gone } as never);
  if (error) throw new Error(error.message);
  return told(data);
}
export async function saveTaskPeople(taskId: string, people: string[], due: string | null): Promise<number> {
  const { data, error } = await supabase.rpc("save_task_people" as never, { _task: taskId, _people: people, _due: due } as never);
  if (error) throw new Error(error.message);
  return told(data);
}
export type StaffOption = { user_id: string; phone_on: boolean };
export async function staffOptions(): Promise<StaffOption[]> { const { data } = await supabase.rpc("staff_options" as never); return (data as unknown as StaffOption[]) ?? []; }
export const alertWords = (n: number) => (n === 1 ? "1 person was told." : n ? `${n} people were told.` : "");
