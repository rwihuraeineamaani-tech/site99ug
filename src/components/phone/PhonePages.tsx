import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, ChevronRight, Plus, SlidersHorizontal } from "lucide-react";
import Scene from "@/components/phone/Scene";
import { PhoneChips, PhoneEmpty, PhoneHeading } from "@/components/phone/kit";
import { StatusChip, type StateTone } from "@/components/system/StatusChip";
import { useShellTitle } from "@/components/system/shellTitle";
import type { CalendarEntry } from "@/lib/calendarFeed";
import type { PersonKpi } from "@/lib/kpiPay";
import type { ChatMessage, ChatThread } from "@/lib/chat";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/** Phone layouts of the pages the team opens most. They show what the page already loaded and send taps back to it. */

/** Puts a name in the phone header from inside a page. */
export function ShellName({ name }: { name: string }) { useShellTitle(name); return null; }

const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
export const shortDay = (iso?: string | null) => (iso ? day(iso, { day: "numeric", month: "short" }) : "No date yet");

export function DateTile({ date }: { date?: string | null }) {
  return (
    <span className="hero-ink grid h-[52px] w-[52px] shrink-0 place-items-center content-center !rounded-lg text-center !shadow-none">
      {date ? <><span className="tiny block text-xs font-semibold leading-none">{day(date, { month: "short" })}</span><span className="num mt-1 block text-lg font-extrabold leading-none">{Number(date.slice(8, 10))}</span></> : <span className="tiny text-xs font-semibold leading-tight">No<br />date</span>}
    </span>
  );
}

export const Pane = ({ children, className }: { children: ReactNode; className?: string }) => <ul className={cn("pane divide-y divide-rule overflow-hidden rounded-xl px-3.5", className)}>{children}</ul>;

/** One row: a picture or date, a name, a line under it, a tag, and where it goes. */
export function ItemRow({ lead, title, sub, late, tags, value, to, onClick }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; late?: boolean; tags?: { value: string; tone?: StateTone }[]; value?: ReactNode; to?: string; onClick?: () => void }) {
  const inner = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-base font-bold leading-snug text-ink">{title}</span>
        {sub && <span className={cn("mt-0.5 line-clamp-2 break-words text-sm leading-snug", late ? "font-semibold text-signal" : "text-ink-soft")}>{sub}</span>}
        {!!tags?.length && <span className="mt-1.5 flex flex-wrap gap-1.5">{tags.map((t) => <StatusChip key={t.value} value={t.value} tone={t.tone ?? "neutral"} />)}</span>}
      </span>
      {value != null && value !== "" && <span className="num shrink-0 text-right text-base font-bold text-ink">{value}</span>}
      {(to || onClick) && <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />}
    </>
  );
  const look = "focus-ring flex min-h-[68px] w-full items-center gap-3 rounded-md py-3 text-left";
  return <li>{to ? <Link to={to} className={look}>{inner}</Link> : onClick ? <button type="button" onClick={onClick} className={look}>{inner}</button> : <div className={look}>{inner}</div>}</li>;
}

const Bar = ({ pct, done }: { pct: number; done?: boolean }) => <span className="mt-2 block h-2 overflow-hidden rounded-full bg-paper-sunken"><span className={cn("block h-full rounded-full", done ? "bg-acc-teal" : "bg-signal")} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></span>;

