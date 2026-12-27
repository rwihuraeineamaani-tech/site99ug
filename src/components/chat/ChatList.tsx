import { useState } from "react";
import { Link } from "react-router-dom";
import { MailOpen, Pin, PinOff, Search, SquarePen, UserRound } from "lucide-react";
import { Face, Panel, useHold, usePageOf } from "@/components/chat/pieces";
import type { ChatThread } from "@/lib/chat";
import { emojiCount, listTime, plain, splitQuote } from "@/lib/chatText";
import { cn } from "@/lib/utils";

type Show = "all" | "unread" | "team" | "clients";
const words = (body: string, mine: boolean) => {
  const { text, quote } = splitQuote(body);
  const t = quote && emojiCount(text) === 1 ? `${text.trim()} to “${quote.text}”` : plain(body);
  return mine ? `You: ${t}` : t;
};

/** Every chat: pinned first, then the newest. */
export default function ChatList({ threads, me, base, open, pins, isStaff, onPin, onRead, onNew }: { threads: ChatThread[]; me: string; base: string; open: string | null; pins: string[]; isStaff: boolean; onPin: (id: string) => void; onRead: (id: string) => void; onNew: () => void }) {
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [menu, setMenu] = useState<ChatThread | null>(null);
  const pageOf = usePageOf(isStaff);
  const w = q.trim().toLowerCase();
  const hit = (t: ChatThread) => t.recent.find((m) => m.body.toLowerCase().includes(w));
  const list = threads.filter((t) => (show === "all" || (show === "unread" ? t.unread > 0 : (t.person.person_kind === "client") === (show === "clients"))) && (!w || `${t.person.display_name} ${t.person.subtitle}`.toLowerCase().includes(w) || !!hit(t)));
  const at = (t: ChatThread) => t.lastMessage?.created_at ?? t.updated_at;
  const sorted = [...list].sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)) || at(b).localeCompare(at(a)));
  const n = threads.filter((t) => t.unread).length;
  const chips: [Show, string][] = [["all", "All"], ["unread", n ? `Unread ${n}` : "Unread"], ...(isStaff ? [["team", "Team"], ["clients", "Clients"]] as [Show, string][] : [])];
  const act = "focus-ring flex min-h-[52px] w-full items-center gap-3.5 rounded-md px-1 text-left text-base font-semibold text-ink";
  return (
    <div className="flex min-h-0 flex-col md:h-full">
      <div className="shrink-0 md:p-3 md:pb-0">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names and messages" aria-label="Search chats" className="field min-h-12 w-full !pl-10 text-base md:min-h-11" /></label>
          <button type="button" onClick={onNew} aria-label="New chat" className="btn-red focus-ring grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-signal !text-white md:h-11 md:w-11"><SquarePen className="h-5 w-5" aria-hidden /></button>
        </div>
        <div role="group" aria-label="Show" className="no-scrollbar -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 pb-2.5 md:mx-0 md:px-0">{chips.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={cn("focus-ring min-h-10 shrink-0 rounded-lg px-3.5 text-sm font-bold", show === k ? "hero-ink" : "bg-paper-sunken text-ink")}>{l}</button>)}</div>
      </div>
      {sorted.length ? (
        <ul className="max-md:pane max-md:overflow-hidden max-md:rounded-xl max-md:px-3.5 max-md:divide-y max-md:divide-rule md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain md:px-2 md:pb-2">
          {sorted.map((t) => <Row key={t.id} t={t} me={me} page={pageOf(t.person)} to={`${base}/${t.id}`} on={t.id === open} pinned={pins.includes(t.id)} found={w ? hit(t)?.body : undefined} onHold={() => setMenu(t)} />)}
        </ul>
      ) : <p className="px-4 py-10 text-center text-base text-ink-soft">{threads.length ? (w ? "No chat has those words." : "Nothing here.") : "No chats yet. Press the red button to start one."}</p>}
      <Panel title={menu?.person.display_name ?? ""} sub={menu?.person.subtitle} open={!!menu} onClose={() => setMenu(null)}>
        {menu && <div className="divide-y divide-rule">
          <button type="button" className={act} onClick={() => { onPin(menu.id); setMenu(null); }}>{pins.includes(menu.id) ? <PinOff className="h-5 w-5" aria-hidden /> : <Pin className="h-5 w-5" aria-hidden />}{pins.includes(menu.id) ? "Unpin" : "Pin to the top"}</button>
          {menu.unread > 0 && <button type="button" className={act} onClick={() => { onRead(menu.id); setMenu(null); }}><MailOpen className="h-5 w-5" aria-hidden />Mark as read</button>}
          {pageOf(menu.person) && <Link to={pageOf(menu.person) as string} className={act}><UserRound className="h-5 w-5" aria-hidden />{menu.person.person_kind === "client" ? "Open the client record" : "Open their profile"}</Link>}
        </div>}
      </Panel>
    </div>
  );
}

function Row({ t, me, to, page, on, pinned, found, onHold }: { t: ChatThread; me: string; to: string; page: string | null; on: boolean; pinned: boolean; found?: string; onHold: () => void }) {
  const hold = useHold(onHold), last = t.lastMessage, client = t.person.person_kind === "client";
  return (
    <li {...hold} className={cn("flex select-none items-center gap-3 rounded-lg [-webkit-touch-callout:none] md:pl-2.5", on ? "md:bg-paper-sunken" : "md:hover:bg-paper-sunken/60")}>
      {page ? <Link to={page} draggable={false} aria-label={`${t.person.display_name}, ${client ? "client record" : "profile"}`} className="round focus-ring shrink-0 rounded-full"><Face id={t.person.user_id} name={t.person.display_name} /></Link> : <Face id={t.person.user_id} name={t.person.display_name} />}
      <Link to={to} draggable={false} aria-current={on || undefined} className="focus-ring flex min-h-[78px] min-w-0 flex-1 items-center rounded-lg py-2.5 md:pr-2.5">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate text-base font-bold text-ink">{t.person.display_name}</span>{last && <span className={cn("shrink-0 text-[13px]", t.unread ? "font-bold text-signal" : "text-ink-soft")}>{listTime(last.created_at)}</span>}</span>
          <span className="mt-0.5 flex items-start gap-2">
            <span className={cn("line-clamp-2 min-w-0 flex-1 break-words text-sm leading-snug", t.unread ? "font-semibold text-ink" : "text-ink-soft")}>{client && <b className="mr-1.5 text-ink">Client</b>}{found ? plain(found) : last ? words(last.body, last.sender_id === me) : "Say hello"}</span>
            {pinned && <Pin className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" aria-label="Pinned" />}
            {t.unread > 0 && <span className="tiny num grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-full bg-signal px-1.5 text-xs font-bold text-white" aria-label={`${t.unread} unread`}>{t.unread > 99 ? "99+" : t.unread}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}
