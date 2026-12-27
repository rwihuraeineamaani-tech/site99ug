import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Label, red } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { POST_TYPES, TYPE_NAMES, wayOf } from "@/lib/making";
import { cn } from "@/lib/utils";
import type { Client, Project } from "@/hooks/useStudio";
import { niceDay, webLink } from "@/lib/studio";

const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", area = "field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]";
const isWeb = (v: string) => !v.trim() || !!webLink(v);

/** A new idea, or one that was filmed on the spot and goes straight to the editor. */
export default function NewIdea({ open, onClose, clients, projects, userId, owner, onSaved }: { open: boolean; onClose: () => void; clients: Client[]; projects: Project[]; userId: string | null; owner?: string; onSaved: () => Promise<unknown> }) {
  const go = useNavigate();
  const [filmed, setFilmed] = useState(false), [v, setV] = useState({ title: "", owner: "", type: TYPE_NAMES[0], notes: "", link: "", day: "" }), [busy, setBusy] = useState(false);
  const [days, setDays] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => { if (open) { setFilmed(false); setV({ title: "", owner: owner ?? "", type: TYPE_NAMES[0], notes: "", link: "", day: "" }); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!filmed || days.length) return;
    supabase.from("shoot_days").select("id, shoot_date, resident_id, project_id, status").in("status", ["confirmed", "shooting", "done"]).order("shoot_date", { ascending: false }).limit(60).then(({ data }) =>
      setDays((data ?? []).map((d) => ({ id: d.id, label: `${d.shoot_date ? niceDay(d.shoot_date) : "No date"}, ${clients.find((c) => c.id === d.resident_id)?.name ?? projects.find((p) => p.id === d.project_id)?.title ?? "no client"}` }))));
  }, [filmed, days.length, clients, projects]);
  const way = wayOf(v.type), kind = way.still ? "photographed" : "filmed";
  const save = async () => {
    setBusy(true);
    const link = webLink(v.link), notes = v.notes.trim() || null;
    if (filmed) {
      const { error } = await supabase.rpc("add_spontaneous_idea" as never, { _day_id: v.day, _title: v.title.trim(), _type: v.type, _notes: notes, _link: link, _editor: null } as never);
      setBusy(false);
      if (error) return void toast.error(error.message);
      toast.success(`Added. It is with the ${way.maker} now.`); onClose(); await onSaved();
      return;
    }
    const { data, error } = await supabase.from("content_items").insert({ title: v.title.trim(), resident_id: v.owner.startsWith("r:") ? v.owner.slice(2) : null, project_id: v.owner.startsWith("p:") ? v.owner.slice(2) : null, content_type: v.type, stage: "Idea", link, notes, added_by: userId, created_by: userId }).select("ref_no").maybeSingle();
    setBusy(false);
    if (error) return void toast.error(error.message);
    toast.success("Added. Now choose the team."); onClose(); await onSaved();
    if (data) go(`/app/content/${(data as { ref_no: number }).ref_no}`);
  };
  return (
    <Panel title="New content" open={open} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <fieldset><legend className="text-sm font-semibold text-ink-soft">What are we making?</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">{POST_TYPES.map((t) => <button key={t.type} type="button" aria-pressed={v.type === t.type} onClick={() => { setV({ ...v, type: t.type }); if (!wayOf(t.type).shoot) setFilmed(false); }} className={cn("focus-ring min-h-[58px] rounded-lg px-3 py-2 text-left", v.type === t.type ? "hero-ink" : "bg-paper-sunken text-ink")}><span className="block text-[15px] font-bold leading-tight">{t.short}</span><span className="block text-[13px] leading-snug opacity-80">{t.hint}</span></button>)}</div></fieldset>
        {way.shoot ? <div role="group" aria-label="What kind of start" className="grid grid-cols-2 gap-2">{([[false, "An idea"], [true, way.still ? "Already shot" : "Already filmed"]] as const).map(([k, l]) => <button key={l} type="button" aria-pressed={filmed === k} onClick={() => setFilmed(k)} className={`tab-btn focus-ring !min-h-12 ${filmed === k ? "hero-ink" : ""}`}>{l}</button>)}</div> : <p className="text-[15px] text-ink-soft">No shoot day needed. It goes from planning to the designer.</p>}
        {filmed && <p className="text-[15px] text-ink-soft">For something you thought of and {kind} on a shoot day. It goes straight to the editor.</p>}
        <Label text="Name"><input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className={f} /></Label>
        {filmed ? <Label text="Shoot day"><select value={v.day} onChange={(e) => setV({ ...v, day: e.target.value })} className={f}><option value="">Choose the day</option>{days.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select></Label>
          : <Label text="Client or project"><select value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })} className={f}><option value="">No one yet</option><optgroup label="Clients">{clients.map((c) => <option key={c.id} value={`r:${c.id}`}>{c.name}</option>)}</optgroup><optgroup label="Projects">{projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.title}</option>)}</optgroup></select></Label>}
        <Label text="What is it about?"><textarea rows={3} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} className={area} /></Label>
        <Label text={filmed ? "Link to the footage" : "A link to follow or copy"} hint={isWeb(v.link) ? undefined : "That is not a web link yet."}><input inputMode="url" value={v.link} onChange={(e) => setV({ ...v, link: e.target.value })} placeholder="https://" className={f} /></Label>
        <button type="submit" disabled={busy || !v.title.trim() || !isWeb(v.link) || (filmed && !v.day)} className={red}>{busy ? "Saving" : filmed ? "Send to the editor" : "Add it"}</button>
      </form>
    </Panel>
  );
}
