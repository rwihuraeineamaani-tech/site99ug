import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Label, red } from "@/components/content/bits";
import { alertWords, dayOf, saveTaskPeople, staffOptions, timeOf, toIso } from "@/lib/team";
import type { StaffPerson } from "@/lib/leadershipTasks";

/** Hand a task to someone else, or move its deadline. */
export default function TaskPeopleSheet({ taskId, title, chosen, due, people, open, onClose, onSaved }: { taskId: string; title: string; chosen: string[]; due: string | null; people: StaffPerson[]; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [ids, setIds] = useState<string[]>([]), [day, setDay] = useState(""), [time, setTime] = useState("18:00"), [staff, setStaff] = useState<string[]>([]), [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setIds(chosen); setDay(dayOf(due)); setTime(timeOf(due)); void staffOptions().then((l) => setStaff(l.map((x) => x.user_id))); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", next = toIso(day, time), same = ids.length === chosen.length && ids.every((i) => chosen.includes(i)) && (next ? Date.parse(next) : 0) === (due ? Date.parse(due) : 0);
  const save = async () => { setBusy(true); try { const n = await saveTaskPeople(taskId, ids, next); toast.success(["Saved.", alertWords(n)].filter(Boolean).join(" ")); onClose(); onSaved(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return (
    <Panel title="Change who does this" sub={title} open={open} onClose={onClose}>
      <div className="grid gap-4">
        <ul className="max-h-[42vh] divide-y divide-rule overflow-y-auto rounded-xl bg-paper-sunken px-3.5">{people.filter((p) => staff.includes(p.user_id) || chosen.includes(p.user_id)).map((p) => <li key={p.user_id}><label className="flex min-h-[54px] cursor-pointer items-center gap-3 py-2"><input type="checkbox" checked={ids.includes(p.user_id)} onChange={(e) => setIds(e.target.checked ? [...ids, p.user_id] : ids.filter((x) => x !== p.user_id))} className="h-5 w-5 accent-[hsl(var(--signal))]" /><span className="min-w-0"><span className="block truncate text-base font-bold">{p.display_name ?? p.email}</span>{p.title && <span className="block truncate text-sm text-ink-soft">{p.title}</span>}</span></label></li>)}</ul>
        <div className="grid grid-cols-[1.4fr_1fr] gap-3"><Label text="Finish by"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={f} /></Label><Label text="At"><input type="time" disabled={!day} value={time} onChange={(e) => setTime(e.target.value)} className={f} /></Label></div>
        <p className="text-[15px] text-ink-soft">Everyone added, taken off or given a new deadline gets an alert now.</p>
        <button type="button" disabled={busy || !ids.length || same} onClick={() => void save()} className={red}>{busy ? "Saving" : "Save and tell them"}</button>
      </div>
    </Panel>
  );
}
