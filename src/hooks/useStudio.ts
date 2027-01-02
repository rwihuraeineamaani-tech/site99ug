import { staffOptions } from "@/lib/team";
import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/useMyRoles";
import { avatarUrls } from "@/lib/staffProfile";
import { VIDEO_BUCKET } from "@/lib/contentVideos";
import { kampalaToday } from "@/lib/todoDates";
import { readNotes, type Around, type Me, type Piece } from "@/lib/studio";

export type CrewRow = { id: string; content_id: string; role: string; user_id: string | null; note: string | null; sort: number; due_at?: string | null };
export type Item = Piece & {
  added_by: string | null; added_on: string; created_at: string; approved_by: string | null; approved_at: string | null; editor_done_at: string | null; founder_approved_at: string | null;
  link: string | null; notes: string | null; crew_notes: string | null; edit_remarks: string | null; platforms: string[]; caption_suggestions: string | null; client_caption: string | null;
  posted_links: string[]; posted_slots: Record<string, { url: string; windows: string[] }> | null; posted_from: string | null; metrics: Record<string, unknown> | null;
  client_review_note: string | null; client_reviewed_at: string | null; cancelled_reason: string | null; spontaneous?: boolean; lead: string | null; shooter: string | null; editor: string | null;
};
export type Client = { id: string; name: string; handler_user_id: string | null; contact_user_id: string | null; approves: boolean; /** We plan for them, but they have not signed. */ prospect?: boolean };
export type Project = { id: string; title: string; client: string };
export type Person = { id: string; name: string; title: string | null; photo: string | null };
export type ShootLink = { content_id: string; day_id: string; date: string | null; status: string; call: string | null; place: string | null; outcome: string };
type Video = { id: string; content_item_id: string; path: string; deleted_at: string | null; pages?: string[] | null };

const KEY = ["studio"];
async function load() {
  const [items, options, gates, projects, team, crew, videos, shoots, accounts, staff] = await Promise.all([
    supabase.from("content_items").select("*").order("planned_at", { ascending: true, nullsFirst: false }).limit(1000),
    supabase.rpc("resident_options"),
    supabase.from("residents").select("id, client_approves_content, status"),
    supabase.from("projects").select("id, title, client").order("display_order"),
    supabase.from("team_members").select("user_id, display_name, email, title, avatar_url"),
    supabase.from("content_crew").select("*").order("sort").limit(4000),
    supabase.from("content_videos").select("*").is("replaced_at", null).limit(1000),
    supabase.from("shoot_day_items").select("content_id, outcome, shoot_days(id, shoot_date, status, call_time, location)").limit(2000),
    supabase.from("client_accounts").select("resident_id, platform, handle, active"),
    staffOptions(),
  ]);
  if (items.error) throw new Error(items.error.message);
  const vids = (videos.data as unknown as Video[]) ?? [];
  const live = vids.filter((v) => !v.deleted_at);
  const members = (team.data as unknown as { user_id: string; display_name: string | null; email: string; title: string | null; avatar_url: string | null }[]) ?? [];
  const [open, photos] = await Promise.all([live.length ? supabase.from("content_video_comments").select("video_id").is("done_at", null).in("video_id", live.map((v) => v.id)) : { data: [] }, avatarUrls(members.map((m) => m.avatar_url ?? "").filter(Boolean)).catch(() => new Map<string, string>())]);
  const perVideo = new Map<string, number>();
  ((open.data as { video_id: string }[]) ?? []).forEach((c) => perVideo.set(c.video_id, (perVideo.get(c.video_id) ?? 0) + 1));
  const gate = new Map(((gates.data as { id: string; client_approves_content: boolean | null }[]) ?? []).map((r) => [r.id, !!r.client_approves_content]));
  const early = new Set(((gates.data as { id: string; status: string | null }[]) ?? []).filter((r) => r.status === "Not signed yet").map((r) => r.id));
  const byItem: Record<string, CrewRow[]> = {};
  ((crew.data as CrewRow[]) ?? []).forEach((c) => { (byItem[c.content_id] ??= []).push(c); });
  const shoot: Record<string, ShootLink> = {};
  type S = { content_id: string; outcome: string; shoot_days: { id: string; shoot_date: string | null; status: string; call_time: string | null; location: string | null } | null };
  ((shoots.data as unknown as S[]) ?? []).forEach((s) => { if (s.shoot_days) shoot[s.content_id] = { content_id: s.content_id, day_id: s.shoot_days.id, date: s.shoot_days.shoot_date, status: s.shoot_days.status, call: s.shoot_days.call_time?.slice(0, 5) ?? null, place: s.shoot_days.location, outcome: s.outcome }; });
  const apps: Record<string, string[]> = {};
  ((accounts.data as { resident_id: string; platform: string; active: boolean }[]) ?? []).filter((a) => a.active).forEach((a) => { const l = (apps[a.resident_id] ??= []); if (!l.includes(a.platform)) l.push(a.platform); });
  return {
    items: ((items.data as unknown as Item[]) ?? []).map((i) => ({ ...i, platforms: i.platforms ?? [], posted_links: i.posted_links ?? [] })),
    clients: ((options.data as unknown as Omit<Client, "approves">[]) ?? []).map((r) => ({ ...r, approves: gate.get(r.id) ?? false, prospect: early.has(r.id) })) as Client[],
    projects: (projects.data as Project[]) ?? [],
    people: members.map((m): Person => ({ id: m.user_id, name: m.display_name?.trim() || m.email.split("@")[0], title: m.title, photo: m.avatar_url ? photos.get(m.avatar_url) ?? null : null })).sort((a, b) => a.name.localeCompare(b.name)),
    crew: byItem, shoot, apps, staff: Object.fromEntries(staff.map((x) => [x.user_id, x.phone_on])) as Record<string, boolean>,
    video: Object.fromEntries(live.map((v) => [v.content_item_id, v])) as Record<string, Video>,
    comments: Object.fromEntries(live.map((v) => [v.content_item_id, perVideo.get(v.id) ?? 0])) as Record<string, number>,
  };
}
export type Studio = Awaited<ReturnType<typeof load>>;
const EMPTY: Studio = { items: [], clients: [], projects: [], people: [], crew: {}, staff: {}, shoot: {}, apps: {}, video: {}, comments: {} };

