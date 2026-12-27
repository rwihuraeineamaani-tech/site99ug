import { Label } from "@/components/content/bits";
import type { Person } from "@/hooks/useStudio";

/** Who gets a chat message about this move. Shown in full, so nobody is written to by surprise. */
export default function TellSomeone({ told, people, first, value, onChange, words, onWords }: { told: string; people: Person[]; first: string[]; value: string; onChange: (id: string) => void; words: string; onWords: (w: string) => void }) {
  const top = people.filter((p) => first.includes(p.id)), rest = people.filter((p) => !first.includes(p.id));
  return (
    <div className="grid gap-3 rounded-xl bg-paper-sunken p-3.5">
      <p className="text-[15px]">{told}</p>
      <Label text="Send a chat message too"><select value={value} onChange={(e) => onChange(e.target.value)} className="field mt-1.5 min-h-12 w-full !bg-paper-raised text-base font-normal text-ink">
        <option value="">No one</option>
        {top.map((p) => <option key={p.id} value={p.id}>{p.name}{p.title ? `, ${p.title}` : ""}</option>)}
        {rest.length > 0 && <optgroup label="Everyone else">{rest.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
      </select></Label>
      {value && <textarea aria-label="The message" rows={2} value={words} onChange={(e) => onWords(e.target.value)} className="field w-full !bg-paper-raised py-3 text-base [field-sizing:content]" />}
    </div>
  );
}
