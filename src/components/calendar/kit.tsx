import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Camera, CalendarDays, CheckSquare, ChevronRight, Coffee, Lock, PartyPopper, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import { Faces, ink } from "@/components/content/bits";
import PhoneSheet from "@/components/phone/PhoneSheet";
import { StatusChip } from "@/components/system/StatusChip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Person } from "@/hooks/useStudio";
import type { CalendarEntry, EntryKind, Undated } from "@/lib/calendarFeed";
import { holidayOn } from "@/lib/planner";
import { change, planFields } from "@/lib/studioMoves";
import { cn } from "@/lib/utils";

export const KINDS: { key: EntryKind; label: string; icon: typeof Send; color: string }[] = [
  { key: "post", label: "Posts", icon: Send, color: "bg-[#1f6feb]" },
  { key: "shoot", label: "Shoots", icon: Camera, color: "bg-signal" },
  { key: "numbers", label: "Numbers due", icon: BarChart3, color: "bg-[#0f8a7e]" },
  { key: "task", label: "Work", icon: CheckSquare, color: "bg-[#b26a00]" },
  { key: "personal", label: "My calendar", icon: CalendarDays, color: "bg-[#6b4bd6]" },
  { key: "event", label: "Events", icon: PartyPopper, color: "bg-[#c0267a]" },
  { key: "busy", label: "Away or busy", icon: Coffee, color: "bg-[#6a6a73]" },
];
const look = (k: EntryKind) => KINDS.find((x) => x.key === k) ?? KINDS[0];
export const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });

/** A camera for a shoot, the app's own icon for a post, and so on. */
export function KindIcon({ e, className, all }: { e: CalendarEntry; className?: string; all?: boolean }) {
  if (e.kind === "post" && e.platforms?.length) return <span className="flex shrink-0 gap-0.5">{(all ? e.platforms : e.platforms.slice(0, 1)).map((p) => <PlatformBadge key={p} name={p} className={className} />)}</span>;
  const k = look(e.kind);
  return <span title={k.label} className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md text-white [&>svg]:h-[62%] [&>svg]:w-[62%]", k.color, className)}><k.icon strokeWidth={2.4} aria-hidden /></span>;
}

/** One line in a day square. The square itself is the button, so this is only a picture of the day. */
export function CellLine({ e, person }: { e: CalendarEntry; person: (id: string) => Person | null }) {
  const extra = (e.platforms?.length ?? 0) - 1;
  return (
    <span className={cn("flex min-h-[26px] min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left", e.kind === "shoot" ? "bg-signal/10" : e.kind === "post" ? "bg-paper-sunken" : "")}>
      <KindIcon e={e} className="!h-[18px] !w-[18px] !rounded-[5px]" />{e.kind === "post" && extra > 0 && <span className="-ml-0.5 text-[11px] font-bold text-ink-soft">+{extra}</span>}
      <span className={cn("min-w-0 flex-1 truncate text-[13px] font-semibold", e.kind === "busy" && "text-ink-soft")}>{e.title}</span>
      {e.kind === "shoot" && !!e.people?.length && <Faces people={e.people.map(person)} max={2} size="h-[18px] w-[18px] text-[9px] !ring-1" />}
    </span>
  );
}

