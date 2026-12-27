import { UserRoundPen } from "lucide-react";
import { Who, WhoPhoto } from "@/components/people/Who";
import { StatusChip } from "@/components/system/StatusChip";
import { Box } from "@/components/content/bits";
import type { CrewRow, Item, Person } from "@/hooks/useStudio";
import { jobOpen } from "@/lib/studio";
import { dueWords, roleName } from "@/lib/team";

/** Who makes it, and by when. */
export default function TeamBox({ item, crew, person, handler, canEdit, onChange }: { item: Item; crew: CrewRow[]; person: (id: string | null) => Person | null; handler: Person | null; canEdit: boolean; onChange: () => void }) {
  const empty = crew.filter((c) => !c.user_id).length;
  return (
    <Box title="Team" hint={empty ? <span className="font-semibold text-signal">{empty} to fill</span> : undefined}>
      <ul className="divide-y divide-rule">
        {handler && <li className="flex min-h-[56px] items-center gap-3 py-2"><WhoPhoto id={handler.id} name={handler.name} /><span className="min-w-0 flex-1"><Who bare id={handler.id} name={handler.name} className="block truncate text-base font-bold" /><span className="block text-sm text-ink-soft">Handler</span></span></li>}
        {crew.map((c) => { const p = person(c.user_id), late = !!c.due_at && jobOpen(item, c.role) && Date.parse(c.due_at) < Date.now(); return (
          <li key={c.id} className="flex min-h-[56px] items-center gap-3 py-2">
            {p ? <WhoPhoto id={p.id} name={p.name} /> : <span aria-hidden className="round grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-dashed border-rule-strong text-ink-faint">?</span>}
            <span className="min-w-0 flex-1"><Who bare id={p?.id} name={p?.name ?? "Nobody yet"} className="block truncate text-base font-bold" /><span className="block text-sm text-ink-soft">{roleName(c.role)}{c.due_at && jobOpen(item, c.role) ? `, by ${dueWords(c.due_at)}` : ""}</span></span>
            {late && <StatusChip value="Late" tone="stop" />}
          </li>
        ); })}
      </ul>
      {!crew.length && <p className="py-1 text-[15px] text-ink-soft">Nobody is on this yet.</p>}
      {canEdit && <button type="button" onClick={onChange} className="tab-btn focus-ring mt-3 !min-h-12 w-full !text-base"><UserRoundPen className="h-5 w-5" aria-hidden />{crew.length ? "Change the team" : "Choose the team"}</button>}
    </Box>
  );
}