/** Fields that matter now and then: open on a computer, one tap away on a phone. */
export function FoldOnPhone({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
  const phone = useIsMobile();
  if (!phone) return <>{children}</>;
  return <details open={open || undefined} className="group mt-1"><summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between rounded-md text-[15px] font-bold text-signal [&::-webkit-details-marker]:hidden">{label}<ChevronRight className="h-5 w-5 transition-transform group-open:rotate-90" aria-hidden /></summary>{children}</details>;
}

/** A form that adds something. Computers show it. Phones show one button, so the list comes first. */
export function AddFold({ label, children }: { label: string; children: ReactNode }) {
  const phone = useIsMobile();
  const [open, setOpen] = useState(false);
  if (!phone) return <>{children}</>;
  return (
    <div className="mb-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="pane focus-ring flex min-h-[54px] w-full items-center gap-3 rounded-xl px-4 text-left text-base font-bold text-signal"><Plus className={cn("h-[22px] w-[22px] shrink-0 transition-transform", open && "rotate-45")} strokeWidth={2.4} aria-hidden />{open ? "Close" : label}</button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

/* ---------- KPI ---------- */
export function PhoneKpi({ p, month, money, targetName }: { p: PersonKpi; month: string; money: (n: number) => string; targetName: (metric: string) => string }) {
  return (
    <div>
      <section className="hero-ink p-5">
        <p className="text-sm">Your score, {month}</p>
        <p className="num mt-1 text-[44px] font-extrabold leading-none tracking-tight">{p.score}%</p>
        <span className="mt-3.5 block h-2 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-white" style={{ width: `${p.score}%` }} /></span>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div><dt className="text-sm opacity-80">Expected pay</dt><dd className="num text-base font-bold">{p.pay ? money(p.expected) : "No salary entered"}</dd></div>
          <div><dt className="text-sm opacity-80">If you hit every target</dt><dd className="num text-base font-bold">{p.pay ? money(p.possible) : "No salary entered"}</dd></div>
        </dl>
      </section>
      <PhoneHeading hint={p.hasTargets ? `${p.targets.filter((t) => t.counts && t.met).length} of ${p.targets.filter((t) => t.counts).length} hit` : undefined}>Your targets</PhoneHeading>
      {p.targets.length ? (
        <Pane>{p.targets.map((t) => (
          <li key={t.id} className="py-3.5">
            <div className="flex items-start justify-between gap-3"><span className="min-w-0 text-base font-bold leading-snug">{t.label || targetName(t.metric)}</span><span className="num shrink-0 text-base font-bold">{t.actual} of {Number(t.target_value)}</span></div>
            <Bar pct={Number(t.target_value) > 0 ? (t.actual / Number(t.target_value)) * 100 : 0} done={t.met} />
            {(!t.counts || t.met) && <span className="mt-2 block"><StatusChip value={!t.counts ? (t.approval_state === "rejected" ? "Not approved" : "Waiting for a founder") : "Hit"} tone={!t.counts ? "neutral" : "teal"} /></span>}
          </li>
        ))}</Pane>
      ) : <PhoneEmpty>No targets are set for this month yet.</PhoneEmpty>}
      <PhoneHeading>What makes up your score</PhoneHeading>
      <Pane>{p.parts.map((x) => (
        <li key={x.key} className="flex min-h-[60px] items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block text-[15px] font-bold leading-snug">{x.label}</span><span className="block text-sm text-ink-soft">{x.weight ? `Counts for ${x.weight}%` : "Not counted for you"}</span></span><span className={cn("num shrink-0 text-base", x.value === null ? "text-ink-soft" : "font-bold", x.negative && !!x.value && "text-signal")}>{x.value === null ? "Nothing yet" : `${Math.round(x.value * 100)}%`}</span></li>
      ))}</Pane>
      <PhoneHeading>Your pay, line by line</PhoneHeading>
      {p.pay ? (
        <Pane>
          {p.lines.map((l, i) => <li key={i} className="flex min-h-12 items-center justify-between gap-3 py-2 text-[15px]"><span>{l.label}</span><span className={cn("num shrink-0 font-semibold", l.amount < 0 && "text-signal")}>{money(l.amount)}</span></li>)}
          <li className="flex min-h-14 items-center justify-between gap-3 text-base font-extrabold"><span>Expected</span><span className="num">{money(p.expected)}</span></li>
        </Pane>
      ) : <PhoneEmpty>Your base salary has not been entered yet.</PhoneEmpty>}
    </div>
  );
}

/* ---------- Chat ---------- */
const letters = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const Face = ({ name, n = 0 }: { name: string; n?: number }) => <span aria-hidden className={cn("round ball grid h-12 w-12 shrink-0 place-items-center rounded-full text-[15px] font-extrabold text-white", ["", "ball-1", "ball-2", "ball-3"][n % 4])}>{letters(name)}</span>;

export function PhoneChatList({ threads, base, ago, onNew }: { threads: ChatThread[]; base: string; ago: (d: string) => string; onNew: () => void }) {
  return (
    <div>
      <button type="button" onClick={onNew} className="pane focus-ring mb-3 flex min-h-[54px] w-full items-center gap-3 rounded-xl px-4 text-base font-bold text-signal"><Plus className="h-[22px] w-[22px]" strokeWidth={2.4} aria-hidden />New chat</button>
      {threads.length ? (
        <Pane>{threads.map((t, i) => (
          <li key={t.id}>
            <Link to={`${base}/${t.id}`} className="focus-ring flex min-h-[76px] items-center gap-3 rounded-md py-3">
              <Face name={t.person.display_name} n={i} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2"><span className="min-w-0 flex-1 truncate text-base font-bold text-ink">{t.person.display_name}</span>{t.lastMessage && <span className="shrink-0 text-[13px] text-ink-soft">{ago(t.lastMessage.created_at)}</span>}</span>
                <span className="mt-0.5 flex items-center gap-2"><span className={cn("min-w-0 flex-1 truncate text-sm", t.unread ? "font-semibold text-ink" : "text-ink-soft")}>{t.lastMessage?.body ?? t.person.subtitle}</span>{t.unread > 0 && <span className="tiny num grid h-[22px] min-w-[22px] shrink-0 place-items-center rounded-full bg-signal px-1.5 text-xs font-bold text-white" aria-label={`${t.unread} unread`}>{t.unread}</span>}</span>
              </span>
            </Link>
          </li>
        ))}</Pane>
      ) : <PhoneEmpty>No chats yet. Start one with a colleague or a client.</PhoneEmpty>}
    </div>
  );
}

export function PhoneThread({ thread, messages, userId, sending, onSend }: { thread: ChatThread; messages: ChatMessage[]; userId: string | null; sending: boolean; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  const send = async (e: React.FormEvent) => { e.preventDefault(); const t = text.trim(); if (!t || sending) return; await onSend(t); setText(""); };
  return (
    <div className="flex min-h-[calc(100dvh-13.5rem)] flex-col">
      <ShellName name={thread.person.display_name} />
      <ol className="flex flex-1 flex-col justify-end gap-2 pb-4">
        {!messages.length && <li className="my-auto text-center text-base text-ink-soft">Say hello to {thread.person.display_name}.</li>}
        {messages.map((m, i) => {
          const mine = m.sender_id === userId, d = m.created_at.slice(0, 10), fresh = i === 0 || messages[i - 1].created_at.slice(0, 10) !== d;
          return (
            <li key={m.id} className="contents">
              {fresh && <span className="mb-1 mt-3 self-center text-[13px] font-semibold text-ink-soft">{day(d, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}</span>}
              <span className={cn("max-w-[82%] rounded-xl px-3.5 py-2.5", mine ? "self-end bg-signal text-white" : "pane self-start text-ink")}>
                <span className="block whitespace-pre-wrap break-words text-base leading-snug">{m.body}</span>
                <span className={cn("num mt-1 block text-right text-[13px] leading-none", mine ? "text-white" : "text-ink-soft")}>{new Date(m.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" })}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <form onSubmit={send} className="sticky bottom-[calc(6.1rem+env(safe-area-inset-bottom))] z-10 flex items-end gap-2 rounded-xl">
        <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" aria-label={`Message ${thread.person.display_name}`} className="field max-h-32 min-h-[52px] flex-1 resize-none !bg-paper-raised px-3.5 py-3.5 text-base shadow-sm [field-sizing:content]" />
        <button type="submit" disabled={sending || !text.trim()} className="btn-red focus-ring min-h-[52px] rounded-lg bg-signal px-5 text-base font-bold !text-white disabled:opacity-60">{sending ? "Sending" : "Send"}</button>
      </form>
      <div ref={end} className="scroll-mb-40" />
    </div>
  );
}

/* ---------- Work given to others ---------- */
export type WorkRow = { id: string; group: string; title: string; who: string; due: string; late: boolean; urgent: boolean };
export function PhoneWork({ groups, rows }: { groups: { key: string; label: string }[]; rows: WorkRow[] }) {
  const [show, setShow] = useState("all");
  const seen = groups.filter((g) => show === "all" || g.key === show).map((g) => ({ ...g, rows: rows.filter((r) => r.group === g.key) })).filter((g) => g.rows.length);
  return (
    <div>
      <PhoneChips label="Show" value={show} onChange={setShow} options={[{ value: "all", label: `All ${rows.length}` }, ...groups.map((g) => ({ value: g.key, label: `${g.label} ${rows.filter((r) => r.group === g.key).length}` }))]} />
      {seen.length ? seen.map((g) => (
        <section key={g.key}>
          <PhoneHeading hint={String(g.rows.length)}>{g.label}</PhoneHeading>
          <Pane>{g.rows.map((r) => <ItemRow key={r.id} to={`/app/todo/${r.id}`} title={r.title} sub={r.who} tags={[{ value: r.due, tone: r.late ? "stop" : "neutral" }, ...(r.urgent ? [{ value: "Urgent", tone: "amber" as StateTone }] : [])]} />)}</Pane>
        </section>
      )) : <div className="mt-3"><PhoneEmpty>Nothing here. Press Assign work to give someone a job.</PhoneEmpty></div>}
    </div>
  );
}

/* ---------- The pipeline ---------- */
const STAGE_TAG: Record<string, [string, StateTone]> = { Idea: ["Idea", "neutral"], Approved: ["Approved", "blue"], Crewed: ["Crewed", "blue"], Scheduled: ["Shoot planned", "blue"], Shooting: ["Shooting", "blue"], Editing: ["Editing", "blue"], Review: ["To approve", "amber"], Handover: ["Ready to post", "teal"], Posted: ["Live", "lime"], Cancelled: ["Cancelled", "stop"] };
export type PostRow = { id: string; title: string; stage: string; sub: string; cancelled: boolean };
export function PhonePipeline({ rows, stages, note, onOpen, loading }: { rows: PostRow[]; stages: readonly string[]; note: Record<string, string>; onOpen: (id: string) => void; loading: boolean }) {
  const [show, setShow] = useState("all");
  const [more, setMore] = useState<Record<string, boolean>>({});
  if (loading) return <div className="grid gap-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="pane h-20 animate-pulse rounded-xl" />)}</div>;
  const n = (s: string) => rows.filter((r) => r.stage === s).length;
  const seen = stages.filter((s) => (show === "all" ? n(s) > 0 : s === show));
  return (
    <div>
      <PhoneChips label="Stage" value={show} onChange={setShow} options={[{ value: "all", label: `All ${rows.length}` }, ...stages.filter((s) => n(s) || s === show).map((s) => ({ value: s, label: `${s} ${n(s)}` }))]} />
      {seen.map((s) => {
        const list = rows.filter((r) => r.stage === s), all = more[s] || show === s ? list : list.slice(0, 5);
        return (
          <section key={s}>
            <PhoneHeading hint={String(list.length)}>{s}</PhoneHeading>
            {note[s] && <p className="-mt-1 mb-2 text-sm text-ink-soft">{note[s]}</p>}
            {list.length ? <Pane>{all.map((r) => <ItemRow key={r.id} onClick={() => onOpen(r.id)} lead={<Scene seed={r.id} className="h-[60px] w-[46px]" />} title={r.title} sub={r.sub} tags={r.cancelled ? [{ value: "Cancelled", tone: "stop" }] : undefined} />)}</Pane> : <PhoneEmpty>Nothing at this stage.</PhoneEmpty>}
            {all.length < list.length && <button type="button" onClick={() => setMore((m) => ({ ...m, [s]: true }))} className="focus-ring mt-1 min-h-11 w-full rounded-lg text-[15px] font-bold text-signal">Show {list.length - all.length} more</button>}
          </section>
        );
      })}
      {!rows.length && <div className="mt-3"><PhoneEmpty>Nothing matches. Clear the filters, or add an idea.</PhoneEmpty></div>}
    </div>
  );
}

/* ---------- Calendar ---------- */
type CalShow = "all" | "post" | "shoot" | "task" | "personal" | "event";
const LOOK: Record<string, string> = { shoot: "shoots", task: "operations", personal: "personal", numbers: "strategy", event: "leadership", busy: "personal" };
export function PhoneCalendar({ entries, today, add, loading, clients, client, onClient, onAdd, onEdit, foot }: { entries: CalendarEntry[]; today: string; add: (d: string, n: number) => string; loading: boolean; clients: { id: string; name: string }[]; client: string; onClient: (v: string) => void; onAdd: (d: string) => void; onEdit: (e: CalendarEntry) => void; foot?: ReactNode }) {
  const [show, setShow] = useState<CalShow>("all");
  const [on, setOn] = useState<string | null>(null);
  const [filter, setFilter] = useState(false);
  const [max, setMax] = useState(14);
  const strip = useMemo(() => Array.from({ length: 28 }, (_, i) => add(today, i)), [today, add]);
  const list = entries.filter((e) => e.date >= today && (show === "all" || e.kind === show) && (!on || e.date === on));
  const has = new Set(entries.filter((e) => show === "all" || e.kind === show).map((e) => e.date));
  const days = [...new Set(list.map((e) => e.date))].sort();
  return (
    <div>
      <div role="group" aria-label="Pick a day" className="no-scrollbar -mx-4 mb-2 flex gap-1 overflow-x-auto px-4 pb-3 pt-0.5">
        {strip.map((d) => {
          const sel = on ? on === d : d === today;
          return (
            <button key={d} type="button" aria-pressed={on === d} aria-label={day(d, { weekday: "long", day: "numeric", month: "long" })} onClick={() => setOn(on === d ? null : d)} className={cn("focus-ring grid h-[68px] w-[48px] shrink-0 content-center justify-items-center rounded-lg", sel ? "hero-ink" : "text-ink")}>
              <span className="tiny text-[13px] font-semibold leading-none">{day(d, { weekday: "short" })}</span><span className="num mt-1.5 text-lg font-extrabold leading-none">{Number(d.slice(8))}</span><span className={cn("mt-1.5 h-1.5 w-1.5 rounded-full", has.has(d) ? (sel ? "bg-white" : "bg-signal") : "bg-transparent")} />
            </button>
          );
        })}
      </div>
      <div className="mb-2 flex gap-2">
        <button type="button" onClick={() => onAdd(on ?? today)} className="btn-red focus-ring inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-signal px-4 text-base font-bold !text-white"><CalendarPlus className="h-5 w-5" aria-hidden />Add to my calendar</button>
        <button type="button" aria-expanded={filter} onClick={() => setFilter((v) => !v)} className={cn("pane focus-ring inline-flex min-h-12 items-center gap-2 rounded-lg px-4 text-base font-bold", client !== "all" && "text-signal")}><SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />Client</button>
      </div>
      {filter && <select aria-label="Client" value={client} onChange={(e) => onClient(e.target.value)} className="field mb-2 min-h-12 w-full text-base"><option value="all">Every client</option>{clients.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
      <PhoneChips<CalShow> label="Show" value={show} onChange={setShow} options={[{ value: "all", label: "All" }, { value: "post", label: "Posts" }, { value: "shoot", label: "Shoots" }, { value: "task", label: "Work" }, { value: "personal", label: "Mine" }, { value: "event", label: "Events" }]} />
      {loading && !entries.length ? <div className="mt-4 grid gap-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="pane h-20 animate-pulse rounded-xl" />)}</div> : days.length ? days.slice(0, max).map((d) => (
        <section key={d}>
          <PhoneHeading>{d === today ? `Today, ${day(d, { weekday: "long", day: "numeric" })}` : day(d, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}</PhoneHeading>
          <Pane>{list.filter((e) => e.date === d).map((e) => {
            const [first, ...rest] = (e.note ?? "").split(" · "), post = e.kind === "post", tag = post ? STAGE_TAG[first] : undefined;
            const time = e.time ? `${e.time.slice(0, 5)}${e.endTime ? ` to ${e.endTime.slice(0, 5)}` : ""}` : "";
            const words = post ? rest.join(", ") : e.kind === "shoot" ? ["Shoot", time, ...(e.note ?? "").split(" · ").filter((x) => !/^\d\d:\d\d/.test(x))].filter(Boolean).join(", ") : [e.kind === "task" ? "Work" : "", time, e.kind === "task" ? "" : e.note, e.ownerName].filter(Boolean).join(", ");
            return <ItemRow key={e.id} lead={<Scene {...(post ? { seed: e.id.replace(/^\w+-/, "") } : { kind: LOOK[e.kind] })} className="h-[60px] w-[46px]" />} title={e.title} sub={words || undefined} tags={tag ? [{ value: tag[0], tone: tag[1] }] : undefined} to={e.calendarItem ? undefined : e.to} onClick={e.calendarItem ? () => onEdit(e) : undefined} />;
          })}</Pane>
        </section>
      )) : <div className="mt-4"><PhoneEmpty>{on ? "Nothing on this day." : "Nothing planned in the next 60 days."}</PhoneEmpty></div>}
      {days.length > max && <button type="button" onClick={() => setMax((m) => m + 14)} className="focus-ring mt-3 min-h-12 w-full rounded-lg text-base font-bold text-signal">Show later days</button>}
      {foot}
    </div>
  );
}
