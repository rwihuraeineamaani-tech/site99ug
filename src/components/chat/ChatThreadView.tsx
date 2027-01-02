import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ChevronLeft, Copy, Info, ListTodo, MoreHorizontal, Pencil, Pin, PinOff, Reply, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import Composer, { type ComposerHandle } from "@/components/chat/Composer";
import { FileRow, MessageFiles } from "@/components/chat/files";
import { useCanShareFiles } from "@/hooks/useCanShareFiles";
import { dropFiles, fileLine, filesOf, onlyFiles, plan, putFile } from "@/lib/chatFiles";
import { Face, ItemCard, Panel, useHold, usePageOf } from "@/components/chat/pieces";
import { QUICK } from "@/components/chat/emoji";
import { deleteChatMessage, editChatMessage, loadSeenAt, loadThreadMessages, markChatRead, sendChatMessage, type ChatMessage, type ChatThread } from "@/lib/chat";
import { chatChanged, joinTyping, onChatChanged, pingInbox } from "@/lib/chatLive";
import { clock, dayOf, dayTitle, emojiCount, foldReactions, parts, plain, snippet, splitQuote, together, withQuote, type Linkable, type Part, type Quote } from "@/lib/chatText";
import { addPersonalTodo } from "@/lib/personalTodos";
import { cn } from "@/lib/utils";

type Local = ChatMessage & { state?: "sending" | "failed"; raw?: File[] };
const STEP = 200;

/** The space that is really free on a phone, with the keyboard open or shut. */
function useFreeHeight(on: boolean) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!on || !v) return setBox(null);
    const read = () => setBox({ top: Math.max(0, v.offsetTop), height: v.height });
    read();
    v.addEventListener("resize", read); v.addEventListener("scroll", read);
    const root = document.documentElement, was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { v.removeEventListener("resize", read); v.removeEventListener("scroll", read); root.style.overflow = was; };
  }, [on]);
  return box;
}

