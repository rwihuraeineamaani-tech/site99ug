import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { usePersonalTodos } from "@/hooks/usePersonalTodos";
import { actionErrorWords, type PersonalTodo } from "@/lib/personalTodos";
import { dayWords, kampalaToday } from "@/lib/todoDates";

/** Up to three of the person's own to-dos that are due today or late. */
export default function MyTodosCard({ userId, className }: { userId: string | null; className?: string }) {
  const mine = usePersonalTodos(userId);
  const [busy, setBusy] = useState<string | null>(null);
  if (!userId) return null;
  const today = kampalaToday();
  const due = mine.todos
    .filter((t) => !t.done_at && t.due_date && t.due_date <= today)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99"));
  const shown = due.slice(0, 3);

  const finish = async (t: PersonalTodo) => {
    setBusy(t.id);
    try {
      const row = await mine.complete(t.id);
      toast.success(row.done_at ? "Done." : `Done. Next one is ${dayWords(row.due_date ?? today)}.`);
    } catch (err) {
      toast.error(actionErrorWords(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="my-todos-title" className={`surface rise rounded-xl p-4 ${className ?? "mb-4"}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="my-todos-title" className="flex items-center gap-2 text-sm font-bold text-ink">My to-dos{due.length > 0 && <span className="num rounded-md bg-signal/10 px-1.5 py-0.5 text-xs font-bold text-signal">{due.length}</span>}</h2>
        <Link to="/app/todo?src=mine" className="focus-ring inline-flex min-h-11 items-center rounded-md px-2 text-xs font-medium text-ink-soft hover:text-signal">
          See all{due.length > 3 ? ` (${due.length})` : ""}
        </Link>
      </div>

      {mine.loading ? (
        <div className="grid gap-2 py-1" aria-busy="true" aria-label="Loading your to-dos"><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-2/3" /></div>
      ) : mine.error ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          Your to-dos could not load.
          <button type="button" onClick={() => mine.refetch()} className="focus-ring min-h-11 rounded-md px-2 font-medium text-signal">Try again</button>
        </div>
      ) : shown.length === 0 ? (
        <p className="py-1 text-sm text-ink-soft">Nothing of your own is due today.</p>
      ) : (
        <ul className="divide-y divide-rule">
          {shown.map((t) => (
            <li key={t.id} className="flex items-center gap-1">
              <button
                type="button"
                disabled={busy === t.id}
                onClick={() => finish(t)}
                aria-label={`Finish: ${t.title}`}
                className="focus-ring group grid h-11 w-11 shrink-0 place-items-center rounded-full disabled:opacity-50"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full border-2 border-ink-faint text-transparent group-hover:border-signal group-hover:text-signal"><Check className="h-3.5 w-3.5" /></span>
              </button>
              <span className="min-w-0 flex-1 truncate text-sm text-ink">{t.title}</span>
              <span className={t.due_date! < today ? "shrink-0 text-xs font-medium text-signal" : "shrink-0 text-xs text-ink-soft"}>
                {t.due_date! < today ? `Late, ${dayWords(t.due_date!, today)}` : t.due_time ? t.due_time.slice(0, 5) : "Today"}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Link to="/app/todo?new=1" className="ctl focus-ring mt-2 inline-flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-ink">
        <Plus className="h-4 w-4" />Add a to-do
      </Link>
    </section>
  );
}
