import { Who } from "@/components/people/Who";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, Camera, Check, ExternalLink, Link2, MessageCircle, MoreHorizontal, RotateCcw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { StatusChip } from "@/components/system/StatusChip";
import { Panel } from "@/components/chat/pieces";
import { ShellName } from "@/components/phone/PhonePages";
import CutRoom from "@/components/content/CutRoom";
import { ApproveSheet, ChangesSheet, HandInSheet, SimpleSheet } from "@/components/content/MoveSheets";
import NumbersBox from "@/components/content/NumbersBox";
import PostHistory from "@/components/content/PostHistory";
import PostSteps from "@/components/content/PostSteps";
import PostingBox from "@/components/content/PostingBox";
import StatusMenu from "@/components/content/StatusMenu";
import TeamSheet from "@/components/content/TeamSheet";
import TeamBox from "@/components/content/TeamBox";
import { Box, Faces, Label, ink, kindWord, red, soft } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { openDirectChat } from "@/lib/chat";
import { useCanFix } from "@/hooks/useCanFix";
import { useStudio, type Item } from "@/hooks/useStudio";
import { noteUse } from "@/lib/contentHistory";
import { refCode } from "@/lib/contentFlow";
import { STEPS, stepsFor, editorsOf, isMine, lateDays, stepDue, may, nextMove, niceDay, postDay, statusOf, stepIndex, stopped, webLink, type Act, type Note } from "@/lib/studio";
import { change, changeNotes, mention, startMaking } from "@/lib/studioMoves";
import { dueWords } from "@/lib/team";
import { TYPE_NAMES, wayOf } from "@/lib/making";
import { useUploads } from "@/lib/uploads";
import { cn } from "@/lib/utils";

type Sheet = "handIn" | "changes" | "approve" | "shootDone" | "startShoot" | "idea" | "more" | "stop" | "names" | "team" | "editor" | null;
const TYPES = [...TYPE_NAMES, "Campaign", "Strategy"];
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" }) : null);

/** One post, from idea to numbers. The page shows what this step needs, and whose move it is. */
export default function PostPage() { const { id = "" } = useParams(); return <PostInside id={id} />; }