function Words({ list, mine }: { list: Part[]; mine: boolean }) {
  return <>{list.map((p, i) => "url" in p ? <a key={i} href={p.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{p.url.replace(/^https?:\/\/(www\.)?/, "")}</a>
    : "item" in p ? (p.item.to ? <Link key={i} to={p.item.to} className={cn("font-bold", mine ? "underline decoration-white/50 underline-offset-2" : "text-signal")}>@{p.item.title}</Link> : <b key={i} className={mine ? undefined : "text-signal"}>@{p.item.title}</b>)
    : <span key={i}>{p.text}</span>)}</>;
}

export default function ChatThreadView({ thread, me, myName, items, all, note, isStaff, canPaper, phone, pinned, onPin, onBack }: { thread: ChatThread; me: string; myName: string; items: Linkable[]; all: Linkable[]; note?: string; isStaff: boolean; canPaper: boolean; phone: boolean; pinned: boolean; onPin: () => void; onBack: () => void }) {
  const { id, person } = thread;
  const [saved, setSaved] = useState<ChatMessage[] | null>(null);
  const [local, setLocal] = useState<Local[]>([]);
  const [max, setMax] = useState(STEP);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [menu, setMenu] = useState<Local | null>(null);
  const [sure, setSure] = useState(false);
  const [info, setInfo] = useState(false);
  const [below, setBelow] = useState(0);
  const [away, setAway] = useState(false);
  const canFile = useCanShareFiles(), [over, setOver] = useState(false);
  const free = useFreeHeight(phone);
  const list = useRef<HTMLDivElement>(null), composer = useRef<ComposerHandle>(null), bottom = useRef(true), opened = useRef(false), count = useRef(0), grow = useRef<number | null>(null);
  const channel = useRef<ReturnType<typeof joinTyping> | null>(null), typeTimer = useRef<number>();
  /** Where "New" goes: what was unread when the chat was opened. */
  const [freshFrom] = useState(() => (thread.unread ? [...thread.recent].filter((m) => m.sender_id !== me).slice(0, thread.unread).pop()?.id ?? null : null));
  /* An answer carries the real name, because "You" would mean someone else to the reader. */
  const nameOf = (u: string) => (u === me ? myName : person.display_name);

  const read = useCallback(async () => {
    try {
      const [rows, seen] = await Promise.all([loadThreadMessages(id, max), loadSeenAt(id, me)]);
      setSaved(rows); setSeenAt(seen); setError(false);
      setLocal((l) => l.filter((x) => !rows.some((r) => r.id === x.id)));
      const last = [...rows].reverse().find((m) => m.sender_id !== me);
      if (last && document.visibilityState === "visible" && last.created_at !== marked.current) { marked.current = last.created_at; await markChatRead(id, me); chatChanged(); }
    } catch { setError(true); }
  }, [id, me, max]);
  const marked = useRef("");
  useEffect(() => {
    void read();
    const look = () => { if (document.visibilityState === "visible") void read(); };
    const t = window.setInterval(look, 4000), off = onChatChanged(look);
    document.addEventListener("visibilitychange", look);
    return () => { window.clearInterval(t); off(); document.removeEventListener("visibilitychange", look); };
  }, [read]);
  useEffect(() => {
    channel.current = joinTyping(id, me, () => { setTyping(true); window.clearTimeout(typeTimer.current); typeTimer.current = window.setTimeout(() => setTyping(false), 4000); });
    return () => { channel.current?.leave(); window.clearTimeout(typeTimer.current); };
  }, [id, me]);

  const { shown, on } = useMemo(() => foldReactions<Local>([...(saved ?? []), ...local], me), [saved, local, me]);
  const lastMine = [...shown].reverse().find((m) => m.sender_id === me && !m.state);
  const hasSeen = !!lastMine && !!seenAt && seenAt >= lastMine.created_at;

  const days = useMemo(() => {
    const out: [string, number, number][] = [];
    shown.forEach((m, i) => { const d = dayOf(m.created_at), l = out[out.length - 1]; if (l?.[0] === d) l[2] = i + 1; else out.push([d, i, i + 1]); });
    return out;
  }, [shown]);

  /* Scrolling: open on what is new, stay at the bottom when you are there, never move when you are reading older ones. */
  const toEnd = (smooth = false) => { const l = list.current; if (l) l.scrollTo({ top: l.scrollHeight, behavior: smooth ? "smooth" : "auto" }); };
  useLayoutEffect(() => {
    const l = list.current;
    if (!l || !saved) return;
    if (grow.current !== null) { l.scrollTop = l.scrollHeight - grow.current; grow.current = null; }
    else if (!opened.current) { opened.current = true; const mark = l.querySelector<HTMLElement>("[data-new]"); if (mark) l.scrollTop += mark.getBoundingClientRect().top - l.getBoundingClientRect().top - 60; else toEnd(); }
    else if (bottom.current) toEnd();
    else if (shown.length > count.current) { const more = shown.slice(count.current).filter((m) => m.sender_id !== me).length; setBelow((n) => n + more); }
    count.current = shown.length;
  }, [saved, shown, me]);
  useLayoutEffect(() => { if (bottom.current) toEnd(); }, [free?.height, quote, typing]);
  useEffect(() => { const l = list.current; if (!l || typeof ResizeObserver === "undefined") return; const o = new ResizeObserver(() => { if (bottom.current && opened.current) toEnd(); }); o.observe(l); return () => o.disconnect(); }, []);
  const scrolled = () => { const l = list.current; if (!l) return; bottom.current = l.scrollHeight - l.scrollTop - l.clientHeight < 60; setAway(!bottom.current && l.scrollHeight - l.scrollTop - l.clientHeight > 300); if (bottom.current) setBelow(0); };

  const push = async (m: Local) => {
    bottom.current = true;
    setLocal((l) => [...l.filter((x) => x.id !== m.id), { ...m, state: "sending" }]);
    try { const fs = filesOf(m); await Promise.all(fs.map((f, i) => (m.raw?.[i] ? putFile(m.raw[i], f) : undefined))); await sendChatMessage(id, me, m.body, m.id, fs); setLocal((l) => l.map((x) => (x.id === m.id ? { ...x, state: undefined } : x))); void pingInbox(person.user_id); await read(); chatChanged(); }
    catch { setLocal((l) => l.map((x) => (x.id === m.id ? { ...x, state: "failed" } : x))); }
  };
  const fresh = (body: string): Local => ({ id: crypto.randomUUID(), thread_id: id, sender_id: me, body, created_at: new Date().toISOString(), edited_at: null });
  const send = async (text: string, raw: File[] = []) => {
    if (editing) {
      const old = editing, body = withQuote(text, splitQuote(old.body).quote);
      setEditing(null);
      setSaved((s) => s?.map((m) => (m.id === old.id ? { ...m, body, edited_at: new Date().toISOString() } : m)) ?? s);
      try { await editChatMessage(old.id, body); void pingInbox(person.user_id); } catch (e) { toast.error((e as Error).message); }
      return void read();
    }
    const q = quote; setQuote(null);
    const files = raw.map((f) => plan(id, f));
    await push({ ...fresh(withQuote(text || fileLine(files), q)), ...(files.length ? { files, raw } : {}) });
  };
  const remove = async (m: Local) => {
    setMenu(null);
    if (m.state === "failed") { void dropFiles(filesOf(m)).catch(() => undefined); return setLocal((l) => l.filter((x) => x.id !== m.id)); }
    setSaved((s) => s?.filter((x) => x.id !== m.id) ?? s);
    try { await deleteChatMessage(m.id); void dropFiles(filesOf(m)).catch(() => undefined); void pingInbox(person.user_id); chatChanged(); } catch (e) { toast.error((e as Error).message); }
    void read();
  };
  const react = (m: Local, e: string) => {
    setMenu(null);
    const mine = on.get(m.id)?.find((r) => r.emoji === e)?.mine;
    if (mine) { setSaved((s) => s?.filter((x) => x.id !== mine) ?? s); deleteChatMessage(mine).then(() => { void pingInbox(person.user_id); void read(); }).catch((x) => toast.error((x as Error).message)); }
    else void push(fresh(withQuote(e, { name: nameOf(m.sender_id), text: m.body })));
  };
  const copy = async (m: Local) => { setMenu(null); try { await navigator.clipboard.writeText(splitQuote(m.body).text); toast.success("Copied."); } catch { toast.error("This browser does not allow copying here."); } };
  const todo = async (m: Local) => { setMenu(null); try { await addPersonalTodo({ title: plain(m.body).slice(0, 140), note: `From your chat with ${person.display_name}`, due_date: null, due_time: null, remind_minutes: null, repeat: "none", repeat_dom: null }); toast.success("Added to your to-dos."); } catch { toast.error("That could not be added. Try again."); } };

  const known = useMemo(() => [...all, ...items.filter((i) => !all.includes(i))], [all, items]);
  const shared = useMemo(() => { const seen = new Map<string, Linkable>(); [...shown].reverse().forEach((m) => parts(splitQuote(m.body).text, known).forEach((p) => { if ("item" in p && p.item.kind !== "person") seen.set(p.item.id, p.item); })); return [...seen.values()]; }, [shown, known]);
  const papers = useMemo(() => [...shown].reverse().flatMap((m) => (m.state ? [] : filesOf(m))), [shown]);
  const page = usePageOf(isStaff)(person);
  const act = "focus-ring flex min-h-[52px] w-full items-center gap-3.5 rounded-md px-1 text-left text-base font-semibold text-ink";
  const icon = "focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink";

  return (
    <section aria-label={`Chat with ${person.display_name}`} className={cn("chat-screen flex min-h-0 flex-col overflow-hidden", phone ? "fixed inset-x-0 z-[45]" : "h-full")} style={phone ? { top: free?.top ?? 0, height: free?.height ?? "100dvh" } : undefined}>
      <header className="chat-bar z-10 flex shrink-0 items-center gap-2 px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] md:px-4 md:py-2.5">
        {phone && <button type="button" onClick={onBack} aria-label="Back to chats" className={cn(icon, "text-signal")}><ChevronLeft className="h-7 w-7" aria-hidden /></button>}
        <Top to={page} onPress={() => setInfo(true)}>
          <Face id={person.user_id} name={person.display_name} className="h-10 w-10 text-[13px]" />
          <span className="min-w-0"><span className="block truncate text-[17px] font-extrabold leading-tight tracking-tight text-ink">{person.display_name}</span><span className={cn("block truncate text-sm leading-snug", typing ? "font-semibold text-signal" : "text-ink-soft")} aria-live="polite">{typing ? "Typing" : person.person_kind === "client" ? `Client, ${person.subtitle}` : person.subtitle}</span></span>
        </Top>
        <button type="button" onClick={() => setInfo(true)} aria-label="About this chat" className={icon}><Info className="h-[22px] w-[22px]" aria-hidden /></button>
      </header>

      <div className="relative min-h-0 flex-1" onDragOver={(e) => { if (canFile && !editing && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }} onDrop={(e) => { setOver(false); if (!canFile || !e.dataTransfer.files.length) return; e.preventDefault(); composer.current?.add([...e.dataTransfer.files]); }}>
        {over && <div className="pointer-events-none absolute inset-3 z-[4] grid place-items-center rounded-xl border-2 border-dashed border-signal bg-paper-raised/90 text-lg font-extrabold">Drop to add to your message</div>}
        <div ref={list} onScroll={scrolled} tabIndex={0} role="log" aria-label="Messages" className="h-full overflow-y-auto overscroll-contain px-3 pb-2 outline-none md:px-5">
          <div className="flex min-h-full flex-col justify-end">
            {!saved ? <p className="m-auto text-base text-ink-soft">{error ? "This chat could not load. Check your internet." : "Loading"}</p> : !shown.length ? (
              <div className="m-auto max-w-xs py-10 text-center"><Face id={person.user_id} name={person.display_name} className="mx-auto h-16 w-16 text-xl" /><p className="mt-3 text-lg font-extrabold tracking-tight">Say hello to {person.display_name.split(" ")[0]}</p><p className="mt-1 text-[15px] text-ink-soft">Type @ to point to a client, a post or a shoot.</p></div>
            ) : <>
              {saved.length >= max && <button type="button" onClick={() => { const l = list.current; grow.current = l ? l.scrollHeight - l.scrollTop : null; setMax((n) => n + STEP); }} className="focus-ring mx-auto my-2 min-h-11 rounded-lg px-4 text-[15px] font-bold text-signal">Show earlier messages</button>}
              {days.map(([d, from, to]) => (
                <div key={d} className="flex flex-col">
                  <div className="chat-day sticky top-1.5 z-[2] my-2.5 self-center rounded-md px-2.5 py-1 text-[13px] font-semibold text-ink-soft">{dayTitle(shown[from].created_at)}</div>
                  {shown.slice(from, to).map((m, k) => {
                    const i = from + k, prev = k ? shown[i - 1] : undefined, next = shown[i + 1], isNew = m.id === freshFrom;
                    return (
                      <Fragment key={m.id}>
                        {isNew && <div data-new className="my-2 flex items-center gap-3 text-[13px] font-bold text-signal"><span className="h-px flex-1 bg-signal/40" />New<span className="h-px flex-1 bg-signal/40" /></div>}
                        <Bubble m={m} mine={m.sender_id === me} first={isNew || !together(prev, m)} last={!together(m, next) || next?.id === freshFrom} reactions={on.get(m.id)} known={known} phone={phone}
                          myName={myName} foot={m.state === "sending" ? "Sending" : m.id === lastMine?.id ? (hasSeen ? "Seen" : "Sent") : null}
                          onMenu={() => { setSure(false); setMenu(m); }} onReact={(e) => react(m, e)} onRetry={() => void push(m)} />
                      </Fragment>
                    );
                  })}
                </div>
              ))}
              {typing && <div className="bubble bubble-in bubble-tail-in mt-2 flex w-fit gap-1.5 self-start px-4 py-3.5" aria-hidden>{[0, 1, 2].map((d) => <span key={d} className="round h-2 w-2 animate-pulse rounded-full bg-ink-faint" style={{ animationDelay: `${d * 180}ms` }} />)}</div>}
            </>}
          </div>
        </div>
        {(away || below > 0) && <button type="button" onClick={() => { setBelow(0); toEnd(true); }} className="glass round focus-ring absolute bottom-3 right-3 z-[3] inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink">{below > 0 && <span className="text-signal">{below} new</span>}<ArrowDown className="h-5 w-5" aria-hidden /><span className="sr-only">Go to the newest message</span></button>}
      </div>
      {error && saved && <p role="status" className="shrink-0 bg-signal px-4 py-1.5 text-center text-sm font-semibold text-white">No connection. Trying again.</p>}
      <Composer key={id} ref={composer} threadId={id} phone={phone} items={items} note={note} quote={quote && { name: quote.name === myName ? "yourself" : quote.name, text: snippet(quote.text) }} editing={!!editing} onCancel={() => { setQuote(null); setEditing(null); }} person={person} canFile={canFile} canPaper={canPaper} onSend={(t, f) => void send(t, f)} onTyping={() => channel.current?.typing()} />

      <Panel title={menu && menu.sender_id === me ? "Your message" : "Message"} sub={menu ? snippet(menu.body) : ""} open={!!menu} onClose={() => setMenu(null)}>
        {menu && <>
          {!menu.state && <div className="mb-2 flex justify-between gap-1 rounded-xl bg-paper-sunken p-1.5">{QUICK.map((e) => <button key={e} type="button" aria-label={`React with ${e}`} aria-pressed={!!on.get(menu.id)?.find((r) => r.emoji === e)?.mine} onClick={() => react(menu, e)} className={cn("focus-ring grid h-12 flex-1 place-items-center rounded-lg text-[27px]", on.get(menu.id)?.find((r) => r.emoji === e)?.mine && "bg-signal/15")}>{e}</button>)}</div>}
          <div className="divide-y divide-rule">
            {!menu.state && <button type="button" className={act} onClick={() => { setEditing(null); setQuote({ name: nameOf(menu.sender_id), text: menu.body }); setMenu(null); window.setTimeout(() => composer.current?.focus(), 250); }}><Reply className="h-5 w-5" aria-hidden />Answer</button>}
            {!onlyFiles(splitQuote(menu.body).text, filesOf(menu)) && <button type="button" className={act} onClick={() => void copy(menu)}><Copy className="h-5 w-5" aria-hidden />Copy</button>}
            {isStaff && !menu.state && <button type="button" className={act} onClick={() => void todo(menu)}><ListTodo className="h-5 w-5" aria-hidden />Add to my to-dos</button>}
            {menu.sender_id === me && !menu.state && !onlyFiles(splitQuote(menu.body).text, filesOf(menu)) && <button type="button" className={act} onClick={() => { const m = menu; setQuote(null); setEditing(m); setMenu(null); window.setTimeout(() => composer.current?.fill(splitQuote(m.body).text), 250); }}><Pencil className="h-5 w-5" aria-hidden />Change</button>}
            {menu.sender_id === me && <button type="button" className={cn(act, "text-signal")} onClick={() => (sure || menu.state === "failed" ? void remove(menu) : setSure(true))}><Trash2 className="h-5 w-5" aria-hidden />{sure ? "Press again to delete for both of you" : "Delete"}</button>}
          </div>
        </>}
      </Panel>

      <Panel title={person.display_name} sub={person.person_kind === "client" ? `Client, ${person.subtitle}` : person.subtitle} open={info} onClose={() => setInfo(false)}>
        <div className="divide-y divide-rule">
          <button type="button" className={act} onClick={onPin}>{pinned ? <PinOff className="h-5 w-5" aria-hidden /> : <Pin className="h-5 w-5" aria-hidden />}{pinned ? "Unpin this chat" : "Pin to the top of my list"}</button>
          {page && <Link to={page} className={act}><UserRound className="h-5 w-5" aria-hidden />{person.person_kind === "client" ? "Open the client record" : "Open their profile"}</Link>}
        </div>
        {papers.length > 0 && <><h3 className="mb-2 mt-5 text-lg font-extrabold tracking-tight">Files</h3><div className="grid gap-2">{papers.slice(0, 40).map((f) => <FileRow key={f.path} f={f} />)}</div></>}
        <h3 className="mb-2 mt-5 text-lg font-extrabold tracking-tight">Mentioned here</h3>
        {shared.length ? <div className="grid gap-2">{shared.slice(0, 30).map((i) => <ItemCard key={i.id} item={i} />)}</div> : <p className="text-[15px] text-ink-soft">Clients, posts and shoots named with @ in this chat show here.</p>}
      </Panel>
    </section>
  );
}

/** The name at the top opens their profile. A client has no profile to open, so for them it says more about the chat. */
const Top = ({ to, onPress, children }: { to: string | null; onPress: () => void; children: ReactNode }) => { const c = "focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"; return to ? <Link to={to} className={c}>{children}</Link> : <button type="button" onClick={onPress} className={c}>{children}</button>; };

function Bubble({ m, mine, first, last, reactions, known, phone, myName, foot, onMenu, onReact, onRetry }: { m: Local; mine: boolean; first: boolean; last: boolean; reactions?: { emoji: string; ids: string[]; mine: string | null }[]; known: Linkable[]; phone: boolean; myName: string; foot: string | null; onMenu: () => void; onReact: (e: string) => void; onRetry: () => void }) {
  const hold = useHold(onMenu);
  const { text, quote } = splitQuote(m.body), files = filesOf(m), bare = onlyFiles(text, files), emojis = emojiCount(text), big = !quote && emojis > 0 && emojis <= 3;
  const list = useMemo(() => parts(text, known), [text, known]);
  const cards = [...new Map(list.flatMap((p) => ("item" in p && p.item.kind !== "person" ? [[p.item.id, p.item] as const] : []))).values()].slice(0, 2);
  return (
    <div className={cn("group flex max-w-full flex-col", mine ? "items-end" : "items-start", first ? "mt-2.5" : "mt-[3px]")}>
      <div className={cn("flex max-w-[82%] items-center gap-1 md:max-w-[70%]", mine && "flex-row-reverse")}>
        <div {...hold} className={cn("flex min-w-0 flex-col gap-1.5", mine ? "items-end" : "items-start")}>
        {files.length > 0 && <MessageFiles files={files} local={m.raw} mine={mine} />}
        {!(bare && !quote) && <div className={cn("relative min-w-0 select-none md:select-text", big ? "px-1 text-[44px] leading-tight" : cn("bubble px-3.5 py-2 text-base leading-[1.35]", mine ? "bubble-out" : "bubble-in", last && (mine ? "bubble-tail-out" : "bubble-tail-in")), m.state === "failed" && "opacity-70")}>
          {quote && <span className={cn("mb-1.5 block rounded-md border-l-[3px] px-2.5 py-1 text-sm leading-snug", mine ? "border-white/70 bg-black/15" : "border-signal bg-paper-sunken")}><b className="block">{quote.name === myName ? "You" : quote.name}</b><span className="line-clamp-2">{quote.text}</span></span>}
          {!bare && <span className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]"><Words list={list} mine={mine} /></span>}
        </div>}
        </div>
        {!phone && <button type="button" aria-label="Message options" onClick={onMenu} className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-soft opacity-0 hover:bg-paper-sunken focus-visible:opacity-100 group-hover:opacity-100"><MoreHorizontal className="h-5 w-5" aria-hidden /></button>}
      </div>
      {!!reactions?.length && <div className="z-[1] -mt-1.5 flex gap-1 px-2">{reactions.map((r) => <button key={r.emoji} type="button" onClick={() => onReact(r.emoji)} aria-label={`${r.emoji} ${r.ids.length}${r.mine ? ", yours. Press to take it back" : ""}`} className={cn("round chat-react focus-ring inline-flex h-8 items-center gap-1 rounded-full px-2 text-[17px] leading-none", r.mine && "ring-1 ring-signal")}>{r.emoji}{r.ids.length > 1 && <span className="num text-[13px] font-bold">{r.ids.length}</span>}</button>)}</div>}
      {cards.length > 0 && <div className="mt-1.5 grid w-[82%] gap-1.5 md:max-w-sm">{cards.map((i) => <ItemCard key={i.id} item={i} />)}</div>}
      {m.state === "failed" ? <button type="button" onClick={onRetry} className="focus-ring mt-0.5 min-h-9 rounded-md px-1 text-sm font-bold text-signal">Not sent. Press to try again</button>
        : (last || foot) && <span className="num mt-1 px-1 text-[13px] leading-none text-ink-soft">{[m.edited_at ? "Changed" : null, foot === "Sending" ? "Sending" : clock(m.created_at), foot && foot !== "Sending" ? foot : null].filter(Boolean).join(", ")}</span>}
    </div>
  );
}
