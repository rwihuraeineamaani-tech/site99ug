import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Face } from "@/components/chat/pieces";
import { loadChatPeople, type ChatMessage } from "@/lib/chat";
import { chatChanged, joinInbox } from "@/lib/chatLive";
import { plain } from "@/lib/chatText";

type Drop = { from?: string; id: string; to: string; name: string; text: string; work: boolean };
/** While the app is open, a new message or new work drops in from the top, wherever you are. Press it to open it. */
export default function ChatBanner({ userId, base }: { userId: string; base: string }) {
  const [on, setOn] = useState<Drop | null>(null);
  const { pathname } = useLocation();
  const go = useNavigate(), qc = useQueryClient();
  const path = useRef(pathname); path.current = pathname;
  const since = useRef(new Date().toISOString()), names = useRef(new Map<string, string>()), workSince = useRef(new Date().toISOString()), busy = useRef(false), start = useRef(0);
  const look = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const { data: work } = await supabase.from("inbox_messages").select("id, subject, body, link_path, created_at").eq("target_user", userId).gt("created_at", workSince.current).order("created_at", { ascending: false }).limit(5);
      const jobs = ((work as unknown as { id: string; subject: string; body: string | null; link_path: string | null; created_at: string }[]) ?? []).filter((x) => x.created_at > workSince.current);
      if (jobs.length) {
        workSince.current = jobs[0].created_at;
        window.dispatchEvent(new Event("site99:work"));
        void qc.invalidateQueries({ queryKey: ["studio"] });
        if (document.visibilityState === "visible") setOn({ id: jobs[0].id, to: jobs[0].link_path ?? "/app/inbox", name: jobs.length > 1 ? `${jobs.length} new alerts` : jobs[0].subject, text: jobs.length > 1 ? jobs.map((j) => j.subject).join(", ") : jobs[0].body ?? "", work: true });
      }
      const { data } = await supabase.from("chat_messages").select("id,thread_id,sender_id,body,created_at,edited_at").neq("sender_id", userId).gt("created_at", since.current).order("created_at", { ascending: false }).limit(5);
      const list = ((data as unknown as ChatMessage[]) ?? []).filter((x) => x.sender_id !== userId && x.created_at > since.current);
      if (!list.length) return;
      since.current = list[0].created_at;
      chatChanged();
      const m = list.find((x) => !path.current.endsWith(`/chat/${x.thread_id}`));
      if (!m || document.visibilityState !== "visible") return;
      if (!names.current.has(m.sender_id)) (await loadChatPeople()).forEach((p) => names.current.set(p.user_id, p.display_name));
      setOn({ id: m.id, from: m.sender_id, to: `${base}/${m.thread_id}`, name: names.current.get(m.sender_id) ?? "New message", text: plain(m.body), work: false });
    } catch { /* looked for again shortly */ } finally { busy.current = false; }
  }, [userId, base, qc]);
  useEffect(() => {
    /* A signal also covers edits and deletes, so open lists refresh even when nothing is new. */
    const nudge = () => { chatChanged(); void look(); };
    const leave = joinInbox(userId, nudge), t = window.setInterval(() => { if (document.visibilityState === "visible") void look(); }, 20000);
    window.addEventListener("site99:chat-alert", nudge);
    return () => { leave(); window.clearInterval(t); window.removeEventListener("site99:chat-alert", nudge); };
  }, [userId, look]);
  useEffect(() => { if (!on) return; const t = window.setTimeout(() => setOn(null), on.work ? 10000 : 6000); return () => window.clearTimeout(t); }, [on]);
  if (!on) return null;
  return createPortal(
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center px-2.5 pt-[calc(0.6rem+env(safe-area-inset-top))]">
      <div key={on.id} onPointerDown={(e) => { start.current = e.clientY; }} onPointerUp={(e) => { if (start.current - e.clientY > 24) setOn(null); }} className="chat-drop glass pointer-events-auto flex w-full max-w-md touch-none items-center rounded-xl">
        <button type="button" onClick={() => { go(on.to); setOn(null); }} className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 text-left">
          {on.work ? <span className="hero-red grid h-11 w-11 shrink-0 place-items-center !rounded-lg"><Bell className="h-5 w-5" aria-hidden /></span> : <Face id={on.from} name={on.name} className="h-11 w-11" />}<span className="min-w-0"><span className="block truncate text-base font-bold text-ink">{on.name}</span><span className="line-clamp-2 break-words text-sm leading-snug text-ink">{on.text}</span></span>
        </button>
        <button type="button" aria-label="Close" onClick={() => setOn(null)} className="focus-ring mr-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-soft"><X className="h-5 w-5" aria-hidden /></button>
      </div>
    </div>, document.body);
}
