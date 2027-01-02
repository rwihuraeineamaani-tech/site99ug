import { supabase } from "@/integrations/supabase/client";
import { AvailabilityBlock, occurrencesInRange, timeLabel } from "@/lib/recurrence";
import { postDay, postTime, statusOf, type Piece } from "@/lib/studio";
import { CalendarItem, itemAsBlock, slotAsBlock } from "@/lib/calendar";

export type EntryKind = "shoot" | "post" | "numbers" | "event" | "busy" | "personal" | "task";

export type CalendarEntry = {
  id: string;
  date: string;
  kind: EntryKind;
  title: string;
  note: string;
  to?: string;
  userId?: string | null;
  residentId?: string | null;
  projectId?: string | null;
  strictness?: "warn" | "hard";
  time?: string;
  endTime?: string;
  allDay?: boolean;
  ownerName?: string;
  visibility?: "private" | "team";
  calendarItem?: CalendarItem;
  /** Apps a post goes to. */
  platforms?: string[];
  client?: string;
  /** Who is on it: the crew of a shoot or a post. */
  people?: string[];
  /** How many pieces a shoot day films. */
  pieces?: number;
  status?: { text: string; tone: string };
};
/** A post that is on its way but has no day to go out. */
export type Undated = { id: string; ref_no: number; title: string; stage: string; client: string; platforms: string[]; residentId: string | null };

export const KIND_LABEL: Record<EntryKind, string> = {
  shoot: "Shoot",
  post: "Post",
  numbers: "Numbers",
  event: "Event",
  busy: "Busy",
  personal: "My calendar",
  task: "Assigned work",
};

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Monday-first week start for a date. */
export function weekStart(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const shift = (dt.getUTCDay() + 6) % 7;
  return addDays(iso, -shift);
}

export function monthGridRange(anchorISO: string): { from: string; to: string } {
  const first = `${anchorISO.slice(0, 7)}-01`;
  const from = weekStart(first);
  return { from, to: addDays(from, 41) };
}

export type CalendarData = {
  entries: CalendarEntry[];
  blocks: AvailabilityBlock[];
  residents: { id: string; name: string; created_at?: string }[];
  people: { user_id: string; display_name: string | null; email: string }[];
  calendarItems: CalendarItem[];
  undated: Undated[];
};

const kampalaDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(new Date(iso));

/** The calendar day for a video: the Kampala day it went live once posted, otherwise its planned day. */
export function postCalendarDay(c: { posted_at: string | null; planned_at: string | null; stage: string; shoot_at?: string | null; scheduled_post_at?: string | null }): string | null {
  if (c.posted_at) return kampalaDate(c.posted_at);
  if (c.stage === "Archived") return null;
  return postDay({ planned_at: c.planned_at, shoot_at: c.shoot_at ?? null, scheduled_post_at: c.scheduled_post_at });
}

