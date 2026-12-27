import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addDays } from "@/lib/recurrence";
import { saveErrorWords, type PersonalTodo, type TodoInput } from "@/lib/personalTodos";
import { REMIND_OPTIONS, REPEAT_LABEL, kampalaTime, kampalaToday, ringAt, ringWords, type Repeat } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

export type TodoFormStart = { todo?: PersonalTodo; title?: string; sourceRef?: string | null };
type When = "none" | "today" | "tomorrow" | "pick";

const field = "field mt-1 min-h-11 text-sm text-ink disabled:opacity-50";
const label = "block text-xs font-medium text-ink-soft";
const WHEN: { value: When; label: string }[] = [
  { value: "none", label: "No date" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "pick", label: "Pick a day" },
];

/** The next full hour today in Kampala, or null when the day is nearly over. */
function nextHourToday(now: Date): string | null {
  const hour = Number(kampalaTime(now).slice(0, 2)) + 1;
  return hour <= 22 ? `${String(hour).padStart(2, "0")}:00` : null;
}

export default function TodoFormDialog({
  open,
  onOpenChange,
  start,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  start: TodoFormStart | null;
  onSave: (input: TodoInput & { snoozed_until?: null }, existing?: PersonalTodo) => Promise<unknown>;
  onDelete?: (todo: PersonalTodo) => void;
}) {
  const existing = start?.todo;
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<When>("none");
  const [pickDay, setPickDay] = useState("");
  const [time, setTime] = useState("");
  const [remind, setRemind] = useState("0");
  const [repeat, setRepeat] = useState<Repeat>("none");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const today = kampalaToday(now);
    setError(null);
    setBusy(false);
    if (existing) {
      setTitle(existing.title);
      setNote(existing.note ?? "");
      setWhen(!existing.due_date ? "none" : existing.due_date === today ? "today" : existing.due_date === addDays(today, 1) ? "tomorrow" : "pick");
      setPickDay(existing.due_date ?? "");
      setTime(existing.due_time ? existing.due_time.slice(0, 5) : "");
      setRemind(existing.remind_minutes == null ? "off" : String(existing.remind_minutes));
      setRepeat(existing.repeat);
      return;
    }
    const hour = nextHourToday(now);
    setTitle((start?.title ?? "").slice(0, 140));
    setNote("");
    setWhen(hour ? "today" : "tomorrow");
    setPickDay("");
    setTime(hour ?? "");
    setRemind("0");
    setRepeat("none");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, start]);

  const today = kampalaToday();
  const dueDate = when === "none" ? null : when === "today" ? today : when === "tomorrow" ? addDays(today, 1) : pickDay || null;
  const hasDay = when !== "none";
  const remindMinutes = hasDay ? REMIND_OPTIONS.find((o) => o.value === remind)?.minutes ?? null : null;
  const ring = useMemo(() => ringAt({ due_date: dueDate, due_time: time || null, remind_minutes: remindMinutes }), [dueDate, time, remindMinutes]);
  const ringLine = !hasDay
    ? "No day, so no reminder. Pick a day to set a time, a reminder or a repeat."
    : !dueDate
      ? "Pick a day to see when it rings."
      : `${ringWords(ring)}${ring && repeat !== "none" ? `, then ${REPEAT_LABEL[repeat].toLowerCase()}` : ""}.`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return setError("Write what you need to do.");
    if (when === "pick" && !pickDay) return setError("Pick a day, or choose No date.");
    const oldRing = existing ? ringAt({ ...existing, snoozed_until: null }) : null;
    const ringChanged = !existing || (ring?.getTime() ?? null) !== (oldRing?.getTime() ?? null);
    if (ring && ringChanged && ring.getTime() <= Date.now()) {
      return setError("That reminder time has already passed. Pick a later time, or choose No reminder.");
    }
    const useRepeat: Repeat = dueDate ? repeat : "none";
    const dayChanged = !existing || existing.due_date !== dueDate || existing.repeat !== useRepeat;
    const input: TodoInput & { snoozed_until?: null } = {
      title: clean,
      note: note.trim() || null,
      due_date: dueDate,
      due_time: dueDate && time ? time : null,
      remind_minutes: remindMinutes,
      repeat: useRepeat,
      repeat_dom: useRepeat === "month" && dueDate ? (dayChanged ? Number(dueDate.slice(8, 10)) : existing?.repeat_dom ?? Number(dueDate.slice(8, 10))) : null,
    };
    if (!existing) input.source_ref = start?.sourceRef ?? null;
    if (existing && ringChanged) input.snoozed_until = null;
    setBusy(true);
    setError(null);
    try {
      await onSave(input, existing);
      onOpenChange(false);
    } catch (err) {
      setError(saveErrorWords(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-paper-raised text-ink">
        <DialogHeader>
          <DialogTitle>{existing ? "Change this to-do" : "Add a to-do"}</DialogTitle>
          <DialogDescription>Only you can see your own to-dos.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <label className={label}>
            What
            <input className={field} value={title} maxLength={140} onChange={(e) => { setTitle(e.target.value); setError(null); }} placeholder="Call the printer about the banners" autoFocus />
          </label>

          <div>
            <div className={label} id="todo-when-label">When</div>
            <div role="radiogroup" aria-labelledby="todo-when-label" className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WHEN.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={when === option.value}
                  onClick={() => { setWhen(option.value); setError(null); }}
                  className={cn(
                    "focus-ring min-h-11 rounded-xl border px-3 text-sm font-medium",
                    when === option.value ? "border-signal bg-signal/10 text-ink" : "border-rule bg-paper-raised text-ink-soft hover:border-rule-strong",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {when === "pick" && (
              <label className={label}>
                Day
                <input className={field} type="date" value={pickDay} onChange={(e) => { setPickDay(e.target.value); setError(null); }} />
              </label>
            )}
            <label className={label}>
              Time (optional)
              <input className={field} type="time" value={hasDay ? time : ""} disabled={!hasDay} onChange={(e) => { setTime(e.target.value); setError(null); }} />
            </label>
            <div>
              <label className={label} htmlFor="todo-remind">Remind me</label>
              <select id="todo-remind" className={field} value={hasDay ? remind : "off"} disabled={!hasDay} onChange={(e) => { setRemind(e.target.value); setError(null); }}>
                {REMIND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="todo-repeat">Repeat</label>
              <select id="todo-repeat" className={field} value={hasDay ? repeat : "none"} disabled={!hasDay} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                {(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => <option key={r} value={r}>{REPEAT_LABEL[r]}</option>)}
              </select>
            </div>
          </div>

          <p className="rounded-xl border border-rule bg-paper-sunken px-3 py-2.5 text-sm text-ink" aria-live="polite" data-testid="ring-words">{ringLine}</p>

          <label className={label}>
            Note (optional)
            <textarea className={cn(field, "min-h-20")} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
          </label>

          {error && <p role="alert" className="rounded-xl border border-signal/50 bg-signal/10 px-3 py-2.5 text-sm text-ink">{error}</p>}

          <DialogFooter className="gap-2 sm:items-center sm:space-x-0">
            {existing && onDelete && (
              <Button type="button" variant="outline" className="min-h-11 sm:mr-auto" onClick={() => { onOpenChange(false); onDelete(existing); }}>
                <Trash2 className="h-4 w-4" />Delete
              </Button>
            )}
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="min-h-11" disabled={busy}>{busy ? "Saving…" : existing ? "Save" : "Add to-do"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
