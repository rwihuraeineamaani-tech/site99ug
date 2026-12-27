import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cutLabel } from "@/lib/postLinks";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PortalCard, PortalEmpty } from "@/components/portal/PortalPage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CellLine, KindIcon, Sheet, day } from "@/components/calendar/kit";
import { StatusChip } from "@/components/system/StatusChip";
import type { CalendarEntry } from "@/lib/calendarFeed";
import { clientStage, kampalaDay, postWhen } from "@/lib/portalSchedule";
import { windowLabel } from "@/lib/postReview";
import { calStatus, type CalStatus } from "@/lib/clientCalendar";
import PostReviewCard, { type ReviewItem } from "@/components/portal/PostReviewCard";
import { PostedDayFix } from "@/components/content/PostedDayFix";

type Item = ReviewItem & { stage: string; metrics_due_at: string | null; metrics_filled_at: string | null };
type Entry = { id: string; date: string; time?: string; title: string; kind: "shoot" | "post"; to: string; note?: string; status?: CalStatus; stage?: string };
const kampalaTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const addDays = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/** The client's calendar. `staff` shows the same view read-only for the team, with the System Admin override. */
export default function ClientCalendar({ residentId, staff = false, isAdmin = false }: { residentId: string; staff?: boolean; isAdmin?: boolean }) {
  const today = kampalaDay(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [items, setItems] = useState<Record<string, Item>>({});
  const [approves, setApproves] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!residentId) return;
    (async () => {
      const [s, c, r] = await Promise.all([
        supabase.from("shoot_days").select("id, shoot_date, call_time, location").eq("resident_id", residentId),
        supabase.from("content_items").select("*").eq("resident_id", residentId),
        supabase.from("residents").select("client_approves_content").eq("id", residentId).maybeSingle(),
      ]);
      const gate = !!(r.data as { client_approves_content?: boolean } | null)?.client_approves_content;
      setApproves(gate);
      const out: Entry[] = [];
      (s.data ?? []).forEach((d) => d.shoot_date && out.push({ id: `s-${d.id}`, date: d.shoot_date, time: d.call_time?.slice(0, 5), title: "Shoot day", kind: "shoot", to: staff ? `/app/shoots/${d.id}` : `/portal/shoots/${d.id}`, note: d.location ?? undefined }));
      const map: Record<string, Item> = {};
      ((c.data ?? []) as unknown as Item[]).forEach((i) => {
        map[i.id] = i;
        const w = i.posted_at ? new Date(i.posted_at) : postWhen({ planned_at: i.planned_at ?? null, scheduled_post_at: i.scheduled_post_at, shoot_at: (i as { shoot_at?: string | null }).shoot_at });
        if (!w) return;
        const status = calStatus(i, gate, today);
        const win = (i.scheduled_post_at ? kampalaTime(i.scheduled_post_at) : windowLabel(i).split(", ").slice(1).join(", "));
        out.push({ id: `c-${i.id}`, date: kampalaDay(w), time: i.posted_at ? undefined : win, title: i.title, kind: "post", to: "#", status, stage: i.stage, note: status === "other" ? i.stage : status === "cancelled" && i.cancelled_reason ? `Cancelled: ${i.cancelled_reason}` : "" });
      });
      setItems(map);
      setEntries(out.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? ""))));
    })();
  }, [residentId, tick, staff, today]);

  const todo = useMemo(() => Object.values(items).filter((i) => calStatus(i, approves, today) === "awaiting_client"), [items, approves, today]);
  const days = useMemo(() => {
    const first = `${month}-01`;
    const dow = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
    const start = addDays(first, -dow);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);
  const byDay = useMemo(() => { const m = new Map<string, Entry[]>(); entries.forEach((e) => m.set(e.date, [...(m.get(e.date) ?? []), e])); return m; }, [entries]);
  const upcoming = entries.filter((e) => e.date >= today).slice(0, 20);
  const step = (n: number) => { const [y, m] = month.split("-").map(Number); setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)); };
  const label = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const show = (id: string) => { setOpen(id); setTimeout(() => document.getElementById("post-review")?.scrollIntoView({ behavior: "smooth" }), 50); };

  // The client's home page links straight to one post with ?post=.
  const [params, setParams] = useSearchParams();
  const asked = params.get("post");
  useEffect(() => {
    if (!asked || !items[asked]) return;
    show(asked);
    setParams((p) => { p.delete("post"); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, items]);

  const look = (e: Entry) => (e.kind === "shoot" ? { text: "Shoot", tone: "stop" } : e.status === "cancelled" ? { text: "Cancelled", tone: "stop" } : e.status === "changes" ? { text: "Changes asked for", tone: "stop" } : clientStage(e.stage ?? "", e.status === "awaiting_client"));
  const asEntry = (e: Entry): CalendarEntry => ({ id: e.id, date: e.date, kind: e.kind, title: e.title, note: "", platforms: e.kind === "post" ? items[e.id.slice(2)]?.platforms ?? [] : undefined });
  const row = (e: Entry) => { const s = look(e), inner = (
    <><KindIcon e={{ ...asEntry(e), platforms: asEntry(e).platforms?.slice(0, 1) }} className="!h-11 !w-11 !rounded-lg" />
      <span className="min-w-0 flex-1"><span className={cn("line-clamp-2 break-words text-base font-bold leading-snug", e.status === "cancelled" && "text-ink-soft line-through")}>{e.title}</span><span className="mt-0.5 block truncate text-sm text-ink-soft">{[e.time ? (e.kind === "shoot" ? `Starts at ${e.time}` : e.time) : "", e.kind === "shoot" ? e.note : e.status === "cancelled" ? e.note : ""].filter(Boolean).join(", ")}</span>{e.kind === "post" && <span className="mt-1.5 flex flex-wrap items-center gap-2"><StatusChip value={s.text} tone={s.tone as never} />{(asEntry(e).platforms?.length ?? 0) > 1 && <KindIcon e={asEntry(e)} all />}</span>}</span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden /></>
  ), cls = "focus-ring flex min-h-[68px] w-full items-center gap-3 rounded-md py-3 text-left"; return <li key={e.id}>{e.kind === "post" ? <button type="button" className={cls} onClick={() => { setPicked(null); show(e.id.slice(2)); }}>{inner}</button> : <Link to={e.to} className={cls}>{inner}</Link>}</li>; };
  const comingDays = [...new Set(upcoming.map((e) => e.date))];

  const override = async (id: string) => {
    const note = window.prompt("Approve this video for the client? Add a short reason (optional).");
    if (note === null) return;
    const { error } = await supabase.rpc("admin_override_client_approval" as never, { _id: id, _note: note } as never);
    if (error) return toast.error(error.message);
    toast.success("Approved for the client and is ready to post.");
    setTick((t) => t + 1);
  };

  return (
    <div className="space-y-6">
      {(approves || staff) && (
        <PortalCard title={staff ? "Waiting on the client" : "Your to-do"} hint={`${todo.length}`}>
          {!approves ? <PortalEmpty>This client does not approve content. The team signs videos off.</PortalEmpty> :
            todo.length === 0 ? <PortalEmpty>{staff ? "Nothing waiting on the client." : "Nothing to approve right now."}</PortalEmpty> : (
            <ul className="space-y-2">{todo.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-acc-blue/60 bg-acc-blue-soft px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">Approve: {i.title}</span>
                {i.edit_file_url && <a href={i.edit_file_url} target="_blank" rel="noreferrer" className="text-xs text-signal">{cutLabel(i.platforms)}</a>}
                <Button size="sm" variant="outline" onClick={() => show(i.id)}>Open</Button>
                {staff && isAdmin && <Button size="sm" onClick={() => override(i.id)}>Approve for client</Button>}
              </li>))}</ul>
          )}
        </PortalCard>
      )}

      <section aria-label="Calendar">
        <div className="mb-3 flex items-center gap-2"><h2 className="min-w-0 flex-1 text-[22px] font-extrabold tracking-tight">{label}</h2>
          <button type="button" onClick={() => step(-1)} aria-label="Month before" className="tab-btn focus-ring !px-3"><ChevronLeft className="h-5 w-5" aria-hidden /></button><button type="button" onClick={() => setMonth(today.slice(0, 7))} className="tab-btn focus-ring">Today</button><button type="button" onClick={() => step(1)} aria-label="Month after" className="tab-btn focus-ring !px-3"><ChevronRight className="h-5 w-5" aria-hidden /></button></div>
        <div className="surface overflow-hidden !p-0">
          <div className="grid grid-cols-7 border-b border-rule">{DOW.map((d) => <div key={d} className="py-2 text-center text-[13px] font-semibold text-ink-soft">{d}</div>)}</div>
          <div className="grid grid-cols-7">{days.map((d, i) => { const list = byDay.get(d) ?? []; return (
            <button key={d} type="button" onClick={() => setPicked(d)} aria-label={`${day(d, { weekday: "long", day: "numeric", month: "long" })}, ${list.length || "no"} ${list.length === 1 ? "thing" : "things"}`} className={cn("focus-ring flex min-h-[74px] min-w-0 flex-col border-rule p-1 text-left transition-colors hover:bg-paper-sunken/70 max-sm:items-center sm:min-h-[108px] sm:p-1.5", i % 7 !== 6 && "border-r", i < 35 && "border-b", d.slice(0, 7) !== month && "opacity-40")}>
              <span className={cn("num round mb-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold", d === today && "bg-signal text-white")}>{Number(d.slice(8))}</span>
              <span className="grid grid-cols-2 gap-[3px] sm:hidden">{list.slice(0, 4).map((e) => <KindIcon key={e.id} e={asEntry(e)} className="!h-[18px] !w-[18px] !rounded-[5px]" />)}</span>
              <span className="hidden grid-cols-1 gap-1 sm:grid">{list.slice(0, 2).map((e) => <CellLine key={e.id} e={asEntry(e)} person={() => null} />)}{list.length > 2 && <span className="px-1 text-[13px] font-bold text-signal">{list.length - 2} more</span>}</span>
            </button>
          ); })}</div>
        </div>
        <Sheet open={!!picked} onClose={() => setPicked(null)} title={picked ? day(picked, { weekday: "long", day: "numeric", month: "long" }).replace(",", "") : ""} sub={(byDay.get(picked ?? "") ?? []).length ? "" : "Nothing on this day yet"}><ul className="divide-y divide-rule">{(byDay.get(picked ?? "") ?? []).map(row)}</ul></Sheet>
      </section>

      {open && items[open] && (
        <div id="post-review">
          <PortalCard title={staff ? "What the client sees" : "Review this post"}>
            <PostReviewCard key={open + tick} item={items[open]} readOnly={staff} canApprove={approves && items[open].stage === "Review"} canCancel={staff} onDone={() => setTick((t) => t + 1)} />
            {staff && items[open].posted_at && (
              <PostedDayFix
                key={`day-${open}-${items[open].posted_at}`}
                id={open}
                postedAt={items[open].posted_at ?? null}
                onSaved={(at) => {
                  setMonth(kampalaDay(new Date(at)).slice(0, 7));
                  setTick((t) => t + 1);
                }}
              />
            )}
            <div className="mt-2 flex gap-2">
              {staff && isAdmin && approves && items[open].stage === "Review" && <Button size="sm" onClick={() => override(open)}>Approve for client</Button>}
              <Button variant="ghost" size="sm" onClick={() => setOpen(null)}>Close</Button>
            </div>
          </PortalCard>
        </div>
      )}

      <section aria-label="Coming up" className="grid gap-4">
        <h2 className="text-lg font-extrabold tracking-tight">Coming up</h2>
        {!upcoming.length && <PortalEmpty>Nothing planned yet.</PortalEmpty>}
        {comingDays.map((d) => <div key={d}><h3 className="mb-1.5 text-[15px] font-bold text-ink-soft">{d === today ? "Today" : day(d, { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}</h3><ul className="surface divide-y divide-rule px-3.5">{upcoming.filter((e) => e.date === d).map(row)}</ul></div>)}
      </section>
    </div>
  );
}