/** Opened inside another page, such as a shoot day. `above` sits on top of the post, and `shotId` is its line on that day. */
export type Embedded = { above?: ReactNode; shotId?: string; /** Open at the crew. */ team?: boolean; onClose: () => void };
export function PostInside({ id, embedded }: { id: string; embedded?: Embedded }) {
  const go = useNavigate();
  const s = useStudio();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [reviewers, setReviewers] = useState<string[]>([]);
  const item = s.items.find((i) => i.id === id || String(i.ref_no) === id) ?? null;
  useEffect(() => { supabase.from("user_roles").select("user_id, role").in("role", ["founder", "managing_director", "creative_director"] as never).then(({ data }) => setReviewers([...new Set(((data as { user_id: string }[]) ?? []).map((r) => r.user_id))])); }, []);
  const inside = !!embedded, toTeam = !!embedded?.team, here = !!item;
  useEffect(() => { if (toTeam && here) document.getElementById("post-team")?.scrollIntoView({ block: "start" }); }, [toTeam, here]);
  useEffect(() => { if (!inside) window.scrollTo({ top: 0 }); setSheet(null); }, [id, inside]);
  const refresh = s.refresh;
  const onRemarks = useCallback(async (fn: (l: Note[]) => Note[]) => { if (!item) return; await changeNotes(item.id, fn); await refresh(); }, [item?.id, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const nameOf = useCallback((u: string) => s.people.find((p) => p.id === u)?.name ?? "Site 99", [s.people]);
  const up = useUploads().find((u) => u.itemId === item?.id);

  if (!item && embedded) return <p className="py-6 text-base text-ink-soft">{s.ready ? "That post was not found." : "Loading"}</p>;
  if (!item) return <AppShell eyebrow="Content"><Seo title="Content · Site 99" description="One piece of content." path="/app/content" noindex /><div className="surface p-6 text-center"><p className="text-base text-ink-soft">{!s.ready && !s.error ? "Loading" : s.error ? "This could not load. Check your internet." : "That post was not found, or is not yours to see."}</p>{s.error && !s.ready && <button type="button" onClick={() => void s.refresh()} className={cn(red, "mt-4")}>Try again</button>}{s.ready && <Link to="/app/content" className="tab-btn focus-ring mt-4">Back to the pipeline</Link>}</div></AppShell>;
  return <PostView embedded={embedded} key={item.id} item={item} s={s} go={go} sheet={sheet} setSheet={setSheet} reviewers={reviewers} onRemarks={onRemarks} nameOf={nameOf} uploading={!!up && (up.state === "sending" || up.state === "waiting")} />;
}

function PostView({ embedded, item, s, go, sheet, setSheet, reviewers, onRemarks, nameOf, uploading }: { embedded?: Embedded; item: Item; s: ReturnType<typeof useStudio>; go: ReturnType<typeof useNavigate>; sheet: Sheet; setSheet: (s: Sheet) => void; reviewers: string[]; onRemarks: (fn: (l: Note[]) => Note[]) => Promise<void>; nameOf: (id: string) => string; uploading: boolean }) {
  const crew = useMemo(() => s.crew[item.id] ?? [], [s.crew, item.id]);
  const a = s.around(item), me = s.meFor(item), can = (x: Act) => may(x, item, me, crew);
  const client = s.client(item), handler = s.person(a.handler), status = statusOf(item, a), move = nextMove(item, a), mine = isMine(item, a, me), late = lateDays(item, s.today), step = stepIndex(item.stage), off = stopped(item);
  const shoot = s.shoot[item.id], way = wayOf(item.content_type), steps = stepsFor(item), editors = editorsOf(crew, item.content_type), apps = item.resident_id ? s.apps[item.resident_id] ?? [] : [], video = s.video[item.id] ?? null;
  const missing = crew.filter((c) => !c.user_id).length, teamReady = crew.length > 0 && !missing;
  const who = move.who.map((u) => s.person(u)?.name).filter(Boolean).join(" and ");
  const whose = mine ? "Your move" : who || (move.role === "founder" ? "A founder" : move.role === "client" ? client?.name ?? "The client" : move.role === "team" ? "The team" : "");
  const base = { item, me: s.userId ?? "", people: s.staff, onClose: () => setSheet(null), onDone: () => void s.refresh() };
  const quick = async (values: Record<string, unknown>, done: string) => { try { await change(item.id, values); toast.success(done); setSheet(null); await s.refresh(); } catch (e) { toast.error((e as Error).message); } };

  /* The one or two buttons that move this piece on. */
  const acts: { label: string; look: string; run: () => void }[] = [];
  if (can("decideIdea")) acts.push({ label: me.founder ? "Say yes" : "Start planning", look: red, run: () => void quick({ stage: "Approved" }, "Now choose the team.") });
  /* A design goes from its team straight to the designer. Photos and videos plan a shoot first, unless nothing has to be shot. */
  const begin = async () => { try { await startMaking(item); toast.success(way.maker === "designer" ? "It is with the designer." : "It is with the editor."); } catch (e) { toast.error((e as Error).message); } await s.refresh(); };
  const direct = can("startMaking") && !embedded && !item.shoot_at, some = crew.some((c) => c.user_id);
  const make = (look: string) => ({ label: way.shoot ? "No shoot needed" : some ? "Start the design" : "Choose the team", look, run: () => (some ? void begin() : setSheet("team")) });
  if (direct && !way.shoot) acts.push(make(red));
  if (can("teamReady") && way.shoot) acts.push({ label: teamReady ? "The team is ready" : "Choose the team", look: red, run: () => !teamReady ? setSheet("team") : void quick({ stage: "Crewed" }, "Now set the shoot day.") });
  if (direct && way.shoot && some) acts.push(make(soft));
  if (can("teamReady") && !way.shoot && teamReady && !embedded) acts.push({ label: "It needs a shoot first", look: soft, run: () => void quick({ stage: "Crewed" }, "Now set the shoot day.") });
  if (item.stage === "Crewed" && !off && !(embedded && shoot)) acts.push({ label: "Set the shoot day", look: way.shoot ? red : soft, run: () => go(shoot ? `/app/shoots/${shoot.day_id}` : "/app/shoots") });
  const ahead = !!item.shoot_at && item.shoot_at.slice(0, 10) > s.today;
  if (can("startShoot") && !ahead) acts.push({ label: way.still ? "We are shooting" : "We are filming", look: soft, run: () => void quick({ stage: "Shooting" }, way.still ? "Shooting." : "Filming.") });
  if (can("shootDone")) acts.push({ label: "The shoot is done", look: ahead ? soft : red, run: () => setSheet("shootDone") });
  if (item.stage === "Editing" && !off && !editors.length && can("team")) acts.push({ label: "Choose an editor", look: red, run: () => setSheet("editor") });
  else if (can("handIn")) acts.push({ label: "Send for review", look: red, run: () => setSheet("handIn") });
  if (can("decideCut")) { acts.push({ label: "Ask for changes", look: soft, run: () => setSheet("changes") }); acts.push({ label: "Approve", look: red, run: () => setSheet("approve") }); }
  if (can("putBack")) acts.push({ label: "Bring it back", look: red, run: () => void quick({ stage: "Idea" }, "Back as an idea.") });
  if (can("restore")) acts.push({ label: "Restore the post", look: red, run: async () => { const { error } = await supabase.rpc("restore_post", { _id: item.id }); if (error) return void toast.error(error.message); toast.success("Restored."); await s.refresh(); } });

  const showCut = (step >= 2 && step < 5) || !!video || !!item.edit_file_url || item.stage === "Shooting" && can("upload");
  const dates = [item.approved_at, shoot?.date ?? item.shoot_at, item.editor_done_at, item.founder_approved_at, item.posted_at, item.metrics_filled_at ?? null].map((d) => when(d ? (d.length === 10 ? `${d}T12:00:00Z` : d) : null));
  const history = [["Added", item.created_at, <Who key="a" id={item.added_by} name={nameOf(item.added_by ?? "")} />], ["Planned", item.approved_at, item.approved_by ? <Who key="p" id={item.approved_by} name={nameOf(item.approved_by)} /> : ""], [way.still ? "Photographed" : "Filmed", shoot?.date && (step > 1 || shoot.outcome === "shot") ? `${shoot.date}T12:00:00Z` : null, ""], [`${way.noun.replace(/^./, (c) => c.toUpperCase())} sent`, item.editor_done_at, ""], ["Approved", item.founder_approved_at, ""], ["Client answered", item.client_reviewed_at, item.client_review_state === "approved" ? "Yes" : item.client_review_state === "changes" ? "Asked for changes" : ""], ["Went live", item.posted_at, ""], ["Numbers in", item.metrics_filled_at ?? null, ""]].filter((x) => x[1]) as [string, string, ReactNode][];
  /* While it is being made the brief sits right under the next step: on a phone it used to be the last thing on the page. */
  const making = step >= 1 && step <= 3 && !off;
  const brief = (
    <Brief item={item} canEdit={can("details")} ask={crew.some((c) => c.user_id === s.userId) ? [a.handler, item.approved_by, item.added_by].map((u) => s.person(u)).find((p) => p && p.id !== s.userId && s.staff.some((x) => x.id === p.id)) ?? null : null} onSaved={() => void s.refresh()} />
  );
  const team = <div id="post-team" className="scroll-mt-4"><TeamBox item={item} crew={crew} person={s.person} handler={handler} canEdit={can("team") && !off} onChange={() => setSheet("team")} /></div>;
  const due = off ? null : stepDue(item, crew);
  const fix = useCanFix();
  const row = "focus-ring flex min-h-[52px] w-full items-center gap-3.5 rounded-md px-1 text-left text-base font-semibold text-ink";

  const page = (
    <>
      {!embedded && <><Seo title={`${item.title} · Site 99`} description="One piece of content, from idea to numbers." path={`/app/content/${item.ref_no}`} noindex />
      <ShellName name={item.title} />
      <Link to="/app/content" className="focus-ring mb-2 inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-semibold text-ink-soft max-md:hidden"><ArrowLeft className="h-4 w-4" aria-hidden />Content pipeline</Link></>}
      <header className="mb-4 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className={cn("break-words font-extrabold leading-[1.08] tracking-tight", embedded ? "text-[22px] md:text-[28px]" : "text-[34px] max-md:hidden")}>{item.title}</h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[15px] text-ink-soft md:mt-2"><StatusMenu full={s.content} item={item} today={s.today} shotId={embedded?.shotId} canEdit={can("details") || can("restore")} onDone={s.refresh} onCancel={() => setSheet("stop")} /><StatusChip value={status.text} tone={status.tone} />{late > 0 && <StatusChip value={`${late} ${late === 1 ? "day" : "days"} late`} tone="stop" />}{item.resident_id ? <Link to={`/app/residents/${item.resident_id}`} className="font-bold text-ink hover:text-signal">{s.ownerName(item)}</Link> : <b className="text-ink">{s.ownerName(item)}</b>}<span>{kindWord(item.content_type)}</span><span className="num">{refCode(item.ref_no)}</span></div>
        </div>
        <button type="button" onClick={() => setSheet("more")} aria-label="More options" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-paper-sunken"><MoreHorizontal className="h-5 w-5" aria-hidden /></button>
      </header>

      {embedded?.above}
      <ol aria-label="Steps" className={cn("mb-4 grid gap-1 md:gap-2", steps.length === 5 ? "grid-cols-5" : "grid-cols-6")}>
        {steps.map((x) => { const i = STEPS.findIndex((y) => y.key === x.key), done = !off && (i < step || item.stage === "Archived"), now = !off && i === step && item.stage !== "Archived"; return (
          <li key={x.key} aria-current={now ? "step" : undefined} className={cn("min-w-0 rounded-lg px-1 py-2.5 max-md:text-center md:px-3", now ? "hero-ink" : "bg-paper-sunken", !done && !now && "text-ink-soft")}>
            <span className="flex items-center gap-1.5 text-[13px] font-bold max-md:flex-col max-md:gap-1 md:text-[15px]">{!done && <span aria-hidden className={cn("round my-1 h-2 w-2 rounded-full md:hidden", now ? "bg-white" : "bg-ink-faint/50")} />}{done && <Check className="h-4 w-4 shrink-0 text-acc-teal" strokeWidth={3} aria-label="Done" />}{x.label}</span><span className="hidden truncate text-[13px] md:block">{done ? dates[i] ?? "Done" : now ? "Now" : "Later"}</span>
          </li>
        ); })}
      </ol>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(310px,1fr)]">
        <div className="contents lg:grid lg:min-w-0 lg:grid-cols-[minmax(0,1fr)] lg:gap-4">
          <section aria-label="Next step" className={cn("order-1 p-4 md:p-5", mine ? "hero-red" : "hero-ink")}>
            <p className="text-sm font-semibold">{off ? "Stopped" : whose || "Nothing to do now"}</p>
            <h2 className="mt-0.5 text-[22px] font-extrabold leading-tight tracking-tight">{off ? (item.cancelled_reason ? item.cancelled_reason : status.text) : move.what}</h2>
            {item.stage === "Review" && a.clientApproves && item.client_review_state !== "approved" && !off && <p className="mt-1 text-[15px]">{client?.name} approves their own posts. {video ? "They can see it in their portal." : way.still ? "Send it to them, or put a link on it, so they can look." : "Upload the video here so they can watch it."}</p>}
            {item.client_review_state === "changes" && item.client_review_note && <p className="mt-2 text-[15px]">The client said: {item.client_review_note}</p>}
            {due && <p className="mt-1 text-[15px] font-semibold">{Date.parse(due) < Date.now() ? "Late. It was due" : "Due"} {dueWords(due)}</p>}
            {item.stage === "Editing" && !off && editors.length > 0 && can("team") && <button type="button" onClick={() => setSheet("editor")} className="focus-ring mt-1 min-h-10 rounded-md text-[15px] font-bold underline underline-offset-4">Change the editor</button>}
            {item.crew_notes && step < 2 && <p className="mt-2 text-[15px]">{item.crew_notes}</p>}
            {acts.length > 0 && <div className="mt-4 flex flex-wrap gap-2 max-md:hidden">{acts.map((b) => <button key={b.label} type="button" onClick={b.run} className={cn(b.look, (b.look.startsWith(soft) || mine) && "!bg-white !bg-none !text-[#17171b]", mine && b.look.startsWith(soft) && "!bg-white/20 !text-white")}>{b.label}</button>)}</div>}
          </section>
          {making && <div className="order-2">{brief}</div>}
          {item.stage === "Handover" && !off && <Box title="Post it" className="order-2"><PostSteps item={item} video={video} today={s.today} canFinish={can("post")} onDone={() => void s.refresh()} /></Box>}
          {(item.stage === "Posted" || item.stage === "Archived") && <div className="order-2"><NumbersBox item={item} canEdit={can("numbers")} onDone={() => void s.refresh()} /></div>}
          {step === 0 && !off && <div className="order-2">{team}</div>}
          {step === 1 && shoot && !off && !embedded && <Box title="Shoot day" className="order-2" hint={shoot.date ? niceDay(shoot.date, s.today).replace(/^./, (c) => c.toUpperCase()) : "No day yet"}><Link to={`/app/shoots/${shoot.day_id}`} className="focus-ring flex min-h-[60px] items-center gap-3.5 rounded-lg"><span className="hero-ink grid h-12 w-12 shrink-0 place-items-center !rounded-lg"><Camera className="h-6 w-6" aria-hidden /></span><span className="min-w-0 flex-1"><span className="block text-base font-bold">{[shoot.call ? `Call at ${shoot.call}` : "No call time yet", shoot.place].filter(Boolean).join(", ")}</span><span className="block text-sm font-bold text-signal">Open the shoot day</span></span><Faces people={crew.map((c) => s.person(c.user_id))} size="h-8 w-8 text-xs" /></Link></Box>}
          {showCut && !off && <div className="order-3"><CutRoom itemId={item.id} title={item.title} postedAt={item.posted_at} driveUrl={item.edit_file_url} sentDirect={item.sent_direct} remarks={item.edit_remarks} nameOf={nameOf} myName={nameOf(s.userId ?? "")} canUpload={can("upload")} type={item.content_type} canNote={can("note")} canTick={can("note")} onRemarks={onRemarks} onChange={s.refresh} /></div>}
          {step === 0 && <div className="order-3">{brief}</div>}
        </div>
        <div className="contents lg:grid lg:min-w-0 lg:grid-cols-[minmax(0,1fr)] lg:gap-4">
          <div className="order-4"><PostingBox item={item} apps={apps} canEdit={can("details") && !item.posted_at} today={s.today} onSaved={() => void s.refresh()} /></div>
          {step !== 0 && <div className="order-5">{team}</div>}
          {step !== 0 && !making && <div className="order-6">{brief}</div>}
          <div className="order-7 min-w-0"><PostHistory id={item.id} client={client?.name ?? "The client"} nameOf={nameOf} stamp={item} fallback={<Box title="History"><ol className="grid gap-2.5">{history.map(([l, d, w]) => <li key={l} className="flex items-baseline justify-between gap-3 text-[15px]"><span className="font-semibold">{l}</span><span className="text-right text-ink-soft">{w}{w ? ", " : ""}{when(d)}</span></li>)}</ol></Box>} /></div>
        </div>
      </div>
      {acts.length > 0 && <div className={cn("glass sticky z-30", embedded ? "bottom-0" : "bottom-[calc(6.2rem+env(safe-area-inset-bottom))]", "mt-4 flex gap-2 rounded-xl p-2 md:hidden")}>{acts.map((b) => <button key={b.label} type="button" onClick={b.run} className={cn(b.look, "flex-1 !px-3")}>{b.label}</button>)}</div>}

      <HandInSheet {...base} open={sheet === "handIn"} reviewers={reviewers} hasVideo={!!video} uploading={uploading} openNotes={a.openNotes} client={a.clientApproves ? client?.name ?? null : null} />
      <ChangesSheet {...base} open={sheet === "changes"} editors={editors} openNotes={a.openNotes} onNote={(body) => onRemarks((l) => [...l, { at: null, body, by: nameOf(s.userId ?? ""), done: false }])} />
      <ApproveSheet {...base} open={sheet === "approve"} handler={a.handler} apps={apps} openNotes={a.openNotes} forClient={a.clientApproves && item.client_review_state !== "approved" ? client?.name ?? "The client" : null} />
      <SimpleSheet {...base} open={sheet === "shootDone"} title="The shoot is done" note={`It goes to the ${way.maker}, and is ticked off on its shoot day.`} label={`Send it to the ${way.maker}`} to={editors} words={`${mention(item)} is ${way.still ? "photographed" : "filmed"} and ready for you.`} values={{ stage: "Editing" }} done={`It is with the ${way.maker}.`} />
      <TeamSheet canBrief={can("details")} item={item} crew={crew} staff={s.staff} person={s.person} phoneOn={s.phoneOn} me={s.userId} today={s.today} focus={sheet === "editor" ? "editor" : null} open={sheet === "team" || sheet === "editor"} onClose={() => setSheet(null)} onSaved={() => void s.refresh()} />
      <NamesSheet {...base} fix={!can("names")} open={sheet === "names"} clients={s.clients} projects={s.projects} />
      <Panel title="More" sub={item.title} open={sheet === "more"} onClose={() => setSheet(null)}>
        <div className="divide-y divide-rule">
          <button type="button" className={row} onClick={() => { navigator.clipboard.writeText(`${location.origin}/app/content/${item.ref_no}`).then(() => { noteUse(item.id, "link_copied"); toast.success("Link copied."); }).catch(() => toast.error("Copying is blocked here.")); setSheet(null); }}><Link2 className="h-5 w-5" aria-hidden />Copy the link</button>
          {(can("names") || (fix && !off)) && <button type="button" className={row} onClick={() => setSheet("names")}><RotateCcw className="h-5 w-5" aria-hidden />{can("names") ? "Change the name, client or type" : "Change the name or type"}</button>}
          {embedded && <Link to={`/app/content/${item.ref_no}`} className={row}><ExternalLink className="h-5 w-5" aria-hidden />Open its own page</Link>}
          {can("forClient") && a.clientApproves && <button type="button" className={row} onClick={async () => { const { error } = await supabase.rpc("admin_override_client_approval" as never, { _id: item.id, _note: null } as never); if (error) return void toast.error(error.message); toast.success("Approved for the client."); setSheet(null); await s.refresh(); }}><Check className="h-5 w-5" aria-hidden />Approve for the client</button>}
          {can("reject") && <button type="button" className={row} onClick={() => void quick({ stage: "Rejected" }, "Put aside.")}><X className="h-5 w-5" aria-hidden />Not going ahead</button>}
          {can("stop") && <button type="button" className={cn(row, "text-signal")} onClick={() => setSheet("stop")}><Ban className="h-5 w-5" aria-hidden />Cancel the post</button>}
          {can("remove") && <Delete className={cn(row, "text-signal")} onDelete={async () => { const { error } = await supabase.from("content_items").delete().eq("id", item.id); if (error) return void toast.error(error.message); toast.success("Deleted."); if (embedded) embedded.onClose(); await s.refresh(); if (!embedded) go("/app/content"); }} />}
        </div>
      </Panel>
      <StopSheet open={sheet === "stop"} title={item.title} hasClient={!!item.resident_id} onClose={() => setSheet(null)} onStop={async (reason) => { const { error } = await supabase.rpc("cancel_post", { _id: item.id, _reason: reason }); if (error) return void toast.error(error.message); toast.success("Cancelled."); setSheet(null); await s.refresh(); }} />
    </>
  );
  return embedded ? page : <AppShell eyebrow="Content">{page}</AppShell>;
}

function Delete({ className, onDelete }: { className: string; onDelete: () => Promise<void> }) {
  const [sure, setSure] = useState(false);
  return <button type="button" className={className} onClick={() => (sure ? void onDelete() : setSure(true))}><Trash2 className="h-5 w-5" aria-hidden />{sure ? "Press again to delete it for good" : "Delete"}</button>;
}
function StopSheet({ open, title, hasClient, onClose, onStop }: { open: boolean; title: string; hasClient: boolean; onClose: () => void; onStop: (r: string) => Promise<void> }) {
  const [why, setWhy] = useState("");
  return <Panel title="Cancel the post" sub={title} open={open} onClose={onClose}><div className="grid gap-4"><Label text="Why?" hint={hasClient ? "The client and the handler see these words." : undefined}><textarea rows={3} value={why} onChange={(e) => setWhy(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink" /></Label><button type="button" disabled={!why.trim()} onClick={() => void onStop(why.trim())} className={red}>Cancel the post</button></div></Panel>;
}
function NamesSheet({ fix, item, open, onClose, onDone, clients, projects }: { fix: boolean; item: Item; open: boolean; onClose: () => void; onDone: () => void; clients: { id: string; name: string }[]; projects: { id: string; title: string }[] }) {
  const [title, setTitle] = useState(item.title), [owner, setOwner] = useState(item.resident_id ? `r:${item.resident_id}` : item.project_id ? `p:${item.project_id}` : ""), [type, setType] = useState(item.content_type);
  const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink";
  return <Panel title={fix ? "Name and type" : "Name, client and type"} sub={fix ? "Only founders can change these after planning." : "These lock once planning starts."} open={open} onClose={onClose}><div className="grid gap-4">
    <Label text="Name"><input value={title} onChange={(e) => setTitle(e.target.value)} className={f} /></Label>
    {!fix && <Label text="Client or project"><select value={owner} onChange={(e) => setOwner(e.target.value)} className={f}><option value="">No one yet</option><optgroup label="Clients">{clients.map((c) => <option key={c.id} value={`r:${c.id}`}>{c.name}</option>)}</optgroup><optgroup label="Projects">{projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.title}</option>)}</optgroup></select></Label>}
    <Label text="Type"><select value={type} onChange={(e) => setType(e.target.value)} className={f}>{[...new Set([type, ...TYPES])].map((t) => <option key={t}>{t}</option>)}</select></Label>
    <button type="button" disabled={!title.trim()} className={ink} onClick={async () => { try { if (fix) { const { error } = await supabase.rpc("founder_fix_post" as never, { _id: item.id, _title: title.trim(), _type: type } as never) as { error: { message: string } | null }; if (error) throw new Error(error.message); } else await change(item.id, { title: title.trim(), content_type: type, resident_id: owner.startsWith("r:") ? owner.slice(2) : null, project_id: owner.startsWith("p:") ? owner.slice(2) : null }); toast.success("Saved."); onClose(); onDone(); } catch (e) { toast.error((e as Error).message); } }}>Save</button>
  </div></Panel>;
}
function Brief({ item, canEdit, ask, onSaved }: { item: Item; canEdit: boolean; /** Who somebody on the team can ask when nothing is written. */ ask?: { id: string; name: string } | null; onSaved: () => void }) {
  const go = useNavigate();
  const [open, setOpen] = useState(false), [notes, setNotes] = useState(item.notes ?? ""), [link, setLink] = useState(item.link ?? "");
  const url = webLink(item.link);
  return (
    <Box title="Brief" hint={canEdit && <button type="button" onClick={() => { setNotes(item.notes ?? ""); setLink(item.link ?? ""); setOpen((v) => !v); }} className="focus-ring min-h-9 rounded-md font-bold text-signal">{open ? "Close" : item.notes || item.link ? "Change" : "Add"}</button>}>
      {open ? <div className="grid gap-4"><Label text="What is it about?"><textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label><Label text="A link to follow or copy" hint={link && !webLink(link) ? "That is not a web link yet." : undefined}><input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" /></Label>
        <button type="button" disabled={!!link.trim() && !webLink(link)} className={ink} onClick={async () => { try { await change(item.id, { notes: notes.trim() || null, link: webLink(link) }); toast.success("Saved."); setOpen(false); onSaved(); } catch (e) { toast.error((e as Error).message); } }}>Save</button></div>
        : <><p className="whitespace-pre-wrap break-words text-base">{item.notes || <span className="text-[15px] text-ink-soft">Nobody has written what to do yet.</span>}</p>{!item.notes && !url && ask && <button type="button" onClick={async () => { try { go(`/app/chat/${await openDirectChat(ask.id)}`); } catch { toast.error("That chat could not open."); } }} className="tab-btn focus-ring mt-3 !min-h-12 !text-base"><MessageCircle className="h-5 w-5" aria-hidden />Ask {ask.name.split(" ")[0]}</button>}{url && <a href={url} target="_blank" rel="noopener noreferrer" className="tab-btn focus-ring mt-3"><ExternalLink className="h-4 w-4" aria-hidden />Open the example</a>}</>}
    </Box>
  );
}
