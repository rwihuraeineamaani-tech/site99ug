import { Who, WhoPhoto } from "@/components/people/Who";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Box } from "@/components/content/bits";
import type { CrewRow, Item, Person } from "@/hooks/useStudio";
import { CREW_ROLES } from "@/lib/contentFlow";
import { wayOf } from "@/lib/making";
import { cn } from "@/lib/utils";

/** The jobs this kind of post needs most come first. */
const rolesFor = (type: string) => { const w = wayOf(type), top = w.maker === "designer" ? ["Designer", "Copywriter", "Lead"] : w.still ? ["Photographer", "Editor", "Lead"] : []; return [...top, ...CREW_ROLES.filter((r) => !top.includes(r))]; };
const roleName = (r: string) => r.replace(/^Other: ?/, "");
/** Who makes it. Each row is a job and the person doing it. */
export default function TeamBox({ item, crew, people, handler, canEdit, onSaved }: { item: Item; crew: CrewRow[]; people: Person[]; handler: Person | null; canEdit: boolean; onSaved: () => void }) {
  const [adding, setAdding] = useState(false), [other, setOther] = useState("");
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; if (error) toast.error(error.message); onSaved(); };
  const add = (role: string) => { setAdding(false); setOther(""); void run(supabase.from("content_crew").insert({ content_id: item.id, role, sort: crew.length })); };
  const empty = crew.filter((c) => !c.user_id).length;
  return (
    <Box title="Team" hint={empty ? <span className="font-semibold text-signal">{empty} to fill</span> : undefined}>
      <ul className="divide-y divide-rule">
        {handler && <li className="flex min-h-[56px] items-center gap-3 py-2"><WhoPhoto id={handler.id} name={handler.name} /><span className="min-w-0 flex-1"><Who bare id={handler.id} name={handler.name} className="block truncate text-base font-bold" /><span className="block text-sm text-ink-soft">Handler</span></span></li>}
        {crew.map((c) => { const p = people.find((x) => x.id === c.user_id); return (
          <li key={c.id} className="flex min-h-[56px] items-center gap-3 py-2">
            {p ? <WhoPhoto id={p.id} name={p.name} /> : <span aria-hidden className="round grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-dashed border-rule-strong text-ink-faint">?</span>}
            {canEdit ? <span className="min-w-0 flex-1"><span className="block text-sm text-ink-soft">{roleName(c.role)}</span><select aria-label={roleName(c.role)} value={c.user_id ?? ""} onChange={(e) => void run(supabase.from("content_crew").update({ user_id: e.target.value || null }).eq("id", c.id))} className={cn("field mt-0.5 min-h-11 w-full text-base font-semibold", !c.user_id && "!border-signal")}><option value="">Choose a person</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}{x.title ? `, ${x.title}` : ""}</option>)}</select></span>
              : <span className="min-w-0 flex-1"><Who bare id={p?.id} name={p?.name ?? "Not chosen yet"} className="block truncate text-base font-bold" /><span className="block text-sm text-ink-soft">{roleName(c.role)}</span></span>}
            {canEdit && <button type="button" aria-label={`Remove ${roleName(c.role)}`} onClick={() => void run(supabase.from("content_crew").delete().eq("id", c.id))} className="focus-ring grid h-11 w-9 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-signal"><X className="h-[18px] w-[18px]" aria-hidden /></button>}
          </li>
        ); })}
      </ul>
      {!crew.length && <p className="py-1 text-[15px] text-ink-soft">Nobody is on this yet.</p>}
      {canEdit && (adding ? (
        <div className="mt-2 grid gap-2"><div className="flex flex-wrap gap-2">{rolesFor(item.content_type).filter((r) => r !== "Other" && !crew.some((c) => c.role === r)).map((r) => <button key={r} type="button" onClick={() => add(r)} className="tab-btn focus-ring">{r}</button>)}</div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (other.trim()) add(`Other: ${other.trim()}`); }}><input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Another job, like Driver" aria-label="Another job" className="field min-h-11 min-w-0 flex-1 text-base" /><button type="submit" disabled={!other.trim()} className="tab-btn focus-ring">Add</button></form></div>
      ) : <button type="button" onClick={() => setAdding(true)} className="focus-ring mt-1 inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-bold text-signal"><Plus className="h-5 w-5" aria-hidden />Add a job</button>)}
    </Box>
  );
}
