import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronRight, MapPin, Plus } from "lucide-react";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";
import { StatusChip } from "@/components/system/StatusChip";
import { DateTile } from "@/components/phone/PhonePages";
import { PlanSheet } from "@/components/shoots/DaySheets";
import { Faces, red, soft } from "@/components/content/bits";
import { useShoots } from "@/hooks/useShoots";
import { callAt, checks, closed, crewOfDay, dayStatus, gap, placeOf, toFilm, type Place, type ShootDay } from "@/lib/shoots";
import { cn } from "@/lib/utils";

const GROUPS: [Place, string][] = [["now", "On now"], ["plan", "Still to plan"], ["week", "Next 7 days"], ["later", "Later"]];
const month = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "No date");
const H = ({ children, n }: { children: string; n?: string }) => <div className="mb-2 mt-6 flex items-baseline justify-between gap-3"><h2 className="text-lg font-extrabold tracking-tight">{children}</h2>{n && <span className="text-sm text-ink-soft">{n}</span>}</div>;

/** Every shoot day: what is on now, what needs planning, and who is still waiting to be filmed. */
export default function Shoots() {
  const s = useShoots(), { st } = s;
  const [tab, setTab] = useState<"next" | "past">("next"), [plan, setPlan] = useState<string | null>(null), [who, setWho] = useState(""), [show, setShow] = useState(20);
  const facts = (d: ShootDay) => {
    const shots = s.shots.filter((x) => x.shoot_day_id === d.id), ids = shots.map((x) => x.content_id), crew = crewOfDay(ids.flatMap((i) => st.crew[i] ?? []), ids, (u) => st.person(u)?.name ?? "Someone"), kit = s.books.filter((b) => b.shoot_day_id === d.id).length;
    return { shots, got: shots.filter((x) => x.outcome === "shot").length, crew, missing: checks(d, shots.length, crew.people.length, crew.open.length, kit).filter((c) => !c.ok && c.key !== "date"), mine: crew.people.some((p) => p.user === st.userId) };
  };
  const taken = useMemo(() => new Set(s.shots.filter((x) => x.outcome === "planned" && s.days.some((d) => d.id === x.shoot_day_id && !closed(d))).map((x) => x.content_id)), [s.shots, s.days]);
  const waiting = useMemo(() => toFilm(st.items, taken), [st.items, taken]);
  const nameOf = (o: string) => st.ownerName(o.startsWith("r:") ? { resident_id: o.slice(2), project_id: null } : { resident_id: null, project_id: o.slice(2) });
  const past = s.days.filter((d) => closed(d) && (!who || s.owner(d) === who)).sort((a, b) => (b.shoot_date ?? "").localeCompare(a.shoot_date ?? ""));
  const wrapped = s.days.filter((d) => d.status === "done"), recent = wrapped.filter((d) => d.shoot_date && gap(d.shoot_date, st.today) <= 90 && d.shoot_date <= st.today);
  const rs = s.shots.filter((x) => recent.some((d) => d.id === x.shoot_day_id)), filmed = rs.filter((x) => x.outcome === "shot" || x.outcome === "partly").length;

  const row = (d: ShootDay, old = false) => { const f = facts(d), t = dayStatus(d, st.today); return (
    <li key={d.id}><Link to={`/app/shoots/${d.id}`} className="focus-ring flex min-h-[84px] items-center gap-3.5 rounded-md py-3">
      <DateTile date={d.shoot_date} />
      <span className="min-w-0 flex-1"><span className="line-clamp-2 text-base font-bold leading-snug text-ink">{s.owner(d)}</span>
        <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{(old ? [f.shots.length ? `${f.got} of ${f.shots.length} shot` : "No shots recorded", d.location] : [callAt(d) ? `Call at ${callAt(d)}` : "", d.location, f.shots.length ? `${f.shots.length} ${f.shots.length === 1 ? "shot" : "shots"}` : "no shots yet"]).filter(Boolean).join(", ")}</span>
        {!old && <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm"><StatusChip value={t.text} tone={t.tone} />{f.mine && <StatusChip value="You are on this" tone="violet" />}{f.missing.length > 0 && <span className="text-ink-soft">Missing {f.missing.map((c) => c.label.split(",")[0].toLowerCase()).join(", ")}</span>}</span>}</span>
      <span className="max-md:hidden"><Faces people={f.crew.people.map((p) => (p.user ? st.person(p.user) : null))} max={3} /></span>{old && d.status === "cancelled" && <StatusChip value="Called off" tone="stop" />}
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />
    </Link></li>); };
  const next = s.days.filter((d) => !closed(d)).sort((a, b) => (a.shoot_date ?? "9999").localeCompare(b.shoot_date ?? "9999"));
  const btn = st.content && <button type="button" onClick={() => setPlan("")} className={cn(red, "max-md:w-full")}><Plus className="h-5 w-5" aria-hidden />Plan a shoot day</button>;

  return (
    <AppShell eyebrow="Content">
      <Seo title="Shoot days · Site 99" description="Every shoot day, what is on it and what it still needs." path="/app/shoots" noindex />
      <PageHeader eyebrow="Content" title="Shoot days." lede="Plan the day, run the shot list, and send everything to editing." actions={btn || undefined} />
      {s.error && <p role="alert" className="surface mt-3 p-4 font-semibold text-signal">The shoot days did not load. {s.error.message}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-6"><div role="tablist" aria-label="Which days" className="flex gap-2">{([["next", "Coming up"], ["past", "Wrapped"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("tab-btn focus-ring", tab === k && "hero-ink")}>{l}</button>)}</div><Link to="/app/calendar" className="tab-btn focus-ring ml-auto"><CalendarDays className="h-4 w-4" aria-hidden />Calendar</Link></div>
      {s.loading ? <p className="py-10 text-base text-ink-soft">Loading the shoot days.</p> : tab === "next" ? (
        <div className="grid items-start gap-x-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
          <div className="min-w-0">
            {GROUPS.map(([k, l]) => { const list = next.filter((d) => placeOf(d, st.today) === k); return list.length ? <section key={k}><H n={String(list.length)}>{l}</H><ul className="surface divide-y divide-rule !px-4 !py-1">{list.map((d) => row(d))}</ul></section> : null; })}
            {!next.length && <section className="hero-ink mt-5 p-6"><h2 className="text-2xl font-extrabold tracking-tight">No shoot is planned</h2><p className="mt-1.5 max-w-md text-base">{waiting.length ? `${waiting.reduce((a, g) => a + g.items.length, 0)} approved posts are waiting to be filmed for ${waiting.length} ${waiting.length === 1 ? "client" : "clients"}. Start with ${nameOf(waiting[0].owner)}.` : "Every approved post has been filmed. New ones show here when they are approved."}</p>{st.content && waiting.length > 0 && <button type="button" onClick={() => setPlan(waiting[0].owner)} className="hero-btn focus-ring mt-5 min-h-12 px-6 text-base font-bold">Plan {nameOf(waiting[0].owner)}</button>}</section>}
          </div>
          <aside>
            {waiting.length > 0 && <section><H>Waiting to be filmed</H><ul className="surface divide-y divide-rule !px-4 !py-1">{waiting.slice(0, 8).map((g) => <li key={g.owner} className="flex min-h-[64px] items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{nameOf(g.owner)}</span><span className="block text-sm text-ink-soft">{g.items.length} {g.items.length === 1 ? "post" : "posts"}</span></span>{st.content && <button type="button" onClick={() => setPlan(g.owner)} className="tab-btn focus-ring shrink-0">Plan</button>}</li>)}</ul></section>}
            {recent.length > 0 && <section><H>Last 90 days</H><dl className="surface grid grid-cols-3 gap-3 p-4">{[["Shoot days", String(recent.length)], ["Posts filmed", String(filmed)], ["Got the shot", rs.length ? `${Math.round((filmed / rs.length) * 100)}%` : "None"]].map(([k, v]) => <div key={k}><dd className="num text-2xl font-extrabold tracking-tight">{v}</dd><dt className="text-sm text-ink-soft">{k}</dt></div>)}</dl></section>}
          </aside>
        </div>
      ) : (
        <>
          <label className="mt-4 block md:max-w-xs"><span className="sr-only">Client</span><select value={who} onChange={(e) => { setWho(e.target.value); setShow(20); }} className="field min-h-12 w-full text-base"><option value="">Every client</option>{[...new Set(s.days.filter(closed).map((d) => s.owner(d)))].sort().map((n) => <option key={n}>{n}</option>)}</select></label>
          {[...past.slice(0, show).reduce((m, d) => m.set(month(d.shoot_date), [...(m.get(month(d.shoot_date)) ?? []), d]), new Map<string, ShootDay[]>())].map(([m, l]) => <section key={m}><H n={`${l.length} ${l.length === 1 ? "day" : "days"}`}>{m}</H><ul className="surface divide-y divide-rule !px-4 !py-1">{l.map((d) => row(d, true))}</ul></section>)}
          {!past.length && <p className="surface mt-4 p-6 text-base text-ink-soft"><MapPin className="mb-2 h-6 w-6" aria-hidden />No wrapped days here yet.</p>}
          {past.length > show && <button type="button" onClick={() => setShow((n) => n + 20)} className={cn(soft, "mt-4 w-full")}>Show older days</button>}
        </>
      )}
      <PlanSheet s={s} first={plan || undefined} open={plan !== null} onClose={() => setPlan(null)} />
    </AppShell>
  );
}