/** Everything dated between two days: shoots, posts, numbers due, events and busy blocks. */
export async function loadCalendar(from: string, to: string): Promise<CalendarData> {
  const [shoots, content, events, blocksRes, calendarItemsRes, busySlotsRes, residentsRes, peopleRes, taskRes, taskLinksRes, dayItemsRes, crewRes, projectsRes] = await Promise.all([
    supabase
      .from("shoot_days")
      .select("id, resident_id, project_id, status, shoot_date, call_time, location")
      .gte("shoot_date", from)
      .lte("shoot_date", to),
    supabase
      .from("content_items")
      .select("id, ref_no, title, stage, resident_id, planned_at, scheduled_post_at, shoot_at, metrics_due_at, posted_at, cancelled_at, client_review_state, platforms")
      .neq("stage", "Rejected"),
    supabase.from("events").select("id, title, slug, starts_at, venue").gte("starts_at", from).lte("starts_at", `${to}T23:59:59Z`),
    supabase.from("availability_blocks").select("*"),
    supabase.from("calendar_items").select("*").lte("start_date", to).or(`until.gte.${from},end_date.gte.${from}`),
    supabase.from("calendar_busy_slots").select("*").lte("start_date", to).or(`until.gte.${from},end_date.gte.${from}`),
    supabase.from("residents").select("id, name, created_at").order("name"),
    supabase.from("team_members").select("user_id, display_name, email"),
    supabase.from("leadership_tasks").select("id,title,due_at,status,resident_id").not("due_at", "is", null).gte("due_at", `${from}T00:00:00`).lte("due_at", `${to}T23:59:59`).not("status", "in", '("accepted","cancelled")'),
    supabase.from("leadership_task_assignees").select("task_id,user_id"),
    supabase.from("shoot_day_items").select("shoot_day_id, content_id").limit(2000),
    supabase.from("content_crew").select("content_id, user_id").not("user_id", "is", null).limit(4000),
    supabase.from("projects").select("id, title"),
  ]);
  const projects = new Map(((projectsRes.data as { id: string; title: string }[]) ?? []).map((p) => [p.id, p.title]));

  const residents = (residentsRes.data as { id: string; name: string; created_at?: string }[]) ?? [];
  const names = new Map(residents.map((r) => [r.id, r.name]));
  const people = (peopleRes.data as { user_id: string; display_name: string | null; email: string }[]) ?? [];
  const personNames = new Map(people.map((p) => [p.user_id, p.display_name || p.email]));
  const calendarItems = (calendarItemsRes.data as CalendarItem[]) ?? [];
  const blocks = ((blocksRes.data as unknown as AvailabilityBlock[]) ?? []).map((b) => ({
    ...b,
    byweekday: b.byweekday ?? [],
  }));

  const entries: CalendarEntry[] = [];
  const crewOf = new Map<string, string[]>();
  ((crewRes.data as { content_id: string; user_id: string }[]) ?? []).forEach((c) => crewOf.set(c.content_id, [...(crewOf.get(c.content_id) ?? []), c.user_id]));
  const onDay = new Map<string, string[]>();
  ((dayItemsRes.data as { shoot_day_id: string; content_id: string }[]) ?? []).forEach((i) => onDay.set(i.shoot_day_id, [...(onDay.get(i.shoot_day_id) ?? []), i.content_id]));
  const undated: Undated[] = [];

  const taskLinks = (taskLinksRes.data as { task_id: string; user_id: string }[]) ?? [];
  ((taskRes.data as { id: string; title: string; due_at: string | null; status: string; resident_id: string | null }[]) ?? []).forEach((task) => {
    if (!task.due_at) return;
    const users = taskLinks.filter((link) => link.task_id === task.id);
    users.forEach((link) => entries.push({ id: `task-${task.id}-${link.user_id}`, date: task.due_at?.slice(0,10) ?? "", kind: "task", title: task.title, note: task.status.split("_").join(" ").replace(/^./, (x) => x.toUpperCase()), to: `/app/todo/${task.id}`, userId: link.user_id, residentId: task.resident_id, time: task.due_at?.slice(11,16), visibility: "private" }));
  });

  ((shoots.data as { id: string; resident_id: string | null; project_id: string | null; status: string; shoot_date: string | null; call_time: string | null; location: string | null }[]) ?? [])
    .filter((s) => s.shoot_date && s.status !== "cancelled")
    .forEach((s) =>
      entries.push({
        id: `shoot-${s.id}`,
        date: s.shoot_date?.slice(0, 10) ?? "",
        kind: "shoot",
        title: names.get(s.resident_id ?? "") ?? projects.get(s.project_id ?? "") ?? "Shoot day",
        note: s.location ?? "",
        to: `/app/shoots/${s.id}`,
        residentId: s.resident_id,
        projectId: s.project_id,
        time: s.call_time?.slice(0, 5) ?? undefined,
        people: [...new Set((onDay.get(s.id) ?? []).flatMap((c) => crewOf.get(c) ?? []))],
        pieces: (onDay.get(s.id) ?? []).length,
        status: { text: s.status === "confirmed" ? "Confirmed" : s.status === "done" ? "Done" : s.status === "shooting" ? "Filming" : "Not confirmed", tone: s.status === "confirmed" || s.status === "shooting" ? "blue" : s.status === "done" ? "lime" : "amber" },
      })
    );

  type ContentRow = { id: string; ref_no: number; title: string; stage: string; resident_id: string | null; planned_at: string | null; metrics_due_at: string | null; posted_at: string | null; cancelled_at: string | null; shoot_at: string | null; scheduled_post_at: string | null; client_review_state: string | null; platforms: string[] | null };
  const now = kampalaDate(new Date().toISOString());
  ((content.data as unknown as ContentRow[]) ?? []).forEach((c) => {
    const client = names.get(c.resident_id ?? "") ?? "Studio";
    // A posted video sits on the day it went live, so fixing the posted day moves it here too.
    const day = postCalendarDay(c), status = statusOf(c as unknown as Piece, { crew: (crewOf.get(c.id) ?? []).map((u) => ({ role: "", user_id: u })), handler: null, clientApproves: false, hasVideo: false, openNotes: 0, today: now });
    if (!day && !c.cancelled_at && ["Editing", "Review", "Handover"].includes(c.stage)) undated.push({ id: c.id, ref_no: c.ref_no, title: c.title, stage: c.stage, client, platforms: c.platforms ?? [], residentId: c.resident_id });
    if (day && day >= from && day <= to) {
      entries.push({
        id: `post-${c.id}`,
        date: day,
        kind: "post",
        title: c.title,
        note: `${status.text}, ${client}`,
        client,
        to: `/app/content/${c.ref_no}`,
        residentId: c.resident_id,
        platforms: c.platforms ?? [],
        people: [...new Set(crewOf.get(c.id) ?? [])],
        time: c.posted_at ? undefined : postTime(c) ?? undefined,
        status,
      });
    }
    const due = c.metrics_due_at?.slice(0, 10);
    if (due && due >= from && due <= to) {
      entries.push({
        id: `num-${c.id}`,
        date: due,
        kind: "numbers",
        title: c.title,
        note: "Numbers due",
        to: `/app/content/${c.ref_no}`,
        residentId: c.resident_id,
      });
    }
  });

  ((events.data as { id: string; title: string; slug: string; starts_at: string; venue: string | null }[]) ?? []).forEach((e) =>
    entries.push({
      id: `event-${e.id}`,
      date: e.starts_at.slice(0, 10),
      kind: "event",
      title: e.title,
      note: e.venue ?? "Event",
      to: "/app/events",
    })
  );

  blocks.forEach((b) => {
    const who = b.owner_kind === "resident" ? names.get(b.resident_id ?? "") ?? "Client" : "Team member";
    occurrencesInRange(b, from, to).forEach((d) =>
      entries.push({
        id: `busy-${b.id}-${d}`,
        date: d,
        kind: "busy",
        title: b.title,
        note: `${who}, ${timeLabel(b)}${b.strictness === "hard" ? ", do not plan" : ""}`,
        userId: b.owner_user_id,
        residentId: b.resident_id,
        strictness: b.strictness,
        allDay: b.all_day,
      })
    );
  });

  const visibleItemIds = new Set(calendarItems.map((item) => item.id));
  calendarItems.forEach((item) => {
    occurrencesInRange(itemAsBlock(item), from, to).forEach((date) => entries.push({
      id: `personal-${item.id}-${date}`,
      date,
      kind: "personal",
      title: item.title,
      note: [item.location, item.work_label].filter(Boolean).join(", ") || (item.visibility === "private" ? "Private" : "Shared with team"),
      to: item.work_path ?? undefined,
      userId: item.owner_user_id,
      strictness: item.strictness as "warn" | "hard",
      time: item.all_day ? undefined : item.start_time?.slice(0, 5),
      endTime: item.all_day ? undefined : item.end_time?.slice(0, 5),
      allDay: item.all_day,
      ownerName: personNames.get(item.owner_user_id) ?? "Team member",
      visibility: item.visibility as "private" | "team",
      calendarItem: item,
    }));
  });

  ((busySlotsRes.data ?? []) as never[]).forEach((raw) => {
    const slot = raw as import("@/lib/calendar").CalendarBusySlot;
    if (visibleItemIds.has(slot.calendar_item_id)) return;
    const block = slotAsBlock(slot);
    occurrencesInRange(block, from, to).forEach((date) => entries.push({
      id: `private-busy-${slot.calendar_item_id}-${date}`,
      date,
      kind: "busy",
      title: "Busy",
      note: `${personNames.get(slot.owner_user_id) ?? "Team member"}, ${timeLabel(block)}`,
      userId: slot.owner_user_id,
      strictness: slot.strictness as "warn" | "hard",
      time: slot.all_day ? undefined : slot.start_time?.slice(0, 5),
      endTime: slot.all_day ? undefined : slot.end_time?.slice(0, 5),
      allDay: slot.all_day,
      ownerName: personNames.get(slot.owner_user_id) ?? "Team member",
      visibility: "private",
    }));
  });

  entries.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
  return { entries, blocks, residents, people, calendarItems, undated };
}
