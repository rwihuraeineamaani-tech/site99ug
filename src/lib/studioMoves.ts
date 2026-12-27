import { supabase } from "@/integrations/supabase/client";
import { openDirectChat, sendChatMessage } from "@/lib/chat";
import { pingInbox } from "@/lib/chatLive";
import { refCode } from "@/lib/contentFlow";
import { readNotes, writeNotes, type Note } from "@/lib/studio";

/** Changes one post. The database checks the move again and says no in words when it is not allowed. */
export async function change(id: string, values: Record<string, unknown>) {
  const { data, error } = await supabase.from("content_items").update(values as never).eq("id", id).select("id");
  if (error) throw new Error(error.message);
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
