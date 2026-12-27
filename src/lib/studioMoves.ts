import { supabase } from "@/integrations/supabase/client";
import { openDirectChat, sendChatMessage } from "@/lib/chat";
import { pingInbox } from "@/lib/chatLive";
import { refCode } from "@/lib/contentFlow";
import { pathTo, sheetStatus, STAGE_FOR, STATUSES, type Status } from "@/lib/contentSheet";
import type { Item } from "@/hooks/useStudio";
import { wayOf } from "@/lib/making";
import { pushNow } from "@/lib/team";
import { readNotes, writeNotes, type Note } from "@/lib/studio";

/** Changes one post. The database checks the move again and says no in words when it is not allowed. */
export async function change(id: string, values: Record<string, unknown>) {
  const { data, error } = await supabase.from("content_items").update(values as never).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if (data?.length && values.stage) pushNow();
  if (!data?.length) throw new Error("You cannot change this post. Ask a founder or the client's handler.");
}
/** Adds or ticks a comment kept with the post, without losing one somebody else just wrote. */
export async function changeNotes(id: string, fn: (l: Note[]) => Note[]) {
  for (let i = 0; i < 4; i++) {
    const { data, error } = await supabase.from("content_items").select("edit_remarks").eq("id", id).maybeSingle();
    if (error || !data) throw new Error(error?.message ?? "That post could not be read.");
    const old = (data as { edit_remarks: string | null }).edit_remarks, next = writeNotes(fn(readNotes(old))) || null;
    const q = supabase.from("content_items").update({ edit_remarks: next } as never).eq("id", id);
    const { data: ok, error: bad } = await (old === null ? q.is("edit_remarks", null) : q.eq("edit_remarks", old)).select("id");
    if (bad) throw new Error(bad.message);
    if (ok?.length) return;
  }
  throw new Error("That comment did not save. Try again.");
}
/** Sends a chat message, which also rings the person's phone. */
export async function tell(userId: string, me: string, words: string) {
  const thread = await openDirectChat(userId);
  await sendChatMessage(thread, me, words);
  void pingInbox(userId);
}
export const mention = (i: { title: string; ref_no: number }) => `@${i.title.replace(/[@\n]/g, " ").trim()} (${refCode(i.ref_no)})`;

/** Date and time boxes, in Kampala time, to what is saved. */
export const planFields = (day: string, time: string) => ({ planned_at: day || null, scheduled_post_at: day ? `${day}T${time || "18:00"}:00+03:00` : null });

/**
 * Planning straight to making, for work that needs no shoot. The database will allow this in one step; until then it is
 * walked through the shoot steps, and the draft shoot day those steps make on their own is taken away again.
 */
export async function startMaking(i: Pick<Item, "id" | "stage" | "resident_id" | "project_id">) {
  if (i.stage === "Approved") { try { await change(i.id, { stage: "Editing" }); return; } catch (e) { if (!/cannot move/i.test((e as Error).message)) throw e; } }
  const owner = i.resident_id ? ["resident_id", i.resident_id] : i.project_id ? ["project_id", i.project_id] : null;
  const drafts = async () => (owner ? ((await supabase.from("shoot_days").select("id").eq("status", "draft").eq(owner[0] as "resident_id", owner[1] as string)).data ?? []).map((d) => d.id) : []);
  const before = await drafts();
  if (i.stage === "Approved") await change(i.id, { stage: "Crewed" });
  await change(i.id, { stage: "Scheduled" });
  await change(i.id, { stage: "Editing" });
  if (!owner) return;
  const { data: on } = await supabase.from("shoot_day_items").select("id, shoot_day_id").eq("content_id", i.id).maybeSingle();
  const now = await drafts();
  if (!on || !now.includes(on.shoot_day_id)) return;
  await supabase.from("shoot_day_items").delete().eq("id", on.id);
  if (before.includes(on.shoot_day_id)) return;
  const { count, error } = await supabase.from("shoot_day_items").select("id", { count: "exact", head: true }).eq("shoot_day_id", on.shoot_day_id);
  if (!error && count === 0) await supabase.from("shoot_days").delete().eq("id", on.shoot_day_id).eq("status", "draft").is("shoot_date", null);
}

/** Moves a post to a status, one allowed step at a time. The database checks every step. Throws in plain words. */
export async function movePost(i: Item, to: Exclude<Status, "Cancelled"> | Status, o: { today: string; day: string | null; time: string; fix: boolean; shotId?: string }) {
  if (to === "Cancelled") throw new Error("Use Cancel the post, and say why.");
  if (to === "Posted" && !o.day) throw new Error("Give it a posting date first.");
  if (to === "Posted" && (o.day as string) > o.today) throw new Error("Its posting date is still ahead. Change the date first.");
  if (sheetStatus(i) === "Cancelled") {
    const { error } = await supabase.rpc("restore_post", { _id: i.id }); if (error) throw new Error(error.message);
    if (sheetStatus({ ...i, cancelled_at: null }) === to) return;
  }
  const now = sheetStatus({ ...i, cancelled_at: null });
  if (STATUSES.indexOf(to) < STATUSES.indexOf(now) && !(i.stage === "Review" && to === "Editing")) {
    /* Taking back the mark on the shoot day is how a filmed post becomes planned again. */
    if (to === "Planned" && o.shotId && i.stage === "Editing" && !i.editor_done_at) { const { error } = await supabase.from("shoot_day_items").update({ outcome: "planned", outcome_at: null, outcome_by: null }).eq("id", o.shotId); if (error) throw new Error(error.message); return; }
    if (!o.fix) throw new Error("It is already further along than that.");
    const { error } = await supabase.rpc("founder_fix_post" as never, { _id: i.id, _stage: STAGE_FOR[to] } as never) as { error: { message: string } | null }; if (error) throw new Error(error.message); return;
  }
  let path = pathTo(i.stage, to);
  if (!wayOf(i.content_type).shoot && !i.shoot_at && ["Approved", "Crewed"].includes(i.stage) && path.includes("Editing")) { await startMaking(i); path = path.slice(path.indexOf("Editing") + 1); }
  for (let n = 0; n < path.length; n++) {
    /* Straight to ready where the studio allows it, so nobody is asked to review something already settled. */
    if (path[n] === "Review" && path[n + 1] === "Handover") { try { await change(i.id, { stage: "Handover" }); n++; continue; } catch { /* This studio reviews first. */ } }
    const from = Date.parse(`${o.day}T${o.time}:00+03:00`);
    await change(i.id, { stage: path[n], ...(path[n] === "Posted" ? { posted_from: new Date(from).toISOString(), posted_to: new Date(from + 2 * 3600_000).toISOString() } : {}) });
  }
}
