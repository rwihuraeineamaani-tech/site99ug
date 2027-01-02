import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarPlus, ExternalLink, Lightbulb, Pencil, Upload } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { StatusChip } from "@/components/system/StatusChip";
import { Panel } from "@/components/chat/pieces";
import { Box, ink, kindWord, Label, red, soft } from "@/components/content/bits";
import FileMark from "@/components/files/FileMark";
import { DateTile } from "@/components/phone/PhonePages";
import { area, EditPlan, NewPlan, NewVersion } from "@/components/plans/PlanForms";
import { AddIdeas, SetShoots } from "@/components/plans/PlanWork";
import { PlanLine } from "@/pages/app/Plans";
import { usePlans } from "@/hooks/usePlans";
import { supabase } from "@/integrations/supabase/client";
import { kindName, kindOf, showFile, sizeName } from "@/lib/files";
import { wayOf } from "@/lib/making";
import { clientSigned, family, isProspect, joinPlan, KIND, loadVersions, periodName, PLAN_BUCKET, planDoc, progress, setStatus, STATUS, timing, type PlanFile, type PlanStatus } from "@/lib/plans";
import { dayStatus } from "@/lib/shoots";
import { niceDay, postDay, statusOf, stopped } from "@/lib/studio";
import { cn } from "@/lib/utils";

/** The files of one version. Pictures show as pictures, everything else as a file that opens in the app. */
function FilesOf({ files, link }: { files: PlanFile[]; link: string | null }) {
  const pics = files.filter((f) => kindOf(f.name, f.type) === "image"), rest = files.filter((f) => !pics.includes(f));
  const { data: url } = useQuery({ queryKey: ["plan-pics", pics.map((f) => f.path).join("|")], enabled: pics.length > 0, staleTime: 3000_000, queryFn: async () => { const { data } = await supabase.storage.from(PLAN_BUCKET).createSignedUrls(pics.map((f) => f.path), 3600); return Object.fromEntries((data ?? []).map((d) => [d.path ?? "", d.signedUrl])) as Record<string, string>; } });
  return (
    <div className="grid gap-2.5">
      {rest.map((f) => <button key={f.path} type="button" onClick={() => showFile(planDoc(f))} className="focus-ring flex min-h-[68px] items-center gap-3.5 rounded-lg bg-paper-sunken p-3 text-left"><FileMark name={f.name} type={f.type} /><span className="min-w-0 flex-1"><span className="line-clamp-2 break-words text-base font-bold leading-snug">{f.name}</span><span className="num text-sm text-ink-soft">{kindName(f.name, f.type)}, {sizeName(f.size)}</span></span><span className="text-[15px] font-bold text-signal">Open</span></button>)}
      {link && <a href={link} target="_blank" rel="noopener noreferrer" className="focus-ring flex min-h-[56px] items-center gap-3 rounded-lg bg-paper-sunken p-3 text-base font-bold"><ExternalLink className="h-5 w-5 shrink-0" aria-hidden /><span className="min-w-0 truncate">{link.replace(/^https?:\/\/(www\.)?/, "")}</span></a>}
      {pics.length > 0 && <div className={cn("grid gap-2.5", pics.length > 1 && "grid-cols-2 xl:grid-cols-3")}>{pics.map((f) => <button key={f.path} type="button" aria-label={`Open ${f.name}`} onClick={() => showFile(planDoc(f))} className="focus-ring overflow-hidden rounded-lg bg-paper-sunken">{url?.[f.path] ? <img src={url[f.path]} alt={f.name} loading="lazy" className={cn("w-full object-cover object-top", pics.length > 1 ? "aspect-[4/5]" : "max-h-[70vh] object-contain")} /> : <span className="block aspect-[4/5] animate-pulse" />}</button>)}</div>}
    </div>
  );
}

