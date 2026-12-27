/** The joint To-Do list: Site 99 work and a person's own to-dos in one list. */
import type { TodoItem, TodoKind } from "@/lib/todo";
import { kampalaDayOf, type Repeat } from "@/lib/todoDates";

export type PersonalTodo = {
  id: string;
  owner_user_id: string;
  title: string;
  note: string | null;
  due_date: string | null;
  due_time: string | null;
  timezone: string;
  remind_minutes: number | null;
  repeat: Repeat;
  repeat_dom: number | null;
  snoozed_until: string | null;
  done_at: string | null;
  source_ref: string | null;
  created_at: string;
  updated_at: string;
};

export type Bucket = "late" | "today" | "soon" | "none" | "done";
export type RowKind = TodoKind | "personal";

export type Row = {
  key: string;
  source: "site" | "mine";
  title: string;
  sub: string | null;
  kind: RowKind;
  client: string | null;
  dueDay: string | null;
  dueTime: string | null;
  bucket: Bucket;
  item?: TodoItem;
  todo?: PersonalTodo;
};

export type Filters = {
  source: "all" | "site" | "mine";
  when: "open" | Bucket;
  kind: "all" | RowKind;
  client: string;
};

export const DEFAULT_FILTERS: Filters = { source: "all", when: "open", kind: "all", client: "all" };

export const BUCKET_LABEL: Record<Bucket, string> = {
  late: "Late",
  today: "Today",
  soon: "Coming up",
  none: "No date",
  done: "Done",
};

export const WHEN_OPTIONS: { value: Filters["when"]; label: string }[] = [
  { value: "open", label: "Everything open" },
  { value: "late", label: "Late" },
  { value: "today", label: "Today" },
  { value: "soon", label: "Coming up" },
  { value: "none", label: "No date" },
  { value: "done", label: "Done" },
];

export const KIND_LABEL: Record<RowKind, string> = {
  leadership: "Work given to me",
  content: "Videos and posts",
  shoots: "Shoot days",
  approvals: "Sign-offs",
  strategy: "Goals and targets",
  finance: "Money",
  operations: "Company deadlines",
  sales: "Sales follow-ups",
  legal: "Contracts",
  personal: "My own to-dos",
};

export function bucketFor(dueDay: string | null, today: string, done = false): Bucket {
  if (done) return "done";
  if (!dueDay) return "none";
  if (dueDay < today) return "late";
  return dueDay === today ? "today" : "soon";
}

export function siteRow(item: TodoItem, today: string): Row {
  const dueDay = kampalaDayOf(item.due);
  return {
    key: `site:${item.id}`,
    source: "site",
    title: item.move,
    sub: item.title,
    kind: item.kind,
    client: item.client,
    dueDay,
    dueTime: null,
    bucket: bucketFor(dueDay, today),
    item,
  };
}

export function mineRow(todo: PersonalTodo, today: string): Row {
  return {
    key: `mine:${todo.id}`,
    source: "mine",
    title: todo.title,
    sub: todo.note,
    kind: "personal",
    client: null,
    dueDay: todo.due_date,
    dueTime: todo.due_time ? todo.due_time.slice(0, 5) : null,
    bucket: bucketFor(todo.due_date, today, !!todo.done_at),
    todo,
  };
}

const ORDER: Bucket[] = ["late", "today", "soon", "none", "done"];

/** Most urgent first: late (oldest first), today (by time), coming up (soonest first), then no date. */
export function buildRows(items: TodoItem[], todos: PersonalTodo[], today: string): Row[] {
  const rows = [...items.map((i) => siteRow(i, today)), ...todos.map((t) => mineRow(t, today))];
  return rows.sort((a, b) => {
    const byBucket = ORDER.indexOf(a.bucket) - ORDER.indexOf(b.bucket);
    if (byBucket) return byBucket;
    if (a.bucket === "done") return (b.todo?.done_at ?? "").localeCompare(a.todo?.done_at ?? "");
    const byDay = (a.dueDay ?? "").localeCompare(b.dueDay ?? "");
    if (byDay) return byDay;
    const byTime = (a.dueTime ?? "99:99").localeCompare(b.dueTime ?? "99:99");
    if (byTime) return byTime;
    return a.title.localeCompare(b.title);
  });
}

function matches(row: Row, f: Filters, skip?: keyof Filters): boolean {
  if (skip !== "source" && f.source !== "all" && row.source !== f.source) return false;
  if (skip !== "when" && (f.when === "open" ? row.bucket === "done" : row.bucket !== f.when)) return false;
  if (skip !== "kind" && f.kind !== "all" && row.kind !== f.kind) return false;
  if (skip !== "client" && f.client !== "all" && row.client !== f.client) return false;
  return true;
}

export function applyFilters(rows: Row[], f: Filters): Row[] {
  return rows.filter((r) => matches(r, f));
}

/** How many rows you would see if this one filter changed and the others stayed as they are. */
export function countWith<K extends keyof Filters>(rows: Row[], f: Filters, key: K, value: Filters[K]): number {
  return applyFilters(rows, { ...f, [key]: value }).length;
}

/** Kinds and clients worth offering: those left once the other filters are applied. */
export function optionsFor(rows: Row[], f: Filters): { kinds: RowKind[]; clients: string[] } {
  const kinds = new Set<RowKind>();
  const clients = new Set<string>();
  rows.forEach((r) => {
    if (matches(r, f, "kind")) kinds.add(r.kind);
    if (matches(r, f, "client") && r.client) clients.add(r.client);
  });
  if (f.kind !== "all") kinds.add(f.kind);
  if (f.client !== "all") clients.add(f.client);
  return {
    kinds: (Object.keys(KIND_LABEL) as RowKind[]).filter((k) => kinds.has(k)),
    clients: [...clients].sort((a, b) => a.localeCompare(b)),
  };
}

export function groupRows(rows: Row[]): { bucket: Bucket; label: string; rows: Row[] }[] {
  return ORDER.map((bucket) => ({ bucket, label: BUCKET_LABEL[bucket], rows: rows.filter((r) => r.bucket === bucket) })).filter((g) => g.rows.length > 0);
}

export function activeFilterCount(f: Filters): number {
  return (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter((k) => f[k] !== DEFAULT_FILTERS[k]).length;
}
