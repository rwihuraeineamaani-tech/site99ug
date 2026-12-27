import type { Row, RowKind } from "@/lib/todoList";

export type TopJob = { key: string; title: string; why: string; to: string; action: string; mineId?: string; count: number };

const OPEN: Record<RowKind, string> = {
  leadership: "Open the task", content: "Open the video", shoots: "Open shoot days", approvals: "Decide now", strategy: "Open strategy", finance: "Open the money",
  operations: "Open deadlines", sales: "Open the deal", legal: "Open contracts", personal: "Open my to-dos",
};
const nice = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const RANK = { late: 0, today: 1, soon: 2, none: 3, done: 9 } as const;

/**
 * The few things that come first. The same kind of work counts as one job ("Sign off this cut, 4 waiting"),
 * so three late videos cannot push everything else off the screen.
 */
export function topJobs(rows: Row[], today: string, max = 3): TopJob[] {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    if (r.bucket === "done") continue;
    const k = r.source === "mine" ? r.key : `${r.kind}:${r.title}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const rank = (g: Row[]) => Math.min(...g.map((r) => RANK[r.bucket]));
  const oldest = (g: Row[]) => g.map((r) => r.dueDay).filter(Boolean).sort()[0] ?? "9999";
  return [...groups.entries()]
    .sort(([, a], [, b]) => rank(a) - rank(b) || oldest(a).localeCompare(oldest(b)) || b.length - a.length)
    .slice(0, max)
    .map(([key, g]) => {
      const r = g[0], day = oldest(g), when = day === "9999" ? "" : day < today ? `Late since ${nice(day)}.` : day === today ? "Due today." : `Due ${nice(day)}.`;
      if (g.length === 1) {
        const what = r.source === "mine" ? r.sub ?? "" : [r.sub, r.client].filter(Boolean).join(", ");
        return { key, count: 1, title: r.title, why: [what && `${what}.`, when].filter(Boolean).join(" ") || "Your own to-do.", to: r.item?.to ?? "/app/todo?source=mine", action: OPEN[r.kind], mineId: r.todo?.id };
      }
      const names = [...new Set(g.map((x) => x.client ?? x.sub).filter(Boolean))].slice(0, 3).join(", ");
      return { key, count: g.length, title: `${r.title}: ${g.length} waiting`, why: [names && `${names}.`, when && (day < today ? `The oldest is l${when.slice(1)}` : when)].filter(Boolean).join(" "), to: `/app/todo?kind=${r.kind}`, action: "See them all" };
    });
}
