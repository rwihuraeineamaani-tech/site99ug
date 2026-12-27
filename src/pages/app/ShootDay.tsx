import { Who, WhoPhoto } from "@/components/people/Who";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Camera, Check, ChevronRight, FileText, MapPin, MessageCircle, MoreHorizontal, Pencil, Plus, Send, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { StatusChip } from "@/components/system/StatusChip";
import { Avatar } from "@/components/system/MyAvatar";
import { Panel } from "@/components/chat/pieces";
import { ShellName } from "@/components/phone/PhonePages";
import ShootRating from "@/components/clientspace/ShootRating";
import ClientNeedsPanel from "@/components/shoots/ClientNeedsPanel";
import DayMoney from "@/components/shoots/DayMoney";
import { AddShots, BriefSheet, CrewSheet, KitSheet, PlanSheet } from "@/components/shoots/DaySheets";
import ShotDialog, { MARKS } from "@/components/shoots/ShotDialog";
import StatusMenu from "@/components/content/StatusMenu";
import { Box, Cover, Faces, Label, kindWord, red, soft } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/useMyRoles";
import { useShoots } from "@/hooks/useShoots";
import { OUTCOME_LABEL, OUTCOME_TONE, setOutcome, type Outcome } from "@/lib/clientMoney";
import { refCode } from "@/lib/contentFlow";
import { openDirectChat } from "@/lib/chat";
import { usePhotos } from "@/lib/studioPhotos";
import { callAt, checks, crewOfDay, dayStatus, gap, mapLink, type GearBooking, type Shot } from "@/lib/shoots";
import { niceDay, statusOf } from "@/lib/studio";
import { cn } from "@/lib/utils";

type Sheet = "plan" | "add" | "kit" | "crew" | "brief" | "more" | "wrap" | null;
const big = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

