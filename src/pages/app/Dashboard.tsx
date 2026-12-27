import { withPostDay } from "@/lib/studio";
import { OnboardingSignoffs } from "@/components/residents/OnboardingPanel";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { StatusChip } from "@/components/system";
import { DeckPanel, DeckList, DeckColumn, DeckCard } from "@/components/deck";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CalendarEntry, KIND_LABEL, addDays, loadCalendar, weekStart } from "@/lib/calendarFeed";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

import { useMyAssignments } from "@/hooks/useMyAssignments";
import { useMyRoles, ROLE_LABELS, type StaffRole } from "@/hooks/useMyRoles";
import { weekLabel } from "@/lib/weeks";
import { whenLabel, isOverdue, todayISO } from "@/lib/deck";
import { buildWaiting, type FlowRow, type ResidentLink } from "@/lib/inbox";
import { buildGreeting } from "@/lib/greeting";
import Sparkline from "@/components/deck/Sparkline";
import { useTodo } from "@/hooks/useTodo";

import { buildKpi, kpiWindows, loadKpiRaw, type KpiRaw, type KpiScope } from "@/lib/kpi";
import { loadDashboardLayout, defaultLayoutFor, type PanelItem, type PanelKey } from "@/lib/dashboardPanels";
import { AssignedWorkPanel, SignOffPanel, TeamLoadPanel, useAssignedWork } from "@/components/dashboard/LeadershipPanels";
import { RolePanel } from "@/components/dashboard/RolePanels";
import DeptDashboard from "@/components/dashboard/DeptDashboard";
import ClockInCard from "@/components/dashboard/ClockInCard";
import PhoneHome from "@/components/phone/PhoneHome";
import { useIsMobile } from "@/hooks/use-mobile";
import TopJobs from "@/components/dashboard/TopJobs";
import MyTodosCard from "@/components/dashboard/MyTodosCard";
import PushPromptBanner from "@/components/dashboard/PushPromptBanner";
import { deptFor } from "@/lib/deptMetrics";

type PendingWeek = {
  account_id: string;
  resident_name: string;
  platform: string;
  handle: string;
  week_start: string;
};

const FOUNDER_ROLES = ["admin", "founder", "managing_director", "creative_director"] as const;

const LIVE = ["Idea", "Approved", "Crewed", "Scheduled", "Shooting", "Editing", "Review", "Handover"];

/** Phones get their own home, as designed; a computer keeps the full dashboard. Only one of them loads. */
export default function Dashboard() {
  const phone = useIsMobile();
  const { userId, viewRole, seeAs, positions, roles, canSeeFinance } = useMyRoles();
  const { items } = useTodo();
  if (phone === undefined) return null;
  if (!phone) return <DeskDashboard />;
  return (
    <AppShell>
      <Seo title="Home · Site 99" description="Site 99 operating system." path="/app" noindex />
      <PhoneHome userId={userId} items={items} job={seeAs ?? viewRole ?? positions[0] ?? (roles.includes("admin") ? "admin" : "team_member")} canSeeFinance={canSeeFinance} />
    </AppShell>
  );
}