/** One board or plan: what it says, every version, and the ideas and shoot days made from it. */
export default function PlanPage() {
  const { id = "" } = useParams(), go = useNavigate(), p = usePlans(), { st, s } = p, plan = p.plans.find((x) => x.id === id);
  const [open, setOpen] = useState<"version" | "edit" | "ideas" | "shoots" | "board" | "changes" | "signed" | null>(null), [seen, setSeen] = useState<number | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [all, setAll] = useState(false);
  const v = useQuery({ queryKey: ["plan-versions", id], enabled: !!plan, queryFn: () => loadVersions(id) });
  const mine = useMemo(() => {
    if (!plan) return { items: [], days: [], loose: [], boards: [] };
    const ids = family(plan, p.plans), has = (x: unknown) => { const k = (x as { plan_id?: string | null }).plan_id; return !!k && ids.has(k); };
    return {
      items: st.items.filter((i) => has(i) && !stopped(i)).sort((a, b) => (postDay(a) ?? "9999").localeCompare(postDay(b) ?? "9999") || a.ref_no - b.ref_no),
      days: s.days.filter((d) => has(d) && d.status !== "cancelled").sort((a, b) => (a.shoot_date ?? "9999").localeCompare(b.shoot_date ?? "9999")),
      loose: st.items.filter((i) => { const d = postDay(i); return i.resident_id === plan.resident_id && !(i as { plan_id?: string | null }).plan_id && !stopped(i) && !!d && d >= plan.starts_on && d <= plan.ends_on; }),
      boards: p.plans.filter((x) => x.parent_id === plan.id && !x.archived_at).sort((a, b) => a.starts_on.localeCompare(b.starts_on)),
    };
  }, [plan, p.plans, st.items, s.days]);
  const run = async (fn: () => Promise<unknown>, done: string) => { setBusy(true); try { await fn(); toast.success(done); setOpen(null); await p.refresh(); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  const shell = (title: string, body: React.ReactNode) => <AppShell eyebrow="Content"><Seo title={`${title} · Site 99`} description="A vision board or content plan." path={`/app/plans/${id}`} noindex />{body}</AppShell>;
  if (!plan) return shell("Plan", p.loading ? <p className="py-10 text-base text-ink-soft">Loading the plan.</p> : <p className="surface p-6 text-base text-ink-soft">{p.error ? `This did not load. ${p.error.message}` : "This plan was not found."} <Link to="/app/plans" className="font-bold text-signal">See every plan</Link></p>);

  const client = st.clients.find((c) => c.id === plan.resident_id), status = STATUS[plan.status], time = timing(plan, st.today), lines = progress(plan, p.plans, st.items as never, s.days as never), cur = v.data?.find((x) => x.version === (seen ?? plan.version)), parent = p.plans.find((x) => x.id === plan.parent_id);
  const say = (to: PlanStatus, done: string) => void run(() => setStatus(plan.id, to), done), when = (iso: string) => niceDay(new Date(Date.parse(iso) + 3 * 36e5).toISOString().slice(0, 10), st.today), who = (u: string | null) => st.person(u)?.name ?? "Someone";
  const dates = mine.days.filter((d) => ["draft", "confirmed", "shooting"].includes(d.status)), shown = all ? mine.items : mine.items.slice(0, 30);
  const film = (content: string, day: string) => void run(async () => { const { error } = await (day ? supabase.rpc("add_to_shoot_day" as never, { _day_id: day, _content_id: content } as never) : supabase.rpc("remove_from_shoot_day" as never, { _content_id: content } as never)) as { error: { message: string } | null }; if (error) throw new Error(error.message); }, day ? "It is on that shoot day." : "Taken off the shoot day.");

  return shell(plan.title, (
    <>
      <Link to="/app/plans" className="press focus-ring mb-4 inline-flex items-center gap-2 text-sm text-ink-soft max-md:hidden"><ArrowLeft className="h-3.5 w-3.5" aria-hidden />All plans and boards</Link>
      <section aria-label="About this" className="hero-ink p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><p className="text-[15px] font-semibold"><Link to={`/app/residents/${plan.resident_id}?tab=plans`} className="focus-ring rounded underline underline-offset-4">{client?.name ?? "Client"}</Link>, {KIND[plan.kind].toLowerCase()}</p>
            <h1 className="mt-1 break-words text-[1.7rem] font-extrabold leading-tight tracking-tight md:text-4xl">{plan.title}</h1>
            <p className="mt-1.5 text-base">{periodName(plan.starts_on, plan.ends_on)}. {time.text}.</p>
            {parent && <p className="mt-1 text-[15px]">Part of <Link to={`/app/plans/${parent.id}`} className="focus-ring rounded font-bold underline underline-offset-4">{parent.title}</Link></p>}</div>
          <div className="flex flex-wrap items-center gap-2.5"><span className="num text-base font-extrabold">{plan.version ? `Version ${plan.version}` : "No file yet"}</span>{plan.version > 0 && <StatusChip value={status.text} tone={status.tone} />}{isProspect({ status: client?.prospect ? "Not signed yet" : null }) && <StatusChip value="Not signed yet" tone="violet" />}</div>
        </div>
        {plan.status_note && <p className="mt-3 max-w-2xl text-base">They asked: {plan.status_note}</p>}
        {plan.approved_version && plan.approved_version < plan.version ? <p className="mt-2 text-[15px]">The client approved version {plan.approved_version}. This one is newer.</p> : null}
      </section>
      {p.write && <div className="mt-3 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
        {plan.version ? <><button type="button" onClick={() => setOpen("ideas")} className={red}><Lightbulb className="h-5 w-5 shrink-0 max-md:hidden" aria-hidden />Add ideas</button><button type="button" onClick={() => setOpen("shoots")} className={ink}><CalendarPlus className="h-5 w-5 shrink-0 max-md:hidden" aria-hidden />Set shoot days</button><button type="button" onClick={() => setOpen("version")} className={soft}><Upload className="h-5 w-5 shrink-0 max-md:hidden" aria-hidden />New version</button></>
          : <><button type="button" onClick={() => setOpen("version")} className={red}><Upload className="h-5 w-5" aria-hidden />Add the file</button><button type="button" onClick={() => setOpen("ideas")} className={soft}>Add ideas</button><button type="button" onClick={() => setOpen("shoots")} className={soft}>Set shoot days</button></>}
        <button type="button" onClick={() => setOpen("edit")} className={soft}><Pencil className="h-4 w-4 shrink-0 max-md:hidden" aria-hidden />Details</button>
      </div>}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Box title={cur ? `Version ${cur.version}` : "The file"} hint={cur ? `${who(cur.created_by)}, ${when(cur.created_at)}` : undefined}>
            {v.isError ? <p role="alert" className="text-base font-semibold text-signal">The versions did not load.</p> : cur ? <>{cur.version !== plan.version && <p className="mb-3 rounded-lg bg-paper-sunken p-3 text-[15px]">You are looking at an old version. <button type="button" onClick={() => setSeen(null)} className="focus-ring rounded font-bold text-signal">See version {plan.version}</button></p>}{cur.note && <p className="mb-3 text-base">{cur.note}</p>}<FilesOf files={cur.files ?? []} link={cur.link} /></> : <p className="text-base text-ink-soft">{plan.version ? "Loading." : "Nothing has been uploaded yet."}</p>}
          </Box>
          <Box title="Ideas from this" hint={mine.items.length ? String(mine.items.length) : undefined}>
            {mine.loose.length > 0 && p.write && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper-sunken p-3 text-[15px]"><span>{mine.loose.length} {mine.loose.length === 1 ? "post" : "posts"} already planned for these dates {mine.loose.length === 1 ? "is" : "are"} not counted here.</span><button type="button" disabled={busy} onClick={() => void run(() => joinPlan(plan.id, mine.loose.map((i) => i.id)), "Counted here now.")} className="tab-btn focus-ring">{mine.loose.length === 1 ? "Count it" : "Count them"}</button></div>}
            {shown.length ? <ul className="divide-y divide-rule">{shown.map((i) => { const on = st.shoot[i.id], d = postDay(i), x = statusOf(i, st.around(i)), can = st.content && wayOf(i.content_type).shoot && ["Approved", "Crewed", "Scheduled"].includes(i.stage) && dates.length > 0; return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"><Link to={`/app/content/${i.ref_no}`} className="focus-ring min-w-0 flex-1 basis-56 rounded"><span className="line-clamp-2 text-base font-bold leading-snug">{i.title}</span><span className="block text-sm text-ink-soft">{kindWord(i.content_type)}{d ? `, goes out ${niceDay(d, st.today)}` : ", no day yet"}</span></Link>
                <StatusChip value={x.text} tone={x.tone} />
                {can && <select aria-label={`Shoot day for ${i.title}`} disabled={busy} value={on && on.outcome === "planned" ? on.day_id : ""} onChange={(e) => film(i.id, e.target.value)} className="field min-h-11 w-full text-[15px] sm:w-56"><option value="">Choose a shoot day</option>{dates.map((y) => <option key={y.id} value={y.id}>{y.shoot_date ? `Film ${niceDay(y.shoot_date, st.today)}` : "No date yet"}</option>)}{on && on.outcome === "planned" && !dates.some((y) => y.id === on.day_id) && <option value={on.day_id}>{on.date ? `Film ${niceDay(on.date, st.today)}` : "No date yet"}</option>}</select>}
              </li>); })}</ul> : <p className="text-base text-ink-soft">No ideas added yet. Paste them in from the {plan.kind === "board" ? "board" : "plan"}, one on each line.</p>}
            {mine.items.length > shown.length && <button type="button" onClick={() => setAll(true)} className={cn(soft, "mt-3 w-full")}>Show all {mine.items.length}</button>}
          </Box>
        </div>
        <aside className="grid min-w-0 gap-4">
          {p.write && plan.version > 0 && <Box title="What the client said"><div className="grid gap-2">
            {plan.status === "draft" && <button type="button" disabled={busy} onClick={() => say("sent", "Marked as with the client.")} className={ink}>I sent it to them</button>}
            {plan.status !== "approved" && <button type="button" disabled={busy} onClick={() => say("approved", `Version ${plan.version} is approved.`)} className={plan.status === "sent" ? ink : soft}>They approved it</button>}
            {(plan.status === "sent" || plan.status === "draft") && <button type="button" disabled={busy} onClick={() => { setNote(""); setOpen("changes"); }} className={soft}>They want changes</button>}
            {plan.status === "approved" && <><p className="text-base">Version {plan.version} was approved {plan.approved_at ? when(plan.approved_at) : ""}.</p><button type="button" disabled={busy} onClick={() => say("sent", "Back to waiting for the client.")} className={soft}>Undo</button></>}
          </div></Box>}
          <Box title="How far we are"><dl className="grid gap-3.5">{lines.filter((l) => l.want || l.have || ["videos", "posts"].includes(l.key)).map((l) => <div key={l.key}><div className="flex items-baseline justify-between gap-3 text-base"><dt>{l.label}</dt><dd className="num font-extrabold">{l.have}{l.want ? <span className="font-semibold text-ink-soft"> of {l.want}</span> : null}</dd></div>{l.want > 0 && <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-sunken"><div className={cn("h-full rounded-full", l.have >= l.want ? "bg-emerald-600" : "bg-signal")} style={{ width: `${Math.min(100, (l.have / l.want) * 100)}%` }} /></div>}</div>)}</dl>{!lines.some((l) => l.want) && <p className="mt-3 text-[15px] text-ink-soft">Press Details to set how many each month.</p>}</Box>
          <Box title="Shoot days" hint={mine.days.length ? String(mine.days.length) : undefined}>{mine.days.length ? <ul className="divide-y divide-rule">{mine.days.map((d) => { const x = dayStatus(d, st.today), n = s.shots.filter((y) => y.shoot_day_id === d.id).length; return <li key={d.id}><Link to={`/app/shoots/${d.id}`} className="focus-ring flex min-h-[68px] items-center gap-3 rounded-md py-2.5"><DateTile date={d.shoot_date} /><span className="min-w-0 flex-1"><span className="num block text-base font-bold">{n ? `${n} ${n === 1 ? "idea" : "ideas"}` : "No ideas yet"}</span><span className="mt-1 block"><StatusChip value={x.text} tone={x.tone} /></span></span></Link></li>; })}</ul> : <p className="text-base text-ink-soft">None set yet.</p>}</Box>
          {plan.kind === "plan" && <Box title="Vision boards">{mine.boards.length ? <ul className="divide-y divide-rule">{mine.boards.map((b) => <li key={b.id}><Link to={`/app/plans/${b.id}`} className="focus-ring flex min-h-[60px] items-center justify-between gap-3 rounded-md py-2"><span className="min-w-0"><span className="block truncate text-base font-bold">{periodName(b.starts_on, b.ends_on)}</span><span className="num text-sm text-ink-soft">{b.version ? `Version ${b.version}` : "No file yet"}</span></span>{b.version > 0 && <StatusChip value={STATUS[b.status].text} tone={STATUS[b.status].tone} />}</Link></li>)}</ul> : <p className="text-base text-ink-soft">None for this plan yet.</p>}{p.write && <button type="button" onClick={() => setOpen("board")} className={cn(soft, "mt-3 w-full")}>Add a month's board</button>}</Box>}
          <Box title="Every version">{v.data?.length ? <ol className="grid gap-1.5">{v.data.map((x) => <li key={x.id}><button type="button" aria-pressed={x === cur} onClick={() => setSeen(x.version === plan.version ? null : x.version)} className={cn("focus-ring w-full rounded-lg p-3 text-left", x === cur ? "bg-paper-sunken ring-1 ring-rule-strong" : "hover:bg-paper-sunken")}><span className="flex items-center justify-between gap-2"><b className="num text-base">Version {x.version}</b>{plan.approved_version === x.version && <StatusChip value="Client approved" tone="teal" />}</span><span className="block text-sm text-ink-soft">{who(x.created_by)}, {when(x.created_at)}</span>{x.note && <span className="mt-0.5 block text-[15px]">{x.note}</span>}</button></li>)}</ol> : <p className="text-base text-ink-soft">The first version shows here.</p>}</Box>
          {client?.prospect && <Box title="Not signed yet"><p className="text-base text-ink-soft">They are kept out of invoices and the active clients. When they sign, everything here stays with them.</p>{p.signs && <button type="button" onClick={() => setOpen("signed")} className={cn(ink, "mt-3 w-full")}>They signed</button>}</Box>}
        </aside>
      </div>

      <NewVersion p={p} plan={plan} open={open === "version"} onClose={() => setOpen(null)} onSaved={() => setSeen(null)} />
      <EditPlan p={p} plan={plan} open={open === "edit"} onClose={() => setOpen(null)} />
      <AddIdeas p={p} plan={plan} open={open === "ideas"} onClose={() => setOpen(null)} />
      <SetShoots p={p} plan={plan} open={open === "shoots"} onClose={() => setOpen(null)} />
      <NewPlan p={p} open={open === "board"} onClose={() => setOpen(null)} client={plan.resident_id} kind="board" month={plan.starts_on > st.today ? plan.starts_on : undefined} />
      <Panel title="What should change?" open={open === "changes"} onClose={() => setOpen(null)}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => setStatus(plan.id, "changes", note), "Saved. Upload the next version when it is ready."); }}><Label text="What they asked for"><textarea autoFocus rows={3} value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} className={area} /></Label><button type="submit" disabled={busy || !note.trim()} className={red}>Save</button></form></Panel>
      <Panel title={`${client?.name ?? "The client"} signed?`} open={open === "signed"} onClose={() => setOpen(null)}><div className="grid gap-4"><p className="text-base">They become a client and their onboarding list starts. Their plans, ideas and shoot days stay as they are.</p><button type="button" disabled={busy} onClick={() => void run(async () => { await clientSigned(plan.resident_id); go(`/app/residents/${plan.resident_id}?tab=onboarding`); }, "Welcome to them. Onboarding has started.")} className={red}>Yes, they signed</button><button type="button" onClick={() => setOpen(null)} className={soft}>Not yet</button></div></Panel>
    </>
  ));
}
