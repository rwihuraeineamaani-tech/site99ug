import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bell, BellRing, Check, CheckCircle2, Plus, Repeat as RepeatIcon, Settings2, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { Segmented, StatusChip } from "@/components/system";
import mark from "@/assets/site99-mark.png";
import AssignWorkDialog from "@/components/todo/AssignWorkDialog";
import { AlertsOffCard, ReminderSettingsDialog } from "@/components/todo/Alerts";
import DueNowCard from "@/components/todo/DueNowCard";
import TodoFormDialog, { type TodoFormStart } from "@/components/todo/TodoFormDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMyRoles } from "@/hooks/useMyRoles";
import { usePersonalTodos } from "@/hooks/usePersonalTodos";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useTodo } from "@/hooks/useTodo";
import { loadLeadershipTasks, personName, taskStatusLabel, type LeadershipTask, type StaffPerson, type TaskAssignee } from "@/lib/leadershipTasks";
import { actionErrorWords, saveErrorWords, type PersonalTodo, type TodoInput } from "@/lib/personalTodos";
import { dayDiff } from "@/lib/recurrence";
import { REPEAT_LABEL, dayWords, kampalaToday, ringAt, ringWords, snoozeUntil, type SnoozeChoice } from "@/lib/todoDates";
import {
  BUCKET_LABEL,
  DEFAULT_FILTERS,
  KIND_LABEL,
  WHEN_OPTIONS,
  activeFilterCount,
  applyFilters,
  buildRows,
  countWith,
  groupRows,
  optionsFor,
  type Bucket,
  type Filters,
  type Row,
  type RowKind,
} from "@/lib/todoList";
import { cn } from "@/lib/utils";

const PHONE_ROWS = 8;
const selectClass = "field mt-1 min-h-11 text-sm text-ink";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function dueLabel(row: Row, today: string): string | null {
  if (row.bucket === "done") return row.todo?.done_at ? `Done ${dayWords(kampalaToday(new Date(row.todo.done_at)), today)}` : "Done";
  if (!row.dueDay) return null;
  const time = row.dueTime ? `, ${row.dueTime}` : "";
  if (row.bucket === "late") {
    const days = dayDiff(today, row.dueDay);
    return days === 1 ? "Yesterday" : `${days} days late`;
  }
  return `${cap(dayWords(row.dueDay, today))}${time}`;
}

function readFilters(params: URLSearchParams): Filters {
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = params.get(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  };
  return {
    source: pick("src", ["all", "site", "mine"] as const, "all"),
    when: pick("when", WHEN_OPTIONS.map((o) => o.value), "open"),
    kind: pick("kind", ["all", ...(Object.keys(KIND_LABEL) as RowKind[])] as const, "all"),
    client: params.get("client") || "all",
  };
}

const PARAM: Record<keyof Filters, string> = { source: "src", when: "when", kind: "kind", client: "client" };