/** One shoot day: the call sheet before it, the shot list on it, and where everything went after. */
export default function ShootDayPage() {
  const { dayId = "" } = useParams(), go = useNavigate(), s = useShoots(), { st } = s;
  const { isLeadership, canSeeFinance, has } = useMyRoles();
  const [sheet, setSheet] = useState<Sheet>(null), [tab, setTab] = useState<"day" | "money" | "client">("day"), [openShot, setOpenShot] = useState<string | null>(null), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [toCrew, setToCrew] = useState(false), [stop, setStop] = useState<string | null>(null), [why, setWhy] = useState("");
  const [marked, setMarked] = useState<Record<string, Outcome>>({});
  useEffect(() => { window.scrollTo({ top: 0 }); setSheet(null); setTab("day"); setMarked({}); }, [dayId]);
  useEffect(() => { setSure(false); }, [sheet]);
  /* A change to a post can change its mark on the day, so the day is read again when a step moves. */
  const { refresh } = s, steps = s.shots.filter((x) => x.shoot_day_id === dayId).map((x) => st.items.find((i) => i.id === x.content_id)?.stage ?? "").join(), was = useRef(steps);
  useEffect(() => { if (was.current && steps && was.current !== steps) void refresh(); was.current = steps; }, [steps, refresh]);
  const faces = usePhotos(s.talent.filter((t) => t.shoot_day_id === dayId).map((t) => t.photo));
  const day = s.days.find((d) => d.id === dayId);
  if (!day) return <AppShell eyebrow="Content"><p className="py-10 text-base text-ink-soft">{s.loading ? "Loading the day." : s.error ? `The day did not load. ${s.error.message}` : "That shoot day is not here. It may have been deleted."}</p>{!s.loading && <Link to="/app/shoots" className={soft}>All shoot days</Link>}</AppShell>;

  const today = st.today, status = dayStatus(day, today), owner = s.owner(day), draft = day.status === "draft", live = ["confirmed", "shooting"].includes(day.status), done = day.status === "done", onSet = day.status === "shooting" || (live && !!day.shoot_date && day.shoot_date <= today);
  const shots = s.shots.filter((x) => x.shoot_day_id === day.id).map((x) => ({ ...x, outcome: marked[x.id] ?? x.outcome, item: st.items.find((i) => i.id === x.content_id) ?? null }));
  const ids = shots.map((x) => x.content_id), crew = crewOfDay(ids.flatMap((i) => st.crew[i] ?? []), ids, (u) => st.person(u)?.name ?? "Someone");
  const kit = s.books.filter((b) => b.shoot_day_id === day.id).map((b) => ({ b, g: s.gear.find((g) => g.id === b.equipment_id) })).filter((x) => !!x.g), talent = s.talent.filter((t) => t.shoot_day_id === day.id);
  const openAt = (id: string | null, crewFirst = false) => { setToCrew(crewFirst); setOpenShot(id); };
  const onCrew = crew.people.some((p) => p.user === st.userId), edit = st.content, run = edit || onCrew;
  const list = checks(day, shots.length, crew.people.length, crew.open.length, kit.length), ok = list.filter((c) => c.ok).length;
  const got = shots.filter((x) => x.outcome === "shot").length, left = shots.filter((x) => x.outcome === "planned").length, away = day.shoot_date ? gap(today, day.shoot_date) : null;
  const goTo: Record<string, Sheet> = { date: "plan", time: "plan", place: "plan", shots: "add", crew: "crew", kit: "kit", brief: "brief" };
  const tracks = kit.some((x) => "out_at" in x.b), out = kit.filter((x) => x.b.out_at && !x.b.back_at).length;

  const call = async (fn: "confirm_shoot_day" | "start_shoot_day" | "finish_shoot_day", words: string) => { setBusy(true); const { error } = await supabase.rpc(fn, { _day_id: day.id }); setBusy(false); setSheet(null); if (error) return void toast.error(error.message); toast.success(words); await s.refresh(); };
  const mark = async (x: Shot, o: Outcome) => {
    const to = x.outcome === o ? "planned" : o; setMarked((m) => ({ ...m, [x.id]: to }));
    try { await setOutcome(x.id, to, x.outcome_note, x.footage_where, st.userId); } catch (e) { toast.error((e as Error).message); }
    await s.refresh(); setMarked((m) => { const n = { ...m }; delete n[x.id]; return n; });
  };
  const carry = async (list: GearBooking[], back: boolean) => { const now = new Date().toISOString(); setBusy(true); const { data, error } = await supabase.from("shoot_day_equipment").update((back ? { back_at: now, back_by: st.userId } : { out_at: now, out_by: st.userId, back_at: null, back_by: null }) as never).in("id", list.map((b) => b.id)).select("id"); setBusy(false); if (error || !data?.length) toast.error(error?.message ?? "You cannot change the kit on this day."); await s.refresh(); };
  const remove = async () => {
    setBusy(true);
    try {
      for (const x of shots.filter((y) => y.outcome === "planned")) { const { error } = await supabase.rpc("remove_from_shoot_day" as never, { _content_id: x.content_id } as never) as { error: { message: string } | null }; if (error) throw new Error(error.message); }
      const { data, error } = await supabase.from("shoot_days").delete().eq("id", day.id).select("id"); if (error || !data?.length) throw new Error(error?.message ?? "You cannot delete this day.");
      toast.success("Deleted. Its posts are waiting for a new day."); go("/app/shoots");
    } catch (e) { toast.error((e as Error).message); setBusy(false); } finally { void s.refresh(); }
  };
  const main = draft && edit ? { label: !day.shoot_date ? "Set the date" : !shots.length ? "Add the first shot" : "Confirm the day", run: () => (!day.shoot_date ? setSheet("plan") : !shots.length ? setSheet("add") : void call("confirm_shoot_day", day.resident_id ? "Confirmed. The client has been told." : "Confirmed.")) }
    : day.status === "confirmed" && run ? { label: (away ?? 0) > 0 ? (day.brief_sent_at || !edit ? "Open the brief" : "Send the brief") : "Start the shoot", run: () => ((away ?? 0) > 0 ? setSheet("brief") : void call("start_shoot_day", "The shoot has started.")) }
      : day.status === "shooting" && run ? { label: "Wrap the day", run: () => setSheet("wrap") } : null;
  const second = day.status === "confirmed" && run && (away ?? 0) < 0 ? { label: "Wrap the day", run: () => setSheet("wrap") } : null;
  const tabs = [["day", "The day"], ...(run || canSeeFinance || isLeadership ? [["money", "Money"]] : []), ...(day.resident_id ? [["client", "Client"]] : [])] as [typeof tab, string][];
  const more = "focus-ring flex min-h-[52px] w-full items-center gap-3.5 rounded-md px-1 text-left text-base font-semibold text-ink";
  const add = (t: string, f: () => void) => <button type="button" onClick={f} className="focus-ring inline-flex min-h-9 items-center gap-1 rounded-md font-bold text-signal"><Plus className="h-4 w-4" aria-hidden />{t}</button>;

  return (
    <AppShell eyebrow="Content">
      <Seo title={`${owner} shoot · Site 99`} description="The call sheet, the shot list and the kit for one shoot day." path={`/app/shoots/${day.id}`} noindex />
      <ShellName name={owner} />
      <Link to="/app/shoots" className="focus-ring mb-2 inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-semibold text-ink-soft max-md:hidden"><ArrowLeft className="h-4 w-4" aria-hidden />Shoot days</Link>
      <section aria-label="The day" className={cn("p-5 md:p-6", live && (away ?? 1) <= 0 ? "hero-red" : "hero-ink")}>
        <div className="flex items-start justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><StatusChip value={status.text} tone={status.tone} />{away !== null && away > 0 && live && <span className="text-[15px] font-semibold">{away === 1 ? "Tomorrow" : `In ${away} days`}</span>}</div>
          <button type="button" onClick={() => setSheet("more")} aria-label="More options" className="focus-ring -mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white/15"><MoreHorizontal className="h-5 w-5" aria-hidden /></button></div>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="flex min-w-0 items-end gap-4">
            <span className="num text-[76px] font-black leading-[0.86] tracking-[-0.05em] md:text-[96px]">{day.shoot_date ? Number(day.shoot_date.slice(8)) : "?"}</span>
            <span className="min-w-0 pb-0.5"><span className="block text-lg font-bold leading-tight">{day.shoot_date ? big(day.shoot_date, { weekday: "long" }) : "No date"}</span><span className="block text-lg leading-tight">{day.shoot_date ? big(day.shoot_date, { month: "long", ...(day.shoot_date.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) }) : "yet"}</span></span>
          </div>
          <dl className="flex min-w-0 flex-wrap gap-x-10 gap-y-3">
            <div className="max-md:hidden"><dt className="text-sm opacity-80">Client</dt><dd className="text-lg font-bold">{day.resident_id ? <Link to={`/app/residents/${day.resident_id}`} className="focus-ring rounded underline-offset-4 hover:underline">{owner}</Link> : owner}</dd></div>
            <div><dt className="text-sm opacity-80">Call time</dt><dd className="num text-lg font-bold">{callAt(day) ?? "Not set"}</dd></div>
            <div className="min-w-0"><dt className="text-sm opacity-80">Place</dt><dd className="min-w-0 text-lg font-bold">{day.location ? <a href={mapLink(day.location)} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex max-w-full items-start gap-1.5 rounded underline-offset-4 hover:underline"><MapPin className="mt-1 h-[18px] w-[18px] shrink-0" aria-hidden /><span className="min-w-0 break-words">{/^https?:/.test(day.location) ? "Open the map" : day.location}</span></a> : "Not set"}</dd></div>
            <div><dt className="text-sm opacity-80">{draft || live ? "Shots done" : "Shots"}</dt><dd className="num text-lg font-bold">{shots.length ? `${got} of ${shots.length}` : "None yet"}</dd></div>
          </dl>
        </div>
        {(day.status === "shooting" || done) && shots.length > 0 && <span role="img" aria-label={`${got} of ${shots.length} shot`} className="mt-5 flex h-2 gap-1">{[...shots].sort((a, b) => MARKS.findIndex((m) => m[0] === a.outcome) - MARKS.findIndex((m) => m[0] === b.outcome)).sort((a, b) => Number(a.outcome === "planned") - Number(b.outcome === "planned")).map((x) => <span key={x.id} className={cn("h-full flex-1 rounded-sm", x.outcome === "shot" ? "bg-white" : x.outcome === "partly" ? "bg-white/60" : "bg-white/20")} />)}</span>}
        {(main || second || (edit && !done)) && <div className="mt-5 flex flex-wrap gap-2">{main && <button type="button" disabled={busy} onClick={main.run} className="hero-btn focus-ring min-h-12 px-6 text-base font-bold max-md:flex-1">{main.label}</button>}{second && <button type="button" disabled={busy} onClick={second.run} className="focus-ring min-h-12 rounded-lg bg-white/20 px-5 text-base font-bold">{second.label}</button>}{edit && !done && <button type="button" onClick={() => setSheet("plan")} className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-lg bg-white/15 px-5 text-base font-bold"><Pencil className="h-4 w-4" aria-hidden />Change</button>}</div>}
      </section>

      {!done && day.status !== "cancelled" && ok < list.length && day.status !== "shooting" && (
        <section aria-label="Before the day" className="surface mt-3 p-4"><div className="flex flex-wrap items-center gap-x-5 gap-y-1"><h2 className="text-base font-extrabold">{ok} of {list.length} ready</h2>
          <ul className="flex flex-wrap gap-x-1 gap-y-1">{list.map((c) => <li key={c.key}><button type="button" disabled={!edit && !(onCrew && ["shots", "kit"].includes(c.key))} onClick={() => setSheet(goTo[c.key])} className={cn("focus-ring inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-[15px]", c.ok ? "text-ink-soft" : "font-bold text-ink")}>{c.ok ? <Check className="h-4 w-4 text-acc-teal" strokeWidth={3} aria-label="Done" /> : <span aria-label="Missing" className="round h-3.5 w-3.5 rounded-full border-2 border-signal" />}{c.label}</button></li>)}</ul></div></section>)}

      {tabs.length > 1 && <div role="tablist" aria-label="Parts of the day" className="no-scrollbar my-3 flex gap-2 overflow-x-auto p-0.5">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("tab-btn focus-ring shrink-0", tab === k && "hero-ink")}>{l}</button>)}</div>}

      {tab === "money" && <DayMoney day={day} userId={st.userId} canSpend={run || canSeeFinance || isLeadership} seesClient={canSeeFinance || isLeadership} canRemove={canSeeFinance || isLeadership} onSaved={() => void s.refresh()} />}
      {tab === "client" && <div className="grid items-start gap-4 lg:grid-cols-2"><ClientNeedsPanel dayId={day.id} /><Box title="What they thought">{done ? <ShootRating dayId={day.id} residentId={null} status="" readOnly /> : <p className="text-[15px] text-ink-soft">They can rate the shoot once it is wrapped.</p>}</Box></div>}
      {tab === "day" && (
        <div className={cn("grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(310px,1fr)]", tabs.length < 2 && "mt-3")}>
          <Box title="Shot list" hint={run && day.status !== "cancelled" ? add(done ? "Filmed on the spot" : "Add a shot", () => setSheet("add")) : left && live ? `${left} to go` : undefined}>
            {shots.length ? <ol className="divide-y divide-rule">{shots.map((x, n) => { const i = x.item; return (
              <li key={x.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span className="num w-5 shrink-0 text-center text-base font-extrabold text-ink-soft max-md:hidden">{n + 1}</span>
                  <button type="button" onClick={() => openAt(x.id)} className="focus-ring flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-lg text-left"><Cover id={x.content_id} className="!h-[60px] !w-[46px]" />
                    <span className="min-w-0 flex-1"><span className={cn("line-clamp-2 break-words text-base font-bold leading-snug", x.outcome === "missed" && "text-ink-soft")}>{i?.title ?? "A post that was removed"}</span><span className="mt-0.5 block text-sm text-ink-soft">{i ? `${kindWord(i.content_type)}, ${refCode(i.ref_no)}` : ""}{x.outcome === "shot" && x.outcome_at && live ? `, at ${hhmm(x.outcome_at)}` : ""}</span>{(x.footage_where || x.outcome_note) && <span className="mt-0.5 line-clamp-1 block text-sm text-ink-soft">{[x.footage_where, x.outcome_note].filter(Boolean).join(". ")}</span>}</span></button>
                  {onSet && run ? <span className="hidden shrink-0 gap-1.5 md:flex">{MARKS.map(([o, l]) => <button key={o} type="button" aria-pressed={x.outcome === o} onClick={() => void mark(x, o)} className={cn("focus-ring min-h-11 rounded-lg px-3.5 text-[15px] font-bold", x.outcome === o ? (o === "shot" ? "bg-[#1f6b3a] text-white" : "hero-ink") : "bg-paper-sunken text-ink")}>{l}</button>)}</span>
                    : done ? <span className="flex shrink-0 flex-col items-end gap-1 text-sm">{x.outcome !== "shot" && <StatusChip value={OUTCOME_LABEL[x.outcome]} tone={OUTCOME_TONE[x.outcome]} />}{i && <StatusChip {...(({ text, tone }) => ({ value: text, tone }))(statusOf(i, st.around(i)))} />}</span> : <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />}
                </div>
                {i && <div className="mt-2 flex flex-wrap items-center gap-2 md:pl-8"><StatusMenu full={edit} item={i} today={today} shotId={x.id} canEdit={run} onDone={s.refresh} onCancel={() => { setWhy(""); setStop(x.id); }} className="!min-h-9 !text-sm" />
                  <button type="button" onClick={() => openAt(x.id, true)} aria-label={`Crew of ${i.title}`} className="focus-ring inline-flex min-h-9 items-center gap-2 rounded-lg bg-paper-sunken px-2.5 text-sm font-bold">{(st.crew[x.content_id] ?? []).some((c) => c.user_id) ? <Faces people={(st.crew[x.content_id] ?? []).map((c) => st.person(c.user_id))} max={4} /> : <Users className="h-4 w-4" aria-hidden />}{(st.crew[x.content_id] ?? []).filter((c) => !c.user_id && !c.note?.trim()).length ? <span className="text-signal">{(st.crew[x.content_id] ?? []).filter((c) => !c.user_id && !c.note?.trim()).length} to fill</span> : (st.crew[x.content_id] ?? []).length ? "Crew" : "Add crew"}</button>
                  <button type="button" onClick={() => openAt(x.id)} className="focus-ring min-h-9 rounded-lg px-2 text-sm font-bold text-signal">Open</button></div>}
                {onSet && run && <div className="mt-2.5 grid grid-cols-3 gap-2 md:hidden">{MARKS.map(([o, l]) => <button key={o} type="button" aria-pressed={x.outcome === o} onClick={() => void mark(x, o)} className={cn("focus-ring min-h-12 rounded-lg text-[15px] font-bold", x.outcome === o ? (o === "shot" ? "bg-[#1f6b3a] text-white" : "hero-ink") : "bg-paper-sunken text-ink")}>{l}</button>)}</div>}
              </li>); })}</ol> : <p className="text-[15px] text-ink-soft">{done ? "No posts were attached to this day." : "Nothing to film yet. Add the posts you will shoot."}</p>}
          </Box>
          <div className="grid gap-4">
            {day.notes && <Box title="Notes"><p className="whitespace-pre-wrap break-words text-base">{day.notes}</p></Box>}
            <Box title="Crew" hint={edit && shots.length > 0 && !done ? add("Add", () => setSheet("crew")) : undefined}>
              <ul className="divide-y divide-rule">{crew.people.map((p) => <li key={p.user ?? p.name} className="flex min-h-[58px] items-center gap-3 py-2"><WhoPhoto id={p.user} name={p.name} /><span className="min-w-0 flex-1"><Who bare id={p.user} name={p.name} className="block truncate text-base font-bold" /><span className="block text-sm leading-snug text-ink-soft">{p.jobs.join(", ")}{p.shots < shots.length && `, ${p.shots} of ${shots.length} shots`}</span></span>{p.user && p.user !== st.userId && <button type="button" aria-label={`Message ${p.name}`} onClick={() => void openDirectChat(p.user as string).then((t) => go(`/app/chat/${t}`), (e: Error) => toast.error(e.message))} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-paper-sunken"><MessageCircle className="h-5 w-5" aria-hidden /></button>}</li>)}
                {talent.map((t) => <li key={t.id}><Link to={`/app/talent/roster?who=${t.talent_id}`} className="focus-ring flex min-h-[58px] items-center gap-3 rounded-md py-2"><Avatar name={t.name} photo={faces[t.photo ?? ""]} /><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{t.name}</span><span className="block text-sm text-ink-soft">Talent{t.status === "requested" && ", not confirmed yet"}</span></span></Link></li>)}</ul>
              {(isLeadership || has("talent_director")) && !done && <Link to={`/app/talent/roster?book=${day.id}`} className="focus-ring mt-1 inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-bold text-signal"><Plus className="h-5 w-5" aria-hidden />Book talent</Link>}
              {!crew.people.length && !talent.length && <p className="text-[15px] text-ink-soft">{shots.length ? "Nobody yet." : "Add a shot first, then its crew."}</p>}
              {crew.open.length > 0 && !done && <p className="mt-2 text-[15px] font-semibold text-signal">Still needed: {crew.open.join(", ")}</p>}
            </Box>
            <Box title="Kit" hint={run && !done ? add("Choose", () => setSheet("kit")) : undefined}>
              {kit.length ? <ul className="divide-y divide-rule">{kit.map(({ b, g }) => <li key={b.id} className="flex min-h-[52px] items-center gap-3 py-1.5"><span className="min-w-0 flex-1"><span className="block text-base font-bold">{g?.name}{b.qty > 1 && `, ${b.qty}`}</span>{tracks && (b.out_at || g?.condition === "repair") && <span className="block text-sm text-ink-soft">{b.back_at ? `Back at ${hhmm(b.back_at)}` : b.out_at ? `Out since ${hhmm(b.out_at)}${b.out_by ? `, ${st.person(b.out_by)?.name ?? ""}` : ""}` : "Needs repair"}</span>}</span>{tracks && run && (onSet || (b.out_at && !b.back_at)) && (b.back_at ? <Check className="h-5 w-5 text-acc-teal" aria-label="Back in the studio" /> : <button type="button" disabled={busy} onClick={() => void carry([b], !!b.out_at)} className="tab-btn focus-ring shrink-0">{b.out_at ? "Bring back" : "Take out"}</button>)}</li>)}</ul> : <p className="text-[15px] text-ink-soft">No kit chosen.</p>}
              {tracks && run && kit.length > 1 && (out > 0 ? <button type="button" disabled={busy} onClick={() => void carry(kit.filter((x) => x.b.out_at && !x.b.back_at).map((x) => x.b), true)} className={cn(soft, "mt-3 w-full")}>Everything is back</button> : onSet && kit.some((x) => !x.b.out_at) && <button type="button" disabled={busy} onClick={() => void carry(kit.filter((x) => !x.b.out_at).map((x) => x.b), false)} className={cn(soft, "mt-3 w-full")}>Take it all out</button>)}
            </Box>
            <button type="button" onClick={() => setSheet("brief")} className="surface focus-ring flex min-h-[68px] items-center gap-3.5 !p-4 text-left"><span className="hero-ink grid h-11 w-11 shrink-0 place-items-center !rounded-lg"><Send className="h-5 w-5" aria-hidden /></span><span className="min-w-0 flex-1"><span className="block text-base font-bold">The brief</span><span className="block text-sm text-ink-soft">{day.brief_sent_at ? `Sent ${niceDay(new Date(Date.parse(day.brief_sent_at) + 3 * 3600_000).toISOString(), today)}` : "Not sent yet"}</span></span><ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></button>
          </div>
        </div>)}

      <PlanSheet s={s} day={day} open={sheet === "plan"} onClose={() => setSheet(null)} />
      <AddShots s={s} day={day} open={sheet === "add"} onClose={() => setSheet(null)} />
      <KitSheet s={s} day={day} open={sheet === "kit"} onClose={() => setSheet(null)} />
      <CrewSheet s={s} ids={ids} open={sheet === "crew"} onClose={() => setSheet(null)} />
      <BriefSheet s={s} day={day} canSend={edit} open={sheet === "brief"} onClose={() => setSheet(null)} />
      <ShotDialog s={s} day={day} lines={shots} open={openShot} team={toCrew} canRun={run} onSet={onSet} onMark={(x, o) => void mark(x, o)} onOpen={openAt} />
      <Panel title="Cancel the post" sub={shots.find((x) => x.id === stop)?.item?.title} open={!!stop} onClose={() => setStop(null)}><div className="grid gap-4"><Label text="Why?" hint={day.resident_id ? "The client and the handler see these words." : undefined}><textarea rows={3} value={why} onChange={(e) => setWhy(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink" /></Label><button type="button" disabled={busy || !why.trim()} className={red} onClick={async () => { const id = shots.find((x) => x.id === stop)?.content_id; setBusy(true); const { error } = await supabase.rpc("cancel_post", { _id: id as string, _reason: why.trim() }); setBusy(false); if (error) return void toast.error(error.message); toast.success("Cancelled."); setStop(null); setWhy(""); await s.refresh(); }}>Cancel the post</button></div></Panel>
      <Panel title="Wrap the day" sub={left ? undefined : `${got} of ${shots.length} shot`} open={sheet === "wrap"} onClose={() => setSheet(null)}>
        {left > 0 ? <div className="grid gap-4"><p className="text-base">{left === 1 ? "One shot is" : `${left} shots are`} not marked yet. Say what happened to {left === 1 ? "it" : "each one"} first.</p><button type="button" onClick={() => { setSheet(null); setTab("day"); }} className={red}>Mark them</button></div>
          : <div className="grid gap-4"><p className="text-base">What was shot is with editing. {day.resident_id ? "The client will be asked how the day went." : ""}</p>{out > 0 && <p className="text-[15px] font-semibold text-signal">{out} {out === 1 ? "piece" : "pieces"} of kit {out === 1 ? "is" : "are"} still out.</p>}<button type="button" disabled={busy} onClick={() => void call("finish_shoot_day", "Wrapped. Well done.")} className={red}>Wrap the day</button></div>}
      </Panel>
      <Panel title="More" sub={owner} open={sheet === "more"} onClose={() => setSheet(null)}>
        <Link to={`/app/shoots/${day.id}/report`} className={more}><FileText className="h-5 w-5" aria-hidden />Day report</Link>
        {day.resident_id && <Link to={`/app/residents/${day.resident_id}`} className={more}><Camera className="h-5 w-5" aria-hidden />Open {owner}</Link>}
        {edit && (sure ? <div className="mt-2 rounded-lg bg-signal/10 p-4"><p className="text-[15px]">Delete this day for good? Posts that were not filmed go back to waiting. What was spent and its report are deleted with it.</p><div className="mt-3 flex gap-2"><button type="button" disabled={busy} onClick={() => void remove()} className={red}>Delete it</button><button type="button" onClick={() => setSure(false)} className={soft}>Keep it</button></div></div> : <button type="button" onClick={() => setSure(true)} className={cn(more, "text-signal")}><Trash2 className="h-5 w-5" aria-hidden />Delete this day</button>)}
      </Panel>
    </AppShell>
  );
}