/** Everything the content screens need, asked for once and shared, so a move on one page shows on the others. */
export function useStudio() {
  const { userId, canEditContent, has, assignments, loading: rolesLoading } = useMyRoles();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: KEY, queryFn: load, enabled: !!userId, staleTime: 20_000, refetchInterval: 60_000, refetchOnWindowFocus: true });
  const d = q.data ?? EMPTY, today = kampalaToday();
  const client = useCallback((i: { resident_id: string | null }) => d.clients.find((c) => c.id === i.resident_id) ?? null, [d.clients]);
  const people = useMemo(() => new Map(d.people.map((p) => [p.id, p])), [d.people]);
  const founder = has("admin", "founder", "managing_director", "creative_director"), admin = has("admin");
  const around = useCallback((i: Item): Around => {
    const c = client(i);
    return { crew: d.crew[i.id] ?? [], handler: c?.handler_user_id ?? c?.contact_user_id ?? null, clientApproves: c?.approves ?? false, hasVideo: !!d.video[i.id], openNotes: (d.comments[i.id] ?? 0) + readNotes(i.edit_remarks).filter((n) => !n.done).length, today };
  }, [d, client, today]);
  const meFor = useCallback((i: { resident_id: string | null }): Me => {
    const c = client(i);
    return { id: userId, founder, content: canEditContent, admin, ops: has("operations_manager"), handler: !!userId && (c?.handler_user_id === userId || c?.contact_user_id === userId || (!!i.resident_id && assignments.some((a) => a.resident_id === i.resident_id))) };
  }, [client, userId, founder, canEditContent, admin, assignments, has]);
  const ownerName = useCallback((i: { resident_id: string | null; project_id: string | null }) => client(i)?.name ?? d.projects.find((p) => p.id === i.project_id)?.title ?? (i.resident_id ? "Client" : i.project_id ? "Project" : "No client yet"), [client, d.projects]);
  const staff = useMemo(() => d.people.filter((p) => p.id in d.staff), [d.people, d.staff]);
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: KEY }), [qc]);
  return { ...d, staff, phoneOn: (id: string) => !!d.staff[id], ready: !!q.data, loading: q.isLoading || rolesLoading, error: q.error as Error | null, today, userId, founder, content: canEditContent, client, person: (id: string | null | undefined) => (id ? people.get(id) ?? null : null), around, meFor, ownerName, refresh };
}

/** Links that let the browser show the first frame of each video. */
export function useCovers(paths: string[]) {
  const key = [...new Set(paths)].sort();
  const { data } = useQuery({ queryKey: ["studio-covers", key.join("|")], enabled: key.length > 0, staleTime: 2 * 3600_000, queryFn: async () => {
    const { data } = await supabase.storage.from(VIDEO_BUCKET).createSignedUrls(key.slice(0, 120), 3 * 3600);
    return Object.fromEntries((data ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path as string, s.signedUrl])) as Record<string, string>;
  } });
  return data ?? {};
}
