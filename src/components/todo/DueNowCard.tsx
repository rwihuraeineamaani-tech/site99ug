import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PersonalTodo } from "@/lib/personalTodos";
import { ringAt, ringWords, type SnoozeChoice } from "@/lib/todoDates";

const WINDOW_MS = 12 * 3_600_000;

/** To-dos whose reminder has rung in the last 12 hours and that are still open. */
export function dueNow(todos: PersonalTodo[], now: Date): PersonalTodo[] {
  return todos.filter((t) => {
    if (t.done_at) return false;
    const ring = ringAt(t);
    return !!ring && ring.getTime() <= now.getTime() && ring.getTime() > now.getTime() - WINDOW_MS;
  });
}

/** While the app is open, a reminder that is due shows here with quick answers. */
export default function DueNowCard({
  todos,
  onDone,
  onSnooze,
}: {
  todos: PersonalTodo[];
  onDone: (todo: PersonalTodo) => Promise<unknown>;
  onSnooze: (todo: PersonalTodo, choice: SnoozeChoice) => Promise<unknown>;
}) {
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  const due = dueNow(todos, now).slice(0, 3);
  if (!due.length) return null;
  const run = async (id: string, work: () => Promise<unknown>) => {
    setBusy(id);
    try { await work(); } finally { setBusy(null); setNow(new Date()); }
  };
  return (
    <section aria-label="Reminders due now" className="mb-4 grid gap-2">
      {due.map((t) => (
        <div key={t.id} role="status" className="rounded-xl border border-signal bg-paper-raised p-4">
          <div className="flex items-start gap-3">
            <BellRing aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-signal" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-signal">Reminder</div>
              <h2 className="break-words text-base font-semibold text-ink">{t.title}</h2>
              <p className="text-xs text-ink-soft">{ringWords(ringAt(t), now)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="min-h-11" disabled={busy === t.id} onClick={() => run(t.id, () => onDone(t))}>Done</Button>
            <Button variant="outline" className="min-h-11" disabled={busy === t.id} onClick={() => run(t.id, () => onSnooze(t, "10m"))}>10 min</Button>
            <Button variant="outline" className="min-h-11" disabled={busy === t.id} onClick={() => run(t.id, () => onSnooze(t, "1h"))}>1 hour</Button>
            <Button variant="outline" className="min-h-11" disabled={busy === t.id} onClick={() => run(t.id, () => onSnooze(t, "tomorrow"))}>Tomorrow (08:00)</Button>
          </div>
        </div>
      ))}
    </section>
  );
}
