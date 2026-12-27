import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Face } from "@/components/chat/pieces";
import { loadChatPeople, type ChatMessage } from "@/lib/chat";
import { chatChanged, joinInbox } from "@/lib/chatLive";
import { plain } from "@/lib/chatText";

/** While the app is open, a new message drops in from the top, wherever you are. Press it to open the chat. */
export default function ChatBanner({ userId, base }: { userId: string; base: string }) {
  const [on, setOn] = useState<{ m: ChatMessage; name: string } | null>(null);
  const { pathname } = useLocation();
  const go = useNavigate();
  const path = useRef(pathname); path.current = pathname;
  const since = useRef(new Date().toISOString()), names = useRef(new Map<string, string>()), busy = useRef(false), start = useRef(0);
  const look = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const { data } = await supabase.from("chat_messages").select("id,thread_id,sender_id,body,created_at,edited_at").neq("sender_id", userId).gt("created_at", since.current).order("created_at", { ascending: false }).limit(5);
      const list = ((data as unknown as ChatMessage[]) ?? []).filter((x) => x.sender_id !== userId && x.created_at > since.current);
      if (!list.length) return;
      since.current = list[0].created_at;
      chatChanged();
      const m = list.find((x) => !path.current.endsWith(`/chat/${x.thread_id}`));
      if (!m || document.visibilityState !== "visible") return;
      if (!names.current.has(m.sender_id)) (await loadChatPeople()).forEach((p) => names.current.set(p.user_id, p.display_name));
      setOn({ m, name: names.current.get(m.sender_id) ?? "New message" });
    } catch { /* looked for again shortly */ } finally { busy.current = false; }
  }, [userId]);
  useEffect(() => {
    /* A signal also covers edits and deletes, so open lists refresh even when nothing is new. */
    const nudge = () => { chatChanged(); void look(); };
    const leave = joinInbox(userId, nudge), t = window.setInterval(() => { if (document.visibilityState === "visible") void look(); }, 20000);
    window.addEventListener("site99:chat-alert", nudge);
    return () => { leave(); window.clearInterval(t); window.removeEventListener("site99:chat-alert", nudge); };
  }, [userId, look]);
  useEffect(() => { if (!on) return; const t = window.setTimeout(() => setOn(null), 6000); return () => window.clearTimeout(t); }, [on]);
  if (!on) return null;
  return createPortal(
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center px-2.5 pt-[calc(0.6rem+env(safe-area-inset-top))]">
      <div key={on.m.id} onPointerDown={(e) => { start.current = e.clientY; }} onPointerUp={(e) => { if (start.current - e.clientY > 24) setOn(null); }} className="chat-drop glass pointer-events-auto flex w-full max-w-md touch-none items-center rounded-xl">
        <button type="button" onClick={() => { go(`${base}/${on.m.thread_id}`); setOn(null); }} className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 text-left">
          <Face id={on.m.sender_id} name={on.name} className="h-11 w-11" /><span className="min-w-0"><span className="block truncate text-base font-bold text-ink">{on.name}</span><span className="line-clamp-2 break-words text-sm leading-snug text-ink">{plain(on.m.body)}</span></span>
        </button>
        <button type="button" aria-label="Close" onClick={() => setOn(null)} className="focus-ring mr-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-soft"><X className="h-5 w-5" aria-hidden /></button>
      </div>
    </div>, document.body);
}
