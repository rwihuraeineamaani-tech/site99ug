import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Avatar } from "@/components/system/MyAvatar";
import { Label, red } from "@/components/content/bits";
import type { CrewRow, Item, Person } from "@/hooks/useStudio";
import { CREW_ROLES } from "@/lib/contentFlow";
import { wayOf } from "@/lib/making";
import { change } from "@/lib/studioMoves";
import { isEditorRole, postDay } from "@/lib/studio";
import { addDays } from "@/lib/calendarFeed";
import { alertWords, changed, roleName, saveRole, saveTeam, toJob, whoIsTold, type Job } from "@/lib/team";
import { cn } from "@/lib/utils";

const f = "field min-h-12 w-full min-w-0 !bg-paper-raised text-base font-normal text-ink";
/** Change who does what, and by when. Nothing is saved, and nobody is told, until the button is pressed. */
export default function TeamSheet({ canBrief, item, crew, staff, person, phoneOn, me, today, focus, open, onClose, onSaved }: { /** May write the brief. */ canBrief?: boolean; item: Item; crew: CrewRow[]; staff: Person[]; person: (id: string | null) => Person | null; phoneOn: (id: string) => boolean; me: string | null; today: string; focus: "editor" | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [before, setBefore] = useState<Job[]>([]), [jobs, setJobs] = useState<Job[]>([]), [busy, setBusy] = useState(false), n = useRef(0), spot = useRef<HTMLSelectElement>(null);
  const [words, setWords] = useState(""), asks = !!canBrief && item.stage !== "Posted" && item.stage !== "Archived" && !item.notes?.trim();
  const blank = (role: string): Job => ({ key: `new${n.current++}`, id: null, role, user_id: null, day: "", time: "18:00" });
  useEffect(() => { if (!open) return; setWords(""); const l = crew.map(toJob); setBefore(l); setJobs(focus === "editor" && !l.some((j) => isEditorRole(j.role, item.content_type)) ? [...l, blank(wayOf(item.content_type).maker === "designer" ? "Designer" : "Editor")] : l); if (focus) window.setTimeout(() => spot.current?.focus(), 250); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (key: string, v: Partial<Job>) => setJobs((l) => l.map((j) => (j.key === key ? { ...j, ...v } : j)));
  const over = item.stage === "Posted" || item.stage === "Archived";
  const told = useMemo(() => (over ? [] : whoIsTold(before, jobs, me)), [before, jobs, me, over]);
  const names = (ids: string[]) => ids.map((u) => person(u)?.name ?? "Someone").join(", ");
  const quiet = told.filter((u) => !phoneOn(u)), noName = jobs.some((j) => !roleName(j.role).trim()), post = postDay(item), first = jobs.find((j) => isEditorRole(j.role, item.content_type))?.key;
  const quick = [["Today", today], ["Tomorrow", addDays(today, 1)], ...(post && addDays(post, -1) > addDays(today, 1) ? [["Day before posting", addDays(post, -1)]] : [])] as [string, string][];
  const save = async () => {
    setBusy(true);
    try { if (asks && words.trim()) await change(item.id, { notes: words.trim() }); const c = await saveTeam(item.id, before, jobs.map((j) => ({ ...j, role: saveRole(j.role.trim()) }))); toast.success(["Team saved.", alertWords(c)].filter(Boolean).join(" ")); onClose(); onSaved(); } catch (e) { toast.error((e as Error).message); onSaved(); } finally { setBusy(false); }
  };
  return (
    <Panel title="Change the team" sub={item.title} open={open} onClose={onClose}>
      <div className="grid gap-3">
        {jobs.map((j) => { const p = person(j.user_id), own = /^Other:/.test(j.role) || !(CREW_ROLES as readonly string[]).includes(j.role), away = j.user_id && !staff.some((x) => x.id === j.user_id); return (
          <div key={j.key} role="group" aria-label={roleName(j.role) || "New job"} className="grid gap-2.5 rounded-xl bg-paper-sunken p-3">
            <div className="flex items-center gap-2.5">
              {p ? <Avatar name={p.name} photo={p.photo} /> : <span aria-hidden className="round grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-dashed border-rule-strong text-ink-faint">?</span>}
              <select ref={j.key === first ? spot : undefined} aria-label="Person" value={j.user_id ?? ""} onChange={(e) => set(j.key, { user_id: e.target.value || null })} className={cn(f, "font-semibold", !j.user_id && "!border-signal")}>
                <option value="">Choose a person</option>
                {away && <option value={j.user_id as string}>{p?.name ?? "Someone"}, no longer on the team</option>}
                {staff.map((x) => <option key={x.id} value={x.id}>{x.name}{x.title ? `, ${x.title}` : ""}</option>)}
              </select>
              <button type="button" aria-label={`Remove ${roleName(j.role) || "this job"}`} onClick={() => setJobs((l) => l.filter((x) => x.key !== j.key))} className="focus-ring grid h-11 w-10 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-signal"><Trash2 className="h-5 w-5" aria-hidden /></button>
            </div>
            <div className={cn("grid gap-2.5", own && "grid-cols-2")}>
              <Label text="Job"><select value={own ? "Other" : j.role} onChange={(e) => set(j.key, { role: e.target.value === "Other" ? "Other: " : e.target.value })} className={cn(f, "mt-1")}>{CREW_ROLES.map((r) => <option key={r} value={r}>{r === "Other" ? "Something else" : r}</option>)}</select></Label>
              {own && <Label text="Which job?"><input value={roleName(j.role)} maxLength={50} placeholder="Like Driver" onChange={(e) => set(j.key, { role: `Other: ${e.target.value}` })} className={cn(f, "mt-1")} /></Label>}
            </div>
            {!over && <div className="grid gap-2.5">
              <div role="group" aria-label="Finish by" className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-sm font-semibold text-ink-soft">Finish by</span>{quick.map(([l, d]) => <button key={l} type="button" aria-pressed={j.day === d} onClick={() => set(j.key, { day: j.day === d ? "" : d })} className={cn("tab-btn focus-ring !px-3 !text-sm", j.day === d && "hero-ink")}>{l}</button>)}{!j.day && <button type="button" onClick={() => set(j.key, { day: addDays(today, 2) })} className="tab-btn focus-ring !px-3 !text-sm">Another day</button>}</div>
              {j.day && <div className="grid grid-cols-[1.4fr_1fr] gap-2.5"><input type="date" aria-label="Day to finish by" value={j.day} onChange={(e) => set(j.key, { day: e.target.value })} className={f} /><input type="time" aria-label="Time to finish by" value={j.time} onChange={(e) => set(j.key, { time: e.target.value })} className={f} /></div>}
            </div>}
          </div>
        ); })}
        {asks && jobs.length > 0 && <Label text="What should they do?" hint="They see this first when they open it. There is no brief yet."><textarea rows={3} value={words} onChange={(e) => setWords(e.target.value)} placeholder="What it is about, where the footage is, and anything to copy" className="field mt-1 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label>}
        {!jobs.length && <p className="py-2 text-[15px] text-ink-soft">Nobody is on this yet.</p>}
        <button type="button" onClick={() => setJobs((l) => [...l, blank(CREW_ROLES.find((r) => r !== "Other" && r !== "Lead" && !l.some((j) => j.role === r)) ?? "Editor")])} className="tab-btn focus-ring !min-h-12 !text-base"><Plus className="h-5 w-5" aria-hidden />Add a person</button>
        <div className="sticky -bottom-6 z-10 -mx-5 -mb-6 grid gap-2.5 border-t border-rule bg-paper-raised px-5 pb-6 pt-3">
          <p aria-live="polite" className="flex items-start gap-2 text-[15px] leading-snug"><Bell className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden />{over ? "This post is out, so nobody gets an alert. It changes who is credited for it." : told.length ? `${names(told)} will get an alert now.` : "Nobody gets an alert for this."}</p>
          {quiet.length > 0 && <p className="flex items-start gap-2 text-sm leading-snug text-ink-soft"><BellOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{names(quiet)} {quiet.length === 1 ? "has" : "have"} phone alerts off, so {quiet.length === 1 ? "sees" : "see"} it in the app only.</p>}
          <button type="button" disabled={busy || noName || (!changed(before, jobs) && !(asks && words.trim()))} onClick={() => void save()} className={red}>{busy ? "Saving" : told.length ? "Save and tell them" : "Save the team"}</button>
        </div>
      </div>
    </Panel>
  );
}