/** One thing on a day, in full. */
export function DayRow({ e, person, onEdit }: { e: CalendarEntry; person: (id: string) => Person | null; onEdit: (e: CalendarEntry) => void }) {
  const time = e.time ? `${e.time.slice(0, 5)}${e.endTime ? ` to ${e.endTime.slice(0, 5)}` : ""}` : "";
  const note = e.kind === "post" ? e.client ?? "" : e.kind === "personal" && e.visibility === "private" && e.note === "Private" ? "" : e.note;
  const words = [e.kind === "shoot" ? (time ? `Call at ${time}` : "No call time yet") : time, e.kind === "shoot" && e.pieces ? `${e.pieces} ${e.pieces === 1 ? "piece" : "pieces"}` : "", note, e.kind === "personal" || e.kind === "busy" ? "" : e.ownerName ?? ""].filter(Boolean).join(", ");
  const people = [...(e.people ?? []), ...(e.kind !== "post" && e.kind !== "shoot" && e.userId ? [e.userId] : [])].map(person), go = !!(e.calendarItem || e.to);
  const inner = (
    <>
      <KindIcon e={{ ...e, platforms: e.platforms?.slice(0, 1) }} className="!h-11 !w-11 !rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-base font-bold leading-snug text-ink">{e.kind === "shoot" ? `Shoot, ${e.title}` : e.title}{e.visibility === "private" && e.kind === "personal" && <Lock className="ml-1.5 inline h-3.5 w-3.5 text-ink-faint" aria-label="Private" />}</span>
        {words && <span className="mt-0.5 line-clamp-2 break-words text-sm text-ink-soft">{words}</span>}
        {(e.status || (e.platforms?.length ?? 0) > 1) && <span className="mt-1.5 flex flex-wrap items-center gap-2">{e.status && <StatusChip value={e.status.text} tone={e.status.tone as never} />}{(e.platforms?.length ?? 0) > 1 && <KindIcon e={e} all />}</span>}
      </span>
      <Faces people={people} max={4} />
      {go && <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />}
    </>
  );
  const cls = "focus-ring flex min-h-[68px] w-full items-center gap-3 rounded-md py-3 text-left";
  return <li>{e.calendarItem ? <button type="button" className={cls} onClick={() => onEdit(e)}>{inner}</button> : e.to ? <Link to={e.to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>}</li>;
}

/** A sheet on a phone, a window on a computer. */
export function Sheet({ title, sub, open, onClose, children }: { title: string; sub: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const phone = useIsMobile();
  if (phone) return <PhoneSheet title={title} sub={sub} open={open} onClose={onClose}>{children}</PhoneSheet>;
  return <Dialog open={open} onOpenChange={(v) => !v && onClose()}><DialogContent className="max-h-[86vh] max-w-xl overflow-y-auto"><DialogHeader><DialogTitle className="text-2xl font-extrabold tracking-tight">{title}</DialogTitle><DialogDescription className="text-base">{sub}</DialogDescription></DialogHeader>{children}</DialogContent></Dialog>;
}

/** Everything on one day, over the calendar. Posts with no day yet can be put on it from here. */
export function DaySheet({ date, entries, person, undated, canPlan, onClose, onAdd, onEdit, onSaved, onShoot }: { /** Opens the planner for this day. */ onShoot?: (d: string) => void; date: string | null; entries: CalendarEntry[]; person: (id: string) => Person | null; undated: Undated[]; canPlan: boolean; onClose: () => void; onAdd: (d: string) => void; onEdit: (e: CalendarEntry) => void; onSaved: () => void }) {
  const [pick, setPick] = useState(""), [time, setTime] = useState("18:00"), [busy, setBusy] = useState(false);
  if (!date) return null;
  const groups = KINDS.map((k) => ({ ...k, list: entries.filter((e) => e.kind === k.key) })).filter((g) => g.list.length).sort((a, b) => (a.key === "shoot" ? -1 : b.key === "shoot" ? 1 : 0));
  const n = (k: EntryKind) => entries.filter((e) => e.kind === k).length, say = (x: number, one: string, many: string) => (x ? `${x} ${x === 1 ? one : many}` : "");
  const sub = [holidayOn(date) ?? "", say(n("shoot"), "shoot", "shoots"), say(n("post"), "post", "posts"), say(entries.length - n("shoot") - n("post"), "other thing", "other things")].filter(Boolean).join(", ") || "Nothing on this day yet";
  const put = async () => { setBusy(true); try { await change(pick, planFields(date, time)); toast.success("It has a day now."); setPick(""); onSaved(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return (
    <Sheet title={day(date, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")} sub={sub} open onClose={onClose}>
      <div className="grid gap-5">
        {groups.map((g) => <section key={g.key}><h3 className="mb-0.5 text-sm font-bold text-ink-soft">{g.label}</h3><ul className="divide-y divide-rule">{g.list.map((e) => <DayRow key={e.id} e={e} person={person} onEdit={onEdit} />)}</ul></section>)}
        {canPlan && undated.length > 0 && (
          <section className="grid gap-2.5 rounded-xl bg-paper-sunken p-3.5"><h3 className="text-base font-bold">Post something on this day</h3>
            <div className="grid grid-cols-[1fr_8.75rem] gap-2"><select aria-label="Post with no day yet" value={pick} onChange={(e) => setPick(e.target.value)} className="field min-h-12 w-full min-w-0 !bg-paper-raised text-base"><option value="">Choose a post</option>{undated.map((u) => <option key={u.id} value={u.id}>{u.title}, {u.client}</option>)}</select><input type="time" aria-label="Time" value={time} onChange={(e) => setTime(e.target.value)} className="field min-h-12 w-full !bg-paper-raised text-base" /></div>
            {pick && <button type="button" disabled={busy || !time} onClick={() => void put()} className={ink}>{busy ? "Saving" : "Put it on this day"}</button>}
          </section>
        )}
        {onShoot && <button type="button" onClick={() => onShoot(date)} className={ink}><Camera className="h-5 w-5" aria-hidden />Plan a shoot on this day</button>}
        <button type="button" onClick={() => onAdd(date)} className="tab-btn focus-ring !min-h-12 !text-base"><Plus className="h-5 w-5" aria-hidden />Add to my calendar</button>
      </div>
    </Sheet>
  );
}
