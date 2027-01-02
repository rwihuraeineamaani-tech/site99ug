import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Tells the other person's open app to look for a new message now, instead of at its next check.
 * Nothing private travels here: the signal is empty, and the message itself is always read from the database.
 */
export const CHAT_CHANGED = "site99:chat";
export const chatChanged = () => window.dispatchEvent(new Event(CHAT_CHANGED));
export function onChatChanged(fn: () => void) { window.addEventListener(CHAT_CHANGED, fn); return () => window.removeEventListener(CHAT_CHANGED, fn); }

export function joinInbox(userId: string, fn: () => void) {
  const join = () => supabase.channel(`chat-inbox:${userId}`).on("broadcast", { event: "ping" }, fn).subscribe();
  let c = join(), busy = false;
  /* A phone cuts the live line when the app goes to the back or the network drops. Coming back looks at once, and mends the line. */
  const back = async () => {
    if (document.visibilityState !== "visible") return;
    fn();
    if (busy || c.state === "joined" || c.state === "joining") return;
    busy = true;
    try { await supabase.removeChannel(c); c = join(); } finally { busy = false; }
  };
  const wake = () => void back();
  document.addEventListener("visibilitychange", wake); window.addEventListener("online", wake); window.addEventListener("pageshow", wake);
  return () => { document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake); window.removeEventListener("pageshow", wake); busy = true; void supabase.removeChannel(c); };
}
export async function pingInbox(userId: string) {
  if (!userId) return;
  try {
    const c = supabase.channel(`chat-inbox:${userId}`) as RealtimeChannel & { httpSend?: (e: string, p: unknown) => Promise<unknown> };
    await (c.httpSend ? c.httpSend("ping", {}) : c.send({ type: "broadcast", event: "ping", payload: {} }));
    await supabase.removeChannel(c);
  } catch { /* the other app still finds the message by itself */ }
}
/** "Typing" while a chat is open on both sides. */
export function joinTyping(threadId: string, me: string, onTyping: () => void) {
  const c = supabase.channel(`chat-typing:${threadId}`).on("broadcast", { event: "typing" }, ({ payload }) => { if ((payload as { by?: string })?.by !== me) onTyping(); }).subscribe();
  let last = 0;
  return {
    typing: () => { if (Date.now() - last > 2500 && c.state === "joined") { last = Date.now(); void c.send({ type: "broadcast", event: "typing", payload: { by: me } }); } },
    leave: () => { void supabase.removeChannel(c); },
  };
}
