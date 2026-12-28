import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MessageCircle, Search } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";
import ChatList from "@/components/chat/ChatList";
import ChatThreadView from "@/components/chat/ChatThreadView";
import { Face, Panel } from "@/components/chat/pieces";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMyRoles } from "@/hooks/useMyRoles";
import { loadChatPeople, loadChatThreads, markChatRead, openDirectChat, type ChatPerson, type ChatThread } from "@/lib/chat";
import { chatChanged, onChatChanged } from "@/lib/chatLive";
import { loadLinkables, peopleLinks, pickable } from "@/lib/chatLinks";
import type { Linkable } from "@/lib/chatText";

const PINS = "site99:chat-pins";
const readPins = (): string[] => { try { const v = JSON.parse(localStorage.getItem(PINS) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

export default function ChatPage() {
  const { threadId } = useParams();
  const navigate = useNavigate();
  const phone = useIsMobile();
  const { userId, isClient, isStaff, has, canSeeFinance, displayName, email } = useMyRoles();
  const base = isClient && !isStaff ? "/portal/chat" : has("resident") && !isStaff ? "/residents/chat" : "/app/chat";
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [things, setThings] = useState<Linkable[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [pins, setPins] = useState(readPins);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    if (!userId) return;
    try { setThreads(await loadChatThreads(userId)); setState("ready"); } catch { setState((s) => (s === "ready" ? s : "failed")); }
  }, [userId]);
  useEffect(() => {
    void load();
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 20000), off = onChatChanged(() => void load());
    return () => { window.clearInterval(t); off(); };
  }, [load]);
  useEffect(() => { if (userId) loadChatPeople().then(setPeople).catch(() => undefined); }, [userId]);
  useEffect(() => { if (userId) loadLinkables(isStaff).then(setThings).catch(() => undefined); }, [userId, isStaff]);

  const thread = threads.find((t) => t.id === threadId) ?? null;
  const all = useMemo(() => (isStaff ? [...things, ...peopleLinks(people)] : things), [things, people, isStaff]);
  const items = useMemo(() => (thread ? pickable(all, thread.person, isStaff) : []), [all, thread, isStaff]);
  const pin = (id: string) => setPins((p) => { const n = p.includes(id) ? p.filter((x) => x !== id) : [id, ...p]; try { localStorage.setItem(PINS, JSON.stringify(n)); } catch { /* kept until the app closes */ } return n; });
  const start = async (p: ChatPerson) => {
    try { const id = await openDirectChat(p.user_id); setPicking(false); setSearch(""); await load(); navigate(`${base}/${id}`); } catch (e) { toast.error((e as Error).message); }
  };
  const found = people.filter((p) => `${p.display_name} ${p.subtitle}`.toLowerCase().includes(search.trim().toLowerCase()));

  const list = <ChatList threads={threads} me={userId ?? ""} base={base} open={threadId ?? null} pins={pins} isStaff={isStaff} onPin={pin} onRead={(id) => { if (userId) markChatRead(id, userId).then(chatChanged).catch(() => undefined); }} onNew={() => setPicking(true)} />;
  const chat = thread && userId ? <ChatThreadView key={thread.id} thread={thread} me={userId} myName={displayName || email || "Me"} items={items} all={all} isStaff={isStaff} canPaper={isStaff && (canSeeFinance || has("admin", "founder", "managing_director", "legal", "sales_head", "operations_manager"))} phone={phone} pinned={pins.includes(thread.id)} onPin={() => pin(thread.id)} onBack={() => navigate(base)}
    note={isStaff && thread.person.person_kind === "client" ? `Only work for ${thread.person.display_name} shows here, because this is a client chat.` : undefined} /> : null;
  const wait = <p className="py-10 text-center text-base text-ink-soft">{state === "failed" ? "Your chats could not load. Check your internet." : "Loading"}</p>;

  return (
    <AppShell eyebrow="Chat">
      <Seo title="Chat · Site 99" description="Private conversations with the Site 99 team and clients." path="/app/chat" noindex />
      {phone ? (state !== "ready" ? wait : threadId ? chat ?? <p className="py-10 text-center text-base text-ink-soft">That chat could not be found.</p> : list) : (
        <>
          <PageHeader eyebrow="Chat" title="Chat." />
          <div className="surface grid h-[calc(100dvh-11.5rem)] min-h-[460px] grid-cols-[minmax(270px,340px)_minmax(0,1fr)] overflow-hidden !p-0">
            <aside aria-label="Chats" className="min-h-0 border-r border-rule">{state === "ready" ? list : wait}</aside>
            <div className="min-h-0 min-w-0">{chat ?? <div className="grid h-full place-content-center justify-items-center px-6 text-center"><MessageCircle className="h-9 w-9 text-ink-faint" aria-hidden /><p className="mt-3 text-lg font-extrabold tracking-tight">Choose a chat</p><p className="mt-1 text-[15px] text-ink-soft">Pick a person on the left, or start a new chat.</p></div>}</div>
          </div>
        </>
      )}
      <Panel title="New chat" sub="Pick a person" open={picking} onClose={() => { setPicking(false); setSearch(""); }}>
        <label className="relative block"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" aria-hidden /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people" aria-label="Search people" className="field min-h-12 w-full !pl-10 text-base" /></label>
        <div className="mt-2 h-[min(26rem,52vh)] overflow-y-auto overscroll-contain">
          {(["staff", "client"] as const).map((k) => { const l = found.filter((p) => p.person_kind === k); return l.length ? (
            <section key={k}><h3 className="py-2 text-sm font-bold text-ink-soft">{k === "staff" ? "Team" : "Clients"}</h3><ul className="divide-y divide-rule">{l.map((p) => <li key={p.user_id}><button type="button" onClick={() => void start(p)} className="focus-ring flex min-h-[60px] w-full items-center gap-3 rounded-md py-2 text-left"><Face id={p.user_id} name={p.display_name} className="h-11 w-11" /><span className="min-w-0"><span className="block truncate text-base font-bold text-ink">{p.display_name}</span><span className="block truncate text-sm text-ink-soft">{p.subtitle}</span></span></button></li>)}</ul></section>
          ) : null; })}
          {!found.length && <p className="py-8 text-center text-base text-ink-soft">No one by that name.</p>}
        </div>
      </Panel>
    </AppShell>
  );
}