export default function TodoPage() {
  const roles = useMyRoles();
  const site = useTodo();
  const mine = usePersonalTodos(roles.userId, roles.isStaff);
  const push = usePushNotifications(roles.userId);
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);

  const [tab, setTab] = useState<"mine" | "assigned">("mine");
  const [people, setPeople] = useState<StaffPerson[]>([]);
  const [residents, setResidents] = useState<{ id: string; name: string }[]>([]);
  const [assigned, setAssigned] = useState<LeadershipTask[]>([]);
  const [links, setLinks] = useState<TaskAssignee[]>([]);
  const [beat, setBeat] = useState(0);

  const [quick, setQuick] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickBusy, setQuickBusy] = useState(false);
  const [form, setForm] = useState<TodoFormStart | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<Bucket>>(new Set());
  const [today, setToday] = useState(() => kampalaToday());

  useEffect(() => {
    const id = window.setInterval(() => setToday(kampalaToday()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!roles.userId || !roles.canAssignWork) return;
    let live = true;
    loadLeadershipTasks(roles.userId)
      .then((data) => { if (!live) return; setPeople(data.people); setResidents(data.residents); setAssigned(data.assigned); setLinks(data.assignees); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [roles.userId, roles.canAssignWork, beat]);

  // Opened from the dashboard's "Add a to-do".
  useEffect(() => {
    if (params.get("new") !== "1") return;
    setForm({});
    setFormOpen(true);
    setParams((prev) => { const next = new URLSearchParams(prev); next.delete("new"); return next; }, { replace: true });
  }, [params, setParams]);

  const refreshAll = () => { site.reload(); mine.refetch(); setBeat((v) => v + 1); };
  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === DEFAULT_FILTERS[key]) next.delete(PARAM[key]); else next.set(PARAM[key], value);
      return next;
    }, { replace: true });
  };
  const clearFilters = () => setParams((prev) => { const next = new URLSearchParams(prev); Object.values(PARAM).forEach((k) => next.delete(k)); return next; }, { replace: true });

  const rows = useMemo(() => buildRows(site.items, mine.todos, today), [site.items, mine.todos, today]);
  const shown = useMemo(() => applyFilters(rows, filters), [rows, filters]);
  const groups = useMemo(() => groupRows(shown), [shown]);
  const options = useMemo(() => optionsFor(rows, filters), [rows, filters]);
  const openCount = rows.filter((r) => r.bucket !== "done").length;
  const outOf = filters.when === "done" ? rows.length - openCount : openCount;
  const moreFilters = activeFilterCount({ ...filters, source: "all" });
  const anyFilter = activeFilterCount(filters) > 0;
  const loading = site.loading || mine.loading;
  const openAssigned = assigned.filter((t) => !["accepted", "cancelled"].includes(t.status));

  /* ---------- saving ---------- */
  const quickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quick.trim();
    if (!title) return setQuickError("Write what you need to do.");
    setQuickBusy(true);
    setQuickError(null);
    try {
      await mine.add({ title: title.slice(0, 140), note: null, due_date: null, due_time: null, remind_minutes: null, repeat: "none", repeat_dom: null });
      setQuick("");
    } catch (err) {
      setQuickError(saveErrorWords(err));
    } finally {
      setQuickBusy(false);
    }
  };

  const saveForm = async (input: TodoInput & { snoozed_until?: null }, existing?: PersonalTodo) => {
    if (existing) await mine.update(existing.id, input);
    else await mine.add(input);
    toast.success(existing ? "Saved." : input.remind_minutes != null ? `Added. ${ringWords(ringAt({ ...input, snoozed_until: null }))}.` : "Added.");
  };

  const guard = async (work: () => Promise<unknown>) => {
    try { await work(); } catch (err) { toast.error(actionErrorWords(err)); }
  };

  const finish = (t: PersonalTodo) => guard(async () => {
    const row = await mine.complete(t.id);
    const undo = () => guard(() => mine.update(t.id, row.done_at ? { done_at: null, snoozed_until: t.snoozed_until } : { due_date: t.due_date, snoozed_until: t.snoozed_until }));
    toast.success(row.done_at ? "Done." : `Done. Next one is ${dayWords(row.due_date ?? today, today)}.`, { action: { label: "Undo", onClick: undo } });
  });
  const reopen = (t: PersonalTodo) => guard(async () => { await mine.update(t.id, { done_at: null }); toast.success("Back on your list."); });
  const remove = (t: PersonalTodo) => guard(async () => {
    await mine.remove(t.id);
    toast.success("Deleted.", { action: { label: "Undo", onClick: () => guard(() => mine.restore(t)) } });
  });
  const snooze = (t: PersonalTodo, choice: SnoozeChoice) => guard(async () => {
    const until = snoozeUntil(choice);
    await mine.snooze(t.id, until);
    toast.success(`${ringWords(until)}.`);
  });

  const openNew = () => { setForm({}); setFormOpen(true); };
  const openEdit = (todo: PersonalTodo) => { setForm({ todo }); setFormOpen(true); };
  const remindMe = (row: Row) => { setForm({ title: `${row.title}: ${row.sub ?? ""}`.replace(/: $/, ""), sourceRef: row.item?.id ?? null }); setFormOpen(true); };

  /* ---------- pieces ---------- */
  const filterFields = (idPrefix: string) => (
    <>
      <div>
        <label className="block text-xs font-medium text-ink-soft" htmlFor={`${idPrefix}-when`}>When</label>
        <select id={`${idPrefix}-when`} className={selectClass} value={filters.when} onChange={(e) => setFilter("when", e.target.value as Filters["when"])}>
          {WHEN_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label} ({countWith(rows, filters, "when", o.value)})</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-ink-soft" htmlFor={`${idPrefix}-kind`}>Kind of work</label>
        <select id={`${idPrefix}-kind`} className={selectClass} value={filters.kind} onChange={(e) => setFilter("kind", e.target.value as Filters["kind"])}>
          <option value="all">All kinds ({countWith(rows, filters, "kind", "all")})</option>
          {options.kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]} ({countWith(rows, filters, "kind", k)})</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-ink-soft" htmlFor={`${idPrefix}-client`}>Client</label>
        <select id={`${idPrefix}-client`} className={selectClass} value={filters.client} onChange={(e) => setFilter("client", e.target.value)}>
          <option value="all">All clients ({countWith(rows, filters, "client", "all")})</option>
          {options.clients.map((c) => <option key={c} value={c}>{c} ({countWith(rows, filters, "client", c)})</option>)}
        </select>
      </div>
    </>
  );

  const activeWords = [
    filters.source !== "all" ? (filters.source === "site" ? "Site 99" : "Mine") : null,
    filters.when !== "open" ? WHEN_OPTIONS.find((o) => o.value === filters.when)?.label : null,
    filters.kind !== "all" ? KIND_LABEL[filters.kind] : null,
    filters.client !== "all" ? filters.client : null,
  ].filter(Boolean) as string[];

  const renderRow = (row: Row) => {
    const due = dueLabel(row, today);
    const dueTone = row.bucket === "late" ? "font-semibold text-signal" : row.bucket === "today" ? "font-medium text-ink" : "text-ink-soft";
    if (row.source === "site" && row.item) {
      return (
        <li key={row.key} className={cn("relative flex items-center gap-1 pr-1", row.bucket === "late" && "todo-late")} data-source="site">
          <Link to={row.item.to} className="focus-ring flex min-h-[64px] min-w-0 flex-1 items-center gap-1 rounded-lg py-2.5 pr-2 hover:bg-paper-sunken">
            <span className="grid h-11 w-11 shrink-0 place-items-center">
              <span title="Site 99 work" className="grid h-6 min-w-6 place-items-center rounded-md bg-signal px-1 text-[11px] font-bold leading-none text-[hsl(var(--signal-foreground))]">
                <span aria-hidden>99</span><span className="sr-only">Site 99 work.</span>
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink max-md:text-base max-md:font-bold max-md:leading-snug md:truncate">{isMobile && row.sub ? row.sub : row.title}</span>
              <span className="mt-0.5 block text-xs text-ink-soft max-md:text-sm max-md:leading-snug md:truncate">{[isMobile ? row.title : row.sub, row.client, isMobile ? null : KIND_LABEL[row.kind]].filter(Boolean).join(", ")}</span>
              {due && <span className={cn("block text-sm md:hidden", dueTone)}>{due}</span>}
            </span>
            {due && <span className={cn("shrink-0 text-xs max-md:hidden", dueTone)}>{due}</span>}
          </Link>
          <button type="button" onClick={() => remindMe(row)} aria-label={`Remind me: ${row.title}, ${row.sub ?? ""}`} title="Remind me" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-paper-sunken hover:text-signal">
            <Bell className="h-4 w-4" />
          </button>
        </li>
      );
    }
    const t = row.todo!;
    const done = !!t.done_at;
    const ring = done ? null : ringAt(t);
    const meta = [t.note, t.repeat !== "none" ? REPEAT_LABEL[t.repeat] : null, ring ? ringWords(ring) : null].filter(Boolean).join(" · ");
    return (
      <li key={row.key} className={cn("relative flex items-center gap-1 pr-1", row.bucket === "late" && "todo-late")} data-source="mine">
        <button
          type="button"
          onClick={() => (done ? reopen(t) : finish(t))}
          aria-label={done ? `Put back on the list: ${t.title}` : `Finish: ${t.title}`}
          className="focus-ring group grid h-11 w-11 shrink-0 place-items-center rounded-full"
        >
          <span className={cn("grid h-6 w-6 place-items-center rounded-full border-2", done ? "border-acc-lime bg-acc-lime text-paper" : "border-ink-faint text-transparent group-hover:border-signal group-hover:text-signal")}>
            <Check className="h-3.5 w-3.5" />
          </span>
        </button>
        <button type="button" onClick={() => openEdit(t)} aria-label={`Change: ${t.title}`} className="focus-ring flex min-h-[64px] min-w-0 flex-1 items-center gap-2 rounded-lg py-2.5 pr-2 text-left hover:bg-paper-sunken">
          <span className="min-w-0 flex-1">
            <span className={cn("block text-sm font-semibold max-md:text-base max-md:font-bold max-md:leading-snug md:truncate", done ? "text-ink-soft line-through" : "text-ink")}>{t.title}</span>
            {meta && (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-ink-soft max-md:text-sm">
                {ring && <BellRing aria-hidden className="h-3 w-3 shrink-0" />}
                {!ring && t.repeat !== "none" && <RepeatIcon aria-hidden className="h-3 w-3 shrink-0" />}
                <span className="md:truncate">{meta}</span>
              </span>
            )}
            {due && <span className={cn("block text-sm md:hidden", dueTone)}>{due}</span>}
          </span>
          {due && <span className={cn("shrink-0 text-xs max-md:hidden", dueTone)}>{due}</span>}
        </button>
        <button type="button" onClick={() => remove(t)} aria-label={`Delete: ${t.title}`} title="Delete" className="focus-ring hidden md:grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-paper-sunken hover:text-signal">
          <Trash2 className="h-4 w-4" />
        </button>
      </li>
    );
  };

  return <AppShell eyebrow="To-Do">
    <Seo title="To-Do · Site 99" description="Your Site 99 work and your own to-dos in one list." path="/app/todo" noindex />
    <header className="hero-ink rise mb-5 p-5 max-md:hidden md:p-7">
      <img src={mark} alt="" aria-hidden className="hero-mark" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-1.5 text-xs font-semibold">To-Do</div>
          <h1 className="display text-[1.7rem] md:text-4xl">Your move.</h1>
          <p className="mt-2 max-w-2xl text-sm md:text-[15px]">{loading ? "Loading your list…" : `${openCount} open. ${rows.filter((r) => r.source === "site").length} from Site 99, ${rows.filter((r) => r.source === "mine" && r.bucket !== "done").length} of your own.`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {roles.canAssignWork ? <AssignWorkDialog people={people} residents={residents} onCreated={refreshAll} /> : null}
          <Button variant="outline" size="sm" className="hero-btn min-h-11" onClick={() => setSettingsOpen(true)}><Settings2 className="h-4 w-4" />Reminder settings</Button>
          <Button variant="outline" size="sm" className="hero-btn min-h-11" onClick={refreshAll}>Refresh</Button>
        </div>
      </div>
      <div className="relative mt-5 grid grid-cols-3 gap-2 md:max-w-xl" role="group" aria-label="Jump to late, today or coming up">
        {(["late", "today", "soon"] as const).map((b) => (
          <button key={b} type="button" aria-pressed={filters.when === b} onClick={() => { setTab("mine"); setFilter("when", filters.when === b ? "open" : b); }} className={cn("hero-chip focus-ring min-h-[4.25rem] px-3 py-2.5 text-left", filters.when === b && "ring-2 ring-white")}>
            <span className="num block text-2xl font-extrabold leading-none md:text-3xl">{rows.filter((r) => r.bucket === b).length}</span>
            <span className="mt-1 block text-xs font-semibold leading-tight">{BUCKET_LABEL[b]}</span>
          </button>
        ))}
      </div>
    </header>

    {roles.canAssignWork ? <div className="mb-4"><Segmented value={tab} onChange={(v: "mine" | "assigned") => setTab(v)} options={[{ value: "mine", label: `My work (${openCount})` }, { value: "assigned", label: `Given to others (${openAssigned.length})` }]} /></div> : null}
    {tab === "assigned" && roles.canAssignWork ? <div className="mb-4 md:hidden"><AssignWorkDialog people={people} residents={residents} onCreated={refreshAll} /></div> : null}

    {tab === "assigned" && roles.canAssignWork ? (
      assigned.length === 0
        ? <div className="surface rounded-xl py-16 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-acc-lime" /><h2 className="mt-3 font-semibold">Nothing assigned yet.</h2><p className="mt-1 text-sm text-ink-soft">Use “Assign work” to give someone a clear job.</p></div>
        : <div className="surface overflow-hidden rounded-xl">{assigned.map((task) => <Link key={task.id} to={`/app/todo/${task.id}`} className="grid gap-2 border-b border-rule px-4 py-4 last:border-0 hover:bg-paper-sunken focus-ring md:grid-cols-[1fr_200px_130px_110px] md:items-center">
            <div><div className="text-sm font-semibold">{task.title}</div><div className="text-xs text-ink-soft">{links.filter((l) => l.task_id === task.id).length ? `${task.priority} priority` : "No one yet"}</div></div>
            <span className="truncate text-xs text-ink-soft">{links.filter((l) => l.task_id === task.id).map((l) => personName(people, l.user_id)).join(", ") || "No assignee"}</span>
            <StatusChip value={taskStatusLabel(task.status)} tone={task.status === "submitted" ? "warn" : task.status === "accepted" ? "done" : "neutral"} />
            <span className="text-xs text-ink-soft">{task.due_at ? new Date(task.due_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "No deadline"}</span>
          </Link>)}</div>
    ) : <>
      <DueNowCard todos={mine.todos} onDone={finish} onSnooze={snooze} />
      <AlertsOffCard push={push} />

      <section aria-label="Add a to-do" className="surface rise mb-5 rounded-xl p-3 sm:p-4">
        <form onSubmit={quickAdd} className="flex gap-2" noValidate>
          <label className="sr-only" htmlFor="todo-quick">Add a to-do of your own</label>
          <input id="todo-quick" className="field min-h-11 flex-1 text-sm text-ink" value={quick} maxLength={140} onChange={(e) => { setQuick(e.target.value); setQuickError(null); }} placeholder="Add a to-do of your own" aria-describedby={quickError ? "todo-quick-error" : undefined} aria-invalid={!!quickError} />
          <Button type="submit" className="min-h-11 shrink-0" disabled={quickBusy}><Plus className="h-4 w-4" />{quickBusy ? "Adding…" : "Add"}</Button>
        </form>
        {quickError && <p id="todo-quick-error" role="alert" className="mt-2 rounded-lg border border-signal/50 bg-signal/10 px-3 py-2 text-sm text-ink">{quickError}</p>}
        <button type="button" onClick={openNew} className="focus-ring mt-1 inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-sm font-medium text-signal">
          <BellRing className="h-4 w-4" />Add with a day and reminder
        </button>
      </section>

      <div className="mb-3 flex items-center gap-2 md:flex-wrap md:items-end md:gap-3">
        <div role="group" aria-label="Show Site 99 work, your own, or both" className="no-scrollbar inline-flex min-w-0 gap-1.5 overflow-x-auto p-0.5 max-md:[&_.tab-btn]:px-3">
          {([["all", "All"], ["site", "Site 99"], ["mine", "Mine"]] as const).map(([value, text]) => (
            <button key={value} type="button" aria-pressed={filters.source === value} onClick={() => setFilter("source", value)} className={cn("tab-btn focus-ring", filters.source === value && "hero-ink")}>
              {text} <span className="num text-xs">{countWith(rows, filters, "source", value)}</span>
            </button>
          ))}
        </div>
        {isMobile ? (
          <Button variant="outline" className="ml-auto min-h-11 shrink-0 px-3" onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal className="h-4 w-4" />Filter{moreFilters ? ` ${moreFilters}` : ""}
          </Button>
        ) : (
          <div className="grid flex-1 grid-cols-3 gap-3">{filterFields("todo-filter")}</div>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft md:min-h-11" aria-live="polite">
        <span data-testid="showing" className={anyFilter ? undefined : "max-md:hidden"}>Showing {shown.length} of {outOf}</span>
        {anyFilter && <>
          <span className="text-ink">{activeWords.join(", ")}</span>
          <button type="button" onClick={clearFilters} className="focus-ring min-h-11 rounded-md px-2 font-medium text-signal">Clear filters</button>
        </>}
      </div>

      {(site.error || mine.error) && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-signal/50 bg-signal/10 px-4 py-2 text-sm text-ink">
          {site.error && mine.error ? "Your list could not load." : site.error ? "Your Site 99 work could not load. Your own to-dos are below." : "Your own to-dos could not load. Your Site 99 work is below."}
          <button type="button" onClick={refreshAll} className="focus-ring min-h-11 rounded-md px-2 font-medium text-signal">Try again</button>
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="surface grid gap-2 rounded-xl p-4" aria-busy="true" aria-label="Loading your list">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : shown.length === 0 ? (
        <div className="surface rounded-xl py-14 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-acc-lime" />
          <h2 className="mt-3 font-semibold">{anyFilter ? "Nothing matches these filters." : "All clear."}</h2>
          <p className="mx-auto mt-1 max-w-sm px-4 text-sm text-ink-soft">{anyFilter ? "Try a different filter, or clear them to see everything." : "Nothing is waiting on you. Add a to-do of your own above."}</p>
          {anyFilter && <Button variant="outline" className="mt-4 min-h-11" onClick={clearFilters}>Clear filters</Button>}
        </div>
      ) : (
        <div className="grid gap-5">
          {groups.map((group) => {
            const limit = isMobile && !expanded.has(group.bucket) ? PHONE_ROWS : group.rows.length;
            const hidden = group.rows.length - limit;
            return (
              <section key={group.bucket} className="rise" aria-labelledby={`todo-group-${group.bucket}`}>
                <h2 id={`todo-group-${group.bucket}`} className={cn("mb-2 flex items-center gap-2 text-sm font-bold max-md:text-lg max-md:font-extrabold", group.bucket === "late" ? "text-signal" : "text-ink")}>
                  {group.bucket === "late" && <span aria-hidden className="h-2 w-2 rounded-full bg-signal" />}
                  {BUCKET_LABEL[group.bucket]} <span className={cn("num rounded-md px-1.5 py-0.5 text-xs font-bold", group.bucket === "late" ? "bg-signal/10 text-signal" : "bg-paper-sunken text-ink-soft")}>{group.rows.length}</span>
                </h2>
                <ul className="surface divide-y divide-rule overflow-hidden rounded-xl">
                  {group.rows.slice(0, limit).map(renderRow)}
                </ul>
                {hidden > 0 && (
                  <button type="button" onClick={() => setExpanded((cur) => new Set(cur).add(group.bucket))} className="focus-ring mt-1 min-h-11 w-full rounded-lg text-sm font-medium text-signal">
                    Show {hidden} more
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
      <Button variant="outline" className="mt-5 min-h-12 w-full text-base md:hidden" onClick={() => setSettingsOpen(true)}><Settings2 className="h-4 w-4" />Reminder settings</Button>
    </>}

    <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
      <DialogContent className="bg-paper-raised text-ink">
        <DialogHeader><DialogTitle>Filter</DialogTitle><DialogDescription>Each choice shows how many you would see.</DialogDescription></DialogHeader>
        <div className="grid gap-4">{filterFields("todo-sheet")}</div>
        <div className="flex gap-2">
          <Button variant="outline" className="min-h-11 flex-1" disabled={!moreFilters} onClick={() => { setFilter("when", "open"); setFilter("kind", "all"); setFilter("client", "all"); }}>Clear</Button>
          <Button className="min-h-11 flex-1" onClick={() => setSheetOpen(false)}>Show {shown.length}</Button>
        </div>
      </DialogContent>
    </Dialog>

    <TodoFormDialog open={formOpen} onOpenChange={setFormOpen} start={form} onSave={saveForm} onDelete={remove} />
    <ReminderSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} push={push} />
  </AppShell>;
}