function DeskDashboard() {
  const { roles, positions, viewRole, setViewRole, title, canSeeFinance, departments, isLeadership, displayName, email, userId, has } = useMyRoles();
  const { items: todoItems } = useTodo();
  const { isContact: amContact, isHandler: amHandler } = useMyAssignments();
  const isFounder = has(...FOUNDER_ROLES);
  const assignedWork = useAssignedWork(userId);

  /* Which blocks this person sees, and in what order: their own layout, then their role's, then the built-in default. */
  const [layout, setLayout] = useState<PanelItem[]>(() => defaultLayoutFor(roles));
  useEffect(() => {
    let cancelled = false;
    loadDashboardLayout(userId, viewRole ? [viewRole] : roles).then((l) => {
      if (!cancelled) setLayout(l);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, roles, viewRole]);



  const [myShares, setMyShares] = useState<{ resident_name: string; kind: string; computed_ugx: number }[]>([]);
  const [clients, setClients] = useState<number | null>(null);
  const [flow, setFlow] = useState<FlowRow[]>([]);
  const [resLinks, setResLinks] = useState<ResidentLink[]>([]);
  const [myCrew, setMyCrew] = useState<{ content_id: string; role: string }[]>([]);
  const [pendingWeeks, setPendingWeeks] = useState<PendingWeek[]>([]);
  const [shootPrompts, setShootPrompts] = useState<{ id: string; client: string; why: string; date: string | null }[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { count } = await supabase.from("residents").select("id", { count: "exact", head: true });
      if (!cancelled) setClients(count ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const [{ data: rows }, { data: rs }, { data: cw }, { data: weeks }, { data: shares }] = await Promise.all([
        supabase
          .from("content_items")
          .select("id, ref_no, title, stage, resident_id, shoot_at, planned_at, scheduled_post_at, metrics_due_at")
          .not("stage", "in", '("Archived","Rejected")'),
        supabase.rpc("resident_options"),
        supabase.from("content_crew").select("content_id, role").eq("user_id", userId),
        supabase.rpc("my_pending_account_weeks"),
        supabase.from("client_assignments").select("residents(name)").eq("user_id", userId),
      ]);
      if (cancelled) return;
      setFlow(withPostDay(rows as unknown as FlowRow[]));
      setResLinks((rs as unknown as ResidentLink[]) ?? []);
      setMyCrew((cw as { content_id: string; role: string }[]) ?? []);
      setPendingWeeks((weeks as unknown as PendingWeek[]) ?? []);
      setMyShares(((shares as unknown as { residents: { name: string } | null }[]) ?? []).map((r) => ({ resident_name: r.residents?.name ?? "Client", kind: "Handler", computed_ugx: 0 })));
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || !departments.content) return;
    let cancelled = false;
    (async () => {
      const today = todayISO();
      const [{ data: dd }, { data: rs }] = await Promise.all([
        supabase.from("shoot_days").select("id, resident_id, status, shoot_date").in("status", ["draft", "confirmed", "shooting"]),
        supabase.rpc("resident_options"),
      ]);
      if (cancelled) return;
      const names = new Map(((rs as unknown as ResidentLink[]) ?? []).map((r) => [r.id, r.name]));
      const rows = ((dd as unknown as { id: string; resident_id: string; status: string; shoot_date: string | null }[]) ?? [])
        .filter((d) => d.status === "draft" || (d.shoot_date ?? "") <= today)
        .map((d) => ({
          id: d.id,
          date: d.shoot_date,
          client: names.get(d.resident_id) ?? "Client",
          why: d.status === "draft" ? "Needs a date and gear" : d.status === "shooting" ? "On the shoot" : "Shoot day is today",
        }));
      setShootPrompts(rows);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, departments.content]);

  const waiting = useMemo(
    () => buildWaiting({ userId, flow, resLinks, myCrew, isFounder, amContact, amHandler }),
    [flow, resLinks, myCrew, userId, isFounder, amContact, amHandler]
  );


  const live = flow.filter((f) => LIVE.includes(f.stage));
  const mine = new Set(myCrew.map((c) => c.content_id));
  const onMyPlate = live.filter((f) => mine.has(f.id));

  /** Dated things happening now — shoots, posts due, numbers due. */
  const today = useMemo(() => {
    const t = todayISO();
    const rows: { id: string; when: string; title: string; note: string; to: string; late: boolean }[] = [];
    shootPrompts.forEach((s) =>
      rows.push({ id: `s-${s.id}`, when: whenLabel(s.date), title: s.client, note: s.why, to: "/app/shoots", late: isOverdue(s.date) })
    );
    flow
      .filter((f) => f.stage === "Handover" && f.planned_at && f.planned_at.slice(0, 10) <= t)
      .forEach((f) =>
        rows.push({
          id: `p-${f.id}`,
          when: whenLabel(f.planned_at),
          title: f.title,
          note: "Due to be posted",
          to: `/app/content/${f.ref_no}`,
          late: isOverdue(f.planned_at),
        })
      );
    todoItems.filter((item) => item.kind === "leadership" && item.due && item.due.slice(0, 10) <= t).forEach((item) => rows.push({ id: item.id, when: whenLabel(item.due), title: item.title, note: item.move, to: item.to, late: isOverdue(item.due) }));
    return rows.slice(0, 8);
  }, [shootPrompts, flow, todoItems]);

  /* ---- KPI performance: last 30 days against the 30 before ---- */
  const windows = useMemo(() => kpiWindows(), []);
  const [kpiRaw, setKpiRaw] = useState<KpiRaw | null>(null);
  const [scope, setScope] = useState<KpiScope>("mine");

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadKpiRaw(userId, windows).then((raw) => {
      if (!cancelled) setKpiRaw(raw);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, windows]);

  const kpi = useMemo(
    () =>
      kpiRaw
        ? buildKpi({
            userId,
            scope: isLeadership ? scope : "mine",
            content: kpiRaw.content,
            crew: kpiRaw.crew,
            metrics: kpiRaw.metrics,
            shoots: kpiRaw.shoots,
            shootItems: kpiRaw.shootItems,
            myAccountIds: kpiRaw.myAccountIds,
            myResidentIds: kpiRaw.myResidentIds,
            targets: kpiRaw.targets,
            pendingWeeks: pendingWeeks.length,
            windows,
          })
        : null,
    [kpiRaw, userId, scope, isLeadership, pendingWeeks.length, windows]
  );



  const [weekOffset, setWeekOffset] = useState(0);
  const [weekEntries, setWeekEntries] = useState<CalendarEntry[]>([]);
  const weekFrom = useMemo(() => addDays(weekStart(todayISO()), weekOffset * 7), [weekOffset]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekFrom, i)), [weekFrom]);

  useEffect(() => {
    let cancelled = false;
    loadCalendar(weekFrom, addDays(weekFrom, 6)).then((d) => {
      const seen = new Set<string>();
      const once = d.entries.filter((e) => {
        if (e.kind !== "task") return true;
        const key = `${e.to}-${e.date}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (!cancelled) setWeekEntries(once);
    });
    return () => {
      cancelled = true;
    };
  }, [weekFrom]);


  const thisWeek = useMemo(
    () => weekEntries.filter((e) => e.kind !== "busy" && e.date >= todayISO()).slice(0, 10),
    [weekEntries]
  );

  const kampalaNow = useMemo(() => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Kampala",
      hour: "2-digit",
      hour12: false,
      weekday: "short",
      day: "numeric",
      month: "numeric",
    }).formatToParts(new Date());
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const weekdayIdx = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
    return {
      hour: Number(get("hour")) || 0,
      weekday: weekdayIdx < 0 ? new Date().getDay() : weekdayIdx,
      dayOfMonth: Number(get("day")) || 1,
      month: (Number(get("month")) || 1) - 1,
    };
  }, []);

  const shootsToday = useMemo(
    () => weekEntries.filter((e) => e.kind === "shoot" && e.date === todayISO()).length,
    [weekEntries]
  );

  const { headline, note: tagline } = buildGreeting({
    name: displayName || email || "there",
    hour: kampalaNow.hour,
    weekday: kampalaNow.weekday,
    dayOfMonth: kampalaNow.dayOfMonth,
    month: kampalaNow.month,
    roleLabel: viewRole ? ROLE_LABELS[viewRole] : title ?? undefined,
    waiting: todoItems.length,
    onMyPlate: onMyPlate.length,
    shootsToday,
    eventsThisWeek: thisWeek.length,
  });

  return (
    <AppShell>
      <Seo title="Command deck · Site 99" description="Site 99 operating system." path="/app" noindex />
      <OnboardingSignoffs />

      <header className="rise mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow eyebrow-dot mb-1.5 text-signal">Your day</p>
          <h1 className="display text-[1.7rem] md:text-[42px] md:leading-[1.05]">{headline}</h1>
          <p className="mt-2 text-sm text-ink-soft md:text-[15px]">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Kampala" })}. {tagline}</p>
        </div>
        {positions.length > 1 && (
          <label className="text-sm font-semibold text-ink-soft">
            <span className="sr-only">Dashboard view</span>
            <select id="dashboard-position" className="field min-h-11 w-auto py-1.5 text-sm" value={viewRole ?? "all"} onChange={(event) => setViewRole(event.target.value === "all" ? null : event.target.value as StaffRole)}>
              <option value="all">Main position</option>
              {positions.map((position) => <option key={position} value={position}>{ROLE_LABELS[position]}</option>)}
            </select>
          </label>
        )}
      </header>

      <PushPromptBanner userId={userId} />
      <TopJobs userId={userId} items={todoItems} />
      <div className="mt-3.5"><ClockInCard userId={userId} /></div>

      <DeptDashboard dept={deptFor(viewRole, positions)} userId={userId} canSeeFinance={canSeeFinance} />

      <h2 className="display mb-3 mt-8 text-lg md:text-xl">Your week</h2>
      <div className={`grid items-start gap-3.5 ${layout.some((i) => i.key === "today") ? "lg:grid-cols-2" : ""}`}>
        <MyTodosCard userId={userId} className="mb-0" />
        {layout.some((i) => i.key === "today") && (
          <DeckColumn title="Today and late" count={today.length} to="/app/todo?when=today" empty="Nothing due today.">
            {today.map((r) => (
              <DeckCard key={r.id} to={r.to} eyebrow={r.when} title={r.title} note={r.note} tone={r.late ? "late" : "default"} />
            ))}
          </DeckColumn>
        )}
      </div>

      {(() => {
        const columnPanel = (key: PanelKey) => {
          if (key === "today") return null; // shown above, beside my own to-dos
          if (key === "week")
            return (
              <DeckColumn key="week" title="This week" count={thisWeek.length} to="/app/calendar" toLabel="Calendar" empty="Nothing else this week." delay={60}>
                {thisWeek.map((e) => (
                  <DeckCard
                    key={e.id}
                    to={e.to}
                    eyebrow={`${KIND_LABEL[e.kind]} · ${e.date.slice(8, 10)}/${e.date.slice(5, 7)}`}
                    title={e.title}
                    note={e.note}
                  />
                ))}
              </DeckColumn>
            );
          if (key === "kpi")
            return (
              <DeckColumn
                key="kpi"
                title={scope === "studio" && isLeadership ? "How the studio is doing" : "How you are doing"}
                delay={120}
                empty="No figures yet."
              >
                {isLeadership && (
                  <div className="mb-1 flex items-center gap-2">
                    {(["mine", "studio"] as KpiScope[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setScope(s)}
                        aria-pressed={scope === s}
                        className={`tab-btn focus-ring !flex-1 ${scope === s ? "hero-ink" : ""}`}
                      >
                        {s === "mine" ? "Mine" : "Studio"}
                      </button>
                    ))}
                  </div>
                )}

                {!kpi ? (
                  <p className="px-2 py-6 text-center text-sm text-ink-soft" aria-busy="true">Adding up your numbers…</p>
                ) : kpi.empty && scope === "mine" ? (
                  <p className="px-2 py-6 text-center text-sm text-ink-soft">
                    Nothing posted or recorded in the last 30 days, your figures appear here as soon as work is done.
                  </p>
                ) : (
                  <>
                    {kpi.figures.map((f) => (
                      <DeckCard
                        key={f.key}
                        to={f.to}
                        eyebrow={f.label}
                        title={f.value}
                        note={f.note}
                        below={
                          <>
                            <Sparkline
                              points={f.series}
                              rising={f.delta === null ? undefined : f.delta >= 0}
                              title={`${f.label}, last eight weeks`}
                            />
                            {f.progress !== null && (
                              <div className="mt-2 h-1 w-full rounded-full bg-paper-sunken overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${f.progress >= 1 ? "bg-acc-lime" : "bg-signal"}`}
                                  style={{ width: `${Math.round(f.progress * 100)}%` }}
                                />
                              </div>
                            )}
                            {f.progress !== null && f.target !== null && (
                              <p className="mt-1 text-[10px] text-ink-faint">
                                {Math.round(f.progress * 100)}% of this month's target of {f.target.toLocaleString()}
                              </p>
                            )}
                          </>
                        }
                        right={
                          f.delta === null ? undefined : (
                            <span
                              className={`num text-[11px] tabular-nums whitespace-nowrap ${
                                f.delta > 0 ? "text-acc-lime" : f.delta < 0 ? "text-signal" : "text-ink-faint"
                              }`}
                            >
                              {f.delta > 0 ? "▲" : f.delta < 0 ? "▼" : "="} {Math.abs(f.delta).toLocaleString()}
                              {f.deltaUnit}
                            </span>
                          )
                        }
                      />
                    ))}
                    {kpi.best && kpi.worst && kpi.best !== kpi.worst && (
                      <p className="px-2 pt-1 text-[11px] text-ink-soft">
                        Strongest: <span className="text-ink">{kpi.best}</span> · push on{" "}
                        <span className="text-signal">{kpi.worst}</span>
                      </p>
                    )}
                  </>
                )}
              </DeckColumn>
            );
          return null;
        };

        const fullPanel = (key: PanelKey, index: string) => {
          if (key === "weekgrid")
            return (
              <section key="weekgrid" className="rise mt-6">
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <h2 className="text-base font-bold tracking-tight">Day by day</h2>
                  <span className="text-xs text-ink-soft">from {weekFrom}</span>
                  <div className="ml-auto flex items-center overflow-hidden rounded-lg border border-rule bg-paper-raised">
                    <button onClick={() => setWeekOffset((n) => n - 1)} className="grid min-h-10 min-w-10 place-items-center hover:text-signal focus-ring" aria-label="Previous week">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button onClick={() => setWeekOffset(0)} className="min-h-10 px-3 text-xs font-semibold focus-ring">
                      This week
                    </button>
                    <button onClick={() => setWeekOffset((n) => n + 1)} className="grid min-h-10 min-w-10 place-items-center hover:text-signal focus-ring" aria-label="Next week">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  <Link to="/app/calendar" className="inline-flex min-h-10 items-center text-xs font-semibold text-signal focus-ring whitespace-nowrap">
                    Full calendar
                  </Link>
                </div>
                <div className="grid gap-2 md:grid-cols-7">
                  {weekDays.map((d) => {
                    const list = weekEntries.filter((e) => e.date === d);
                    const isToday = d === todayISO();
                    return (
                      <div key={d} className={`surface rounded-xl p-2 ${isToday ? "border-signal/50" : ""}`}>
                        <div className="flex items-baseline justify-between px-1 pb-2">
                          <span className="text-xs font-semibold text-ink-soft">{DAY_LABELS[new Date(`${d}T00:00:00Z`).getUTCDay()]}</span>
                          <span className={`num text-sm tabular-nums ${isToday ? "text-signal font-semibold" : ""}`}>
                            {Number(d.slice(8, 10))}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {list.length === 0 && <p className="px-1 py-3 text-xs text-ink-faint">Clear</p>}
                          {list.slice(0, 4).map((e) =>
                            e.to ? (
                              <Link
                                key={e.id}
                                to={e.to}
                                className="tile block rounded-lg px-2 py-1.5 text-[11px] hover:border-signal/50 focus-ring"
                              >
                                <div className="truncate">{e.title}</div>
                                <div className="text-[10px] text-ink-faint truncate">{KIND_LABEL[e.kind]}</div>
                              </Link>
                            ) : (
                              <div
                                key={e.id}
                                className="rounded border border-dashed border-ink-faint/60 px-2 py-1.5 text-[11px] text-ink-soft"
                              >
                                <div className="truncate">{e.title}</div>
                                <div className="text-[10px] text-ink-faint truncate">{e.note}</div>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );

          if (key === "numbers")
            return pendingWeeks.length > 0 ? (
              <DeckPanel
                key="numbers"
                index={index}
                title={`Weekly numbers, ${weekLabel(pendingWeeks[0].week_start)}`}
                hint={`${pendingWeeks.length} account${pendingWeeks.length === 1 ? "" : "s"} to fill`}
              >
                <DeckList>
                  {pendingWeeks.map((p) => (
                    <li key={p.account_id} className="px-4 py-3 flex items-center gap-3 flex-wrap">
                      <span className="text-sm font-semibold">{p.resident_name}</span>
                      <StatusChip value={p.platform} tone="violet" />
                      <span className="text-xs text-ink-faint truncate">{p.handle}</span>
                      <Link to="/app/residents" className="ml-auto eyebrow text-signal focus-ring whitespace-nowrap">
                        Add the week
                      </Link>
                    </li>
                  ))}
                </DeckList>
              </DeckPanel>
            ) : null;

          if (key === "share")
            return myShares.length > 0 ? (
              <DeckPanel key="share" index={index} title="Clients you handle" hint="Your pay is on My KPI">
                <DeckList>
                  {myShares.map((s) => (
                    <li key={`${s.resident_name}-${s.kind}`} className="px-4 py-3 flex items-center gap-3">
                      <span className="text-sm font-semibold">{s.resident_name}</span>
                      <span className="eyebrow text-ink-faint">{s.kind}</span>
                      
                    </li>
                  ))}
                </DeckList>
              </DeckPanel>
            ) : null;

          if (key === "assigned_work") return <AssignedWorkPanel key="assigned_work" work={assignedWork} index={index} />;
          if (key === "signoffs") return <SignOffPanel key="signoffs" work={assignedWork} index={index} />;
          if (key === "team_load") return <TeamLoadPanel key="team_load" work={assignedWork} index={index} />;
          return <RolePanel key={key} panelKey={key} userId={userId} index={index} />;
        };

        const blocks: JSX.Element[] = [];
        let columns: (JSX.Element | null)[] = [];
        let counter = 0;
        const flushColumns = () => {
          const filled = columns.filter(Boolean);
          if (filled.length) {
            blocks.push(
              <div key={`cols-${blocks.length}`} className="mt-3 grid gap-3 lg:grid-cols-3 md:grid-cols-2">
                {filled}
              </div>
            );
          }
          columns = [];
        };

        layout.forEach((item) => {
          if (item.width === "column") {
            columns.push(columnPanel(item.key));
            return;
          }
          flushColumns();
          counter += 1;
          blocks.push(fullPanel(item.key, String(counter).padStart(2, "0")) ?? <span key={`skip-${item.key}`} className="hidden" />);
        });
        flushColumns();
        return blocks;
      })()}


    </AppShell>
  );
}
