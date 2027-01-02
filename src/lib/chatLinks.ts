import { supabase } from "@/integrations/supabase/client";
import { loadPosts } from "@/lib/clientApp";
import { refCode } from "@/lib/contentFlow";
import type { ChatPerson } from "@/lib/chat";
import { profilePath } from "@/lib/people";
import type { Linkable } from "@/lib/chatText";

type R = { id: string; name: string; status: string | null; archived_at: string | null };
type C = { id: string; ref_no: number; title: string; stage: string; resident_id: string | null; project_id: string | null };
type P = { id: string; title: string; client: string };
type S = { id: string; resident_id: string | null; project_id: string | null; shoot_date: string | null; location: string | null };
const date = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const STAGE: Record<string, string> = { Review: "To approve", Handover: "Ready to post", Posted: "Live", Scheduled: "Shoot planned" };

/** A client's own posts come through the client app's door, without the team's notes. */
async function clientItems() {
  const { data } = await supabase.from("residents").select("id").limit(1).maybeSingle();
  return { data: data ? await loadPosts((data as { id: string }).id).catch(() => []) : [] };
}
/** Everything a message can point to. The database decides what each person can see, so a name never opens something they may not open. */
export async function loadLinkables(isStaff: boolean): Promise<Linkable[]> {
  const [r, c, p, s] = await Promise.all([
    supabase.from("residents").select("id, name, status, archived_at").order("name"),
    isStaff ? supabase.from("content_items").select("id, ref_no, title, stage, resident_id, project_id").neq("stage", "Rejected").order("ref_no", { ascending: false }).limit(1000) : clientItems(),
    isStaff ? supabase.from("projects").select("id, title, client").order("display_order") : Promise.resolve({ data: [] }),
    supabase.from("shoot_days").select("id, resident_id, project_id, shoot_date, location").not("shoot_date", "is", null).neq("status", "cancelled").order("shoot_date", { ascending: false }).limit(200),
  ]);
  const clients = (r.data as unknown as R[]) ?? [], projects = (p.data as unknown as P[]) ?? [];
  const owner = (x: { resident_id: string | null; project_id: string | null }) => clients.find((k) => k.id === x.resident_id)?.name ?? projects.find((k) => k.id === x.project_id)?.title ?? "";
  return [
    ...(isStaff ? clients.filter((x) => !x.archived_at).map((x): Linkable => ({ kind: "client", id: x.id, label: x.name, title: x.name, sub: "Client", tag: x.status ?? undefined, to: `/app/residents/${x.id}` })) : []),
    ...((c.data as unknown as C[]) ?? []).filter((x) => isStaff || !["Idea", "Approved"].includes(x.stage)).map((x): Linkable => ({ kind: "content", id: x.id, label: `${x.title.replace(/[@\n]/g, " ").trim()} (${refCode(x.ref_no)})`, title: x.title, sub: owner(x) || "No client yet", tag: STAGE[x.stage] ?? x.stage, find: `${refCode(x.ref_no)} ${x.stage}`, to: isStaff ? `/app/content/${x.ref_no}` : `/portal/post/${x.id}` })),
    ...((s.data as unknown as S[]) ?? []).filter((x) => owner(x)).map((x): Linkable => ({ kind: "shoot", id: x.id, label: `${owner(x)} shoot, ${date(x.shoot_date as string)}`, title: `${owner(x)} shoot`, sub: [date(x.shoot_date as string), x.location].filter(Boolean).join(", "), to: isStaff ? `/app/shoots/${x.id}` : "/portal/shoots" })),
    ...projects.map((x): Linkable => ({ kind: "project", id: x.id, label: x.title, title: x.title, sub: `Project, ${x.client}`, to: `/app/content?owner=p:${x.id}` })),
  ];
}
export const peopleLinks = (people: ChatPerson[]): Linkable[] => people.filter((p) => p.person_kind === "staff").map((p) => ({ kind: "person", id: p.user_id, label: p.display_name, title: p.display_name, sub: p.subtitle, to: profilePath(p.user_id) }));

/** What may be picked in this chat. A client only ever gets their own posts and shoots, never another client's name. */
export function pickable(all: Linkable[], person: ChatPerson, isStaff: boolean): Linkable[] {
  if (!isStaff) return all.filter((i) => i.kind === "content" || i.kind === "shoot");
  if (person.person_kind !== "client") return all;
  return all.filter((i) => (i.kind === "content" && i.sub === person.display_name && !["Idea", "Approved"].includes(i.tag ?? "")) || (i.kind === "shoot" && i.title === `${person.display_name} shoot`));
}
