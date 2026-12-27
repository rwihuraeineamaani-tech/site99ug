import { useMemo } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { usePersonalTodos } from "@/hooks/usePersonalTodos";
import { actionErrorWords } from "@/lib/personalTodos";
import { buildRows } from "@/lib/todoList";
import { topJobs, type TopJob } from "@/lib/topJobs";
import { todayISO } from "@/lib/deck";
import { cn } from "@/lib/utils";
import type { TodoItem } from "@/lib/todo";

/** The first three things to do today: one big, two beside it. */
export default function TopJobs({ userId, items }: { userId: string | null; items: TodoItem[] }) {
  const { todos, complete } = usePersonalTodos(userId);
  const jobs = useMemo(() => topJobs(buildRows(items, todos, todayISO()), todayISO()), [items, todos]);
  const done = async (id: string) => {
    try {
      await complete(id);
      toast.success("Done.");
    } catch (e) {
      toast.error(actionErrorWords(e));
    }
  };
  if (!jobs.length)
    return (
      <section className="hero-ink rise p-6 md:p-8">
        <h2 className="display text-2xl md:text-3xl">Nothing is waiting on you.</h2>
        <p className="mt-2 text-sm md:text-base">New work shows here the moment it is yours.</p>
        <Link to="/app/todo?new=1" className="hero-btn focus-ring mt-6 inline-flex min-h-11 items-center px-5 text-sm font-bold">Add a to-do</Link>
      </section>
    );
  const [first, ...rest] = jobs;
  const buttons = (j: TopJob, big: boolean) => (
    <div className="mt-4 flex flex-wrap gap-2">
      <Link to={j.to} className={cn("focus-ring inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-bold", big ? "hero-btn" : "bg-paper-sunken text-ink")}>{j.action}</Link>
      {j.mineId && <button type="button" onClick={() => done(j.mineId as string)} className={cn("focus-ring inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-bold", big ? "border-white/70 text-white" : "border-rule bg-paper-raised text-ink")}>Done</button>}
    </div>
  );
  return (
    <section aria-label="What comes first" className={cn("rise grid gap-3.5", rest.length > 0 && "lg:grid-cols-[1.35fr_1fr]")}>
      <article className="hero-red flex min-h-[13rem] flex-col justify-between p-6 md:min-h-[17rem] md:p-8">
        <div>
          <h2 className="display text-2xl leading-tight md:text-[34px]">{first.title}</h2>
          <p className="mt-2 max-w-xl text-sm md:text-base">{first.why}</p>
        </div>
        {buttons(first, true)}
      </article>
      {rest.length > 0 && (
        <div className="grid gap-3.5">
          {rest.map((j) => (
            <article key={j.key} className="surface flex flex-col justify-between p-5">
              <div>
                <h2 className="text-lg font-bold leading-snug tracking-tight text-ink">{j.title}</h2>
                <p className="mt-1 text-sm text-ink-soft">{j.why}</p>
              </div>
              {buttons(j, false)}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
