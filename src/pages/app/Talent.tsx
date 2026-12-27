import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, ChevronRight, Mail, MessageCircle, Pencil, Phone, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";
import { StatusChip } from "@/components/system/StatusChip";
import { DateTile, ShellName } from "@/components/phone/PhonePages";
import { Box, red, soft } from "@/components/content/bits";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import PhotoPick from "@/components/studio/PhotoPick";
import { Campaigns, Forecasts } from "@/components/talent/Campaigns";
import { AgreementSheet, BookSheet, ChangeBooking, ConfirmSheet, db, LoginSheet, PersonSheet } from "@/components/talent/sheets";
import { useMyRoles } from "@/hooks/useMyRoles";
import { usePhotos } from "@/lib/studioPhotos";
import { niceDay } from "@/lib/studio";
import { agreementTag, bookingTag, daysLeft, handleLink, isOn, jobOf, nextOf, owedTo, placeName, projectOf, short, waNumber, type Agreement, type Booking, type Campaign, type CT, type Forecast, type Project, type Res, type Result, type Save, type Shoot, type Talent, type TLogin } from "@/lib/talent";
import { kampalaToday } from "@/lib/todoDates";
import { cn } from "@/lib/utils";

const TITLES: Record<string, [string, string]> = {
  overview: ["Talent.", "Who needs an answer, who is booked, and what is owed."], roster: ["Roster.", "Everyone we sign or hire. Find who is free, then book them."], bookings: ["Bookings.", "Every job, from asking to paid."],
  contracts: ["Agreements.", "Where we can use the content, and until when."], campaigns: ["Campaigns.", "Plan campaigns, attach talent and record what really happened."], forecasts: ["Forecasts.", "Estimate reach, cost and return before you commit."],
};
const ugx = (n: number) => `UGX ${n.toLocaleString("en-GB")}`;
const fullDay = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const EMPTY = { talent: [] as Talent[], logins: [] as TLogin[], bookings: [] as Booking[], contracts: [] as Agreement[], campaigns: [] as Campaign[], ct: [] as CT[], results: [] as Result[], forecasts: [] as Forecast[], residents: [] as Res[], projects: [] as Project[], shoots: [] as Shoot[] };
type Data = typeof EMPTY;
type Sheet = { k: "person"; t: Talent | null } | { k: "book"; who?: string; day?: string; shoot?: string } | { k: "change"; b: Booking } | { k: "agree"; who?: string } | { k: "login"; t: Talent; l: TLogin | null } | { k: "confirm"; b: Booking } | null;
type Ctx = Data & { today: string; canManage: boolean; canSign: boolean; photos: Record<string, string>; save: Save; load: () => void; open: (s: Sheet) => void; name: (id: string | null) => string; client: (id: string | null) => string; place: (b: Booking) => string };

/** Their photo, or their initials set large, so a card without a picture still looks finished. */
const Portrait = ({ t, src, className }: { t: Talent; src?: string; className?: string }) => <span className={cn("hero-ink relative grid shrink-0 place-items-center overflow-hidden !shadow-none", className)}>{src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span aria-hidden className="text-[clamp(1.4rem,38cqw,5rem)] font-black tracking-[-0.06em] text-white/90">{t.name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}</span>}</span>;
const Row = ({ children, to }: { children: ReactNode; to?: string }) => { const c = "flex min-h-[68px] items-center gap-3.5 py-3"; return <li>{to ? <Link to={to} className={cn(c, "focus-ring rounded-md")}>{children}</Link> : <div className={c}>{children}</div>}</li>; };
const None = ({ children }: { children: ReactNode }) => <p className="py-1 text-[15px] text-ink-soft">{children}</p>;
const page = (id: string) => `/app/talent/roster?who=${id}`;

export default function TalentPage() {
  const { tab = "overview" } = useParams(), [query] = useSearchParams(), go = useNavigate(), { has, isLeadership, canEditContent } = useMyRoles();
  const canManage = isLeadership || has("talent_director"), today = kampalaToday();
  const [d, setD] = useState<Data>(EMPTY), [ready, setReady] = useState(false), [bad, setBad] = useState(""), [sheet, open] = useState<Sheet>(null);
  const load = useCallback(async () => {
    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const [t, l, b, c, cp, x, r, f, rs, sd, pj] = await Promise.all([
      db.from("talent").select("*").order("name"), db.from("talent_users").select("id, talent_id, user_id, email"), db.from("talent_bookings").select("*").order("booked_on", { ascending: false }), db.from("talent_contracts").select("*").order("ends_on"),
      db.from("campaigns").select("*").order("created_at", { ascending: false }), db.from("campaign_talent").select("*"), db.from("campaign_results").select("*").order("recorded_on", { ascending: false }), db.from("campaign_forecasts").select("*").order("created_at", { ascending: false }),
      db.from("residents").select("id, name").is("archived_at", null).order("name"), db.from("shoot_days").select("id, resident_id, project_id, shoot_date, status").or(`shoot_date.gte.${since},shoot_date.is.null`).order("shoot_date"), db.from("projects").select("id, title").order("display_order"),
    ]);
    setBad(t.error?.message ?? b.error?.message ?? "");
    setD({ talent: (t.data ?? []).map((p: Talent) => ({ ...p, handles: Array.isArray(p.handles) ? p.handles : [] })), logins: l.data ?? [], bookings: b.data ?? [], contracts: c.data ?? [], campaigns: cp.data ?? [], ct: x.data ?? [], results: r.data ?? [], forecasts: f.data ?? [], residents: rs.data ?? [], projects: pj.data ?? [], shoots: sd.data ?? [] });
    setReady(true);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save: Save = async (p, ok) => { const { error } = await p; if (error) { toast.error(error.message); return false; } toast.success(ok); void load(); return true; };
  /* A shoot day sends people here to pick its talent, then gets them back. */
  const wanted = query.get("book"); useEffect(() => { if (ready && wanted && canManage) open({ k: "book", shoot: wanted }); }, [ready, wanted, canManage]);
  const photos = usePhotos(d.talent.map((t) => t.photo_path)), who = tab === "roster" ? d.talent.find((t) => t.id === query.get("who")) : undefined;
  const c: Ctx = { ...d, today, canManage, canSign: canManage || has("legal"), photos, save, load: () => void load(), open, name: (id) => d.talent.find((t) => t.id === id)?.name ?? "Someone", client: (id) => d.residents.find((r) => r.id === id)?.name ?? "",
    place: (b) => { const s = d.shoots.find((x) => x.id === b.shoot_day_id), who = d.residents.find((r) => r.id === b.resident_id)?.name ?? d.projects.find((p) => p.id === s?.project_id)?.title; return b.shoot_day_id ? `${who ?? "A"} shoot day` : projectOf(b) ?? d.campaigns.find((x) => x.id === b.campaign_id)?.name ?? who ?? ""; } };
  const [title, lede] = TITLES[tab] ?? TITLES.overview;
  const act = ["overview", "roster", "bookings"].includes(tab) && canManage && d.talent.length ? ["Book talent", () => open({ k: "book" })] as const : tab === "contracts" && c.canSign ? ["New agreement", () => open({ k: "agree" })] as const : null;
  const btn = act && <button type="button" onClick={act[1]} className={cn(red, "max-md:flex-1")}>{act[0] === "Book talent" ? <CalendarPlus className="h-5 w-5" aria-hidden /> : <Plus className="h-5 w-5" aria-hidden />}{act[0]}</button>, add = tab === "roster" && canManage && <button type="button" onClick={() => open({ k: "person", t: null })} className={cn(d.talent.length ? soft : red, "max-md:flex-1")}><Plus className="h-5 w-5" aria-hidden />Add talent</button>;
  return (
    <AppShell eyebrow="Talent & Campaigns">
      <Seo title="Talent · Site 99" description="Talent roster, bookings, campaigns and forecasts." path="/app/talent" noindex />
      {!who && <><PageHeader eyebrow="Talent" title={title} lede={lede} actions={btn || add ? <div className="flex gap-2 max-md:w-full">{add}{btn}</div> : undefined} /></>}
      {bad && <p role="alert" className="surface mb-4 p-4 font-semibold text-signal">The talent list did not load. {bad}</p>}
      {!ready ? <p className="py-10 text-base text-ink-soft">Loading.</p> : who ? <Profile c={c} t={who} /> : tab === "roster" ? <Roster c={c} /> : tab === "bookings" ? <Bookings c={c} /> : tab === "contracts" ? <Agreements c={c} />
        : tab === "campaigns" ? <Campaigns talent={d.talent} campaigns={d.campaigns} ct={d.ct} results={d.results} forecasts={d.forecasts} residents={d.residents} canManage={canManage} save={save} tName={c.name} rName={c.client} />
          : tab === "forecasts" ? <Forecasts talent={d.talent} campaigns={d.campaigns} ct={d.ct} results={d.results} forecasts={d.forecasts} canManage={canManage} save={save} cName={(id) => d.campaigns.find((x) => x.id === id)?.name ?? ""} /> : <Overview c={c} />}
      {sheet?.k === "person" && <PersonSheet t={sheet.t} save={save} onClose={() => open(null)} />}
      {sheet?.k === "book" && <BookSheet key={`${sheet.who}${sheet.shoot}`} who={sheet.who} day={sheet.day} shoot={sheet.shoot} canPlan={canEditContent} {...d} today={today} save={save} onClose={() => { open(null); if (wanted) go(-1); }} />}
      {sheet?.k === "change" && <ChangeBooking b={sheet.b} name={c.name(sheet.b.talent_id)} {...d} today={today} save={save} onClose={() => open(null)} />}
      {sheet?.k === "agree" && <AgreementSheet who={sheet.who} talent={d.talent} save={save} onClose={() => open(null)} />}
      {sheet?.k === "login" && <LoginSheet t={sheet.t} login={sheet.l} onDone={() => void load()} onClose={() => open(null)} />}
      {sheet?.k === "confirm" && <ConfirmSheet b={sheet.b} name={c.name(sheet.b.talent_id)} today={today} save={save} onClose={() => open(null)} />}
    </AppShell>
  );
}

function BookingRow({ c, b, solo }: { c: Ctx; b: Booking; solo?: boolean }) {
  const t = bookingTag(b, c.today), [sure, setSure] = useState(false), place = c.place(b), job = jobOf(b), sd = c.shoots.find((s) => s.id === b.shoot_day_id), moved = isOn(b) && sd?.shoot_date && sd.shoot_date !== b.booked_on ? sd.shoot_date : null, on = c.canManage && isOn(b);
  const set = (x: object, ok: string) => c.save(db.from("talent_bookings").update(x).eq("id", b.id), ok);
  const cancel = async () => {
    if (!sure) return setSure(true);
    if (!(await set({ status: "cancelled" }, "Cancelled.")) || b.status !== "confirmed" || !b.fee_ugx) return;
    /* Confirming sent finance a bill, so it has to go too. */
    const { data } = await db.from("invoices").update({ status: "void" }).eq("talent_booking_id", b.id).eq("status", "approved").select("id");
    if (data?.length) toast.success("Finance's bill is cancelled too."); else toast.warning("Finance may still have the bill. Tell them it is cancelled.");
  };
  return <li className="py-3"><div className="flex items-center gap-3.5"><DateTile date={b.booked_on} /><span className="min-w-0 flex-1">{solo ? <span className="line-clamp-1 text-base font-bold">{place || "Only a date"}</span> : <Link to={page(b.talent_id)} className="focus-ring line-clamp-1 rounded text-base font-bold hover:text-signal">{c.name(b.talent_id)}</Link>}<span className="mt-0.5 line-clamp-2 text-sm text-ink-soft">{[!solo && place, job].filter(Boolean).join(", ") || niceDay(b.booked_on, c.today)}</span></span><span className="flex shrink-0 flex-col items-end gap-1.5"><span className="num text-[15px] font-bold">{b.fee_ugx ? ugx(b.fee_ugx) : "No fee"}</span><StatusChip value={t.text} tone={t.tone} /></span></div>
    {moved && c.canManage && <p className="mt-2 flex flex-wrap items-center gap-x-3 text-[15px] font-semibold text-signal md:pl-[66px]">The shoot moved to {niceDay(moved, c.today)}.<button type="button" onClick={() => void set({ booked_on: moved }, "Moved with the shoot.")} className="focus-ring min-h-11 rounded-md underline underline-offset-4">Move them too</button></p>}
    {(b.shoot_day_id || on) && <div className="mt-2.5 flex flex-wrap gap-2 md:pl-[66px]">{c.canManage && b.status === "requested" && <button type="button" onClick={() => c.open({ k: "confirm", b })} className="btn-red focus-ring min-h-11 rounded-lg bg-signal px-4 text-[15px] font-bold !text-white">Confirm</button>}{c.canManage && b.status === "confirmed" && b.booked_on <= c.today && <button type="button" onClick={() => void set({ status: "done" }, "Marked done.")} className="hero-ink focus-ring min-h-11 rounded-lg px-4 text-[15px] font-bold">It happened</button>}{on && <button type="button" onClick={() => c.open({ k: "change", b })} className="tab-btn focus-ring">Change</button>}{b.shoot_day_id && <Link to={`/app/shoots/${b.shoot_day_id}`} className="tab-btn focus-ring">Shoot day</Link>}{on && <button type="button" onClick={() => void cancel()} onBlur={() => setSure(false)} className="focus-ring min-h-11 rounded-lg px-3 text-[15px] font-bold text-signal">{sure ? "Press again to cancel it" : "Cancel"}</button>}</div>}</li>;
}

function Overview({ c }: { c: Ctx }) {
  const ask = c.bookings.filter((b) => b.status === "requested" || (b.status === "confirmed" && b.booked_on < c.today)).sort((a, b) => a.booked_on.localeCompare(b.booked_on)), next = c.bookings.filter((b) => b.status === "confirmed" && b.booked_on >= c.today).sort((a, b) => a.booked_on.localeCompare(b.booked_on)).slice(0, 6);
  const ending = c.contracts.filter((a) => a.status === "draft" || (a.status === "signed" && a.ends_on && daysLeft(a.ends_on, c.today) <= 45)), live = c.campaigns.filter((x) => x.status === "live"), active = c.talent.filter((t) => t.active);
  const list = [...active].sort((a, b) => b.followers_total - a.followers_total).slice(0, 6);
  return <div className="grid gap-4">
    <section aria-label="Talent now" className="hero-ink p-5"><dl className="grid grid-cols-2 gap-x-4 gap-y-5 md:flex md:gap-14">{([["On file", String(active.length), "roster"], ["Need an answer", String(ask.length), "bookings"], ["Coming up", String(next.length), "bookings"], ["Owed, UGX", owedTo(c.bookings).toLocaleString("en-GB"), "bookings"]]).map(([k, v, to]) => <Link key={k} to={`/app/talent/${to}`} className="focus-ring min-w-0 rounded-md"><dd className="num text-[32px] font-extrabold leading-none tracking-tight">{v}</dd><dt className="mt-1.5 text-sm">{k}</dt></Link>)}</dl></section>
    <section><div className="mb-2 mt-2 flex items-baseline justify-between"><h2 className="text-lg font-extrabold tracking-tight">Our talent</h2><Link to="/app/talent/roster" className="focus-ring rounded text-[15px] font-bold text-signal">See everyone</Link></div>{list.length ? <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-6 md:px-0">{list.map((t) => <li key={t.id} className="w-[128px] shrink-0 md:w-auto"><Link to={page(t.id)} className="focus-ring block rounded-lg"><Portrait t={t} src={c.photos[t.photo_path ?? ""]} className={cn("w-full !rounded-lg [container-type:inline-size]", list.some((x) => x.photo_path) ? "aspect-[4/5]" : "aspect-[5/4]")} /><span className="mt-2 block truncate text-[15px] font-bold">{t.name}</span><span className="block truncate text-sm text-ink-soft">{t.category ?? "Talent"}</span></Link></li>)}</ul> : <div className="surface p-6"><None>Nobody is on file yet.</None></div>}</section>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Box title="Needs an answer">{ask.length ? <ul className="divide-y divide-rule">{ask.map((b) => <BookingRow key={b.id} c={c} b={b} />)}</ul> : <None>Nothing is waiting on you.</None>}</Box>
      <Box title="Coming up">{next.length ? <ul className="divide-y divide-rule">{next.map((b) => <BookingRow key={b.id} c={c} b={b} />)}</ul> : <None>Nobody is booked.</None>}</Box>
      <Box title="Agreements to look at">{ending.length ? <ul className="divide-y divide-rule">{ending.map((a) => { const t = agreementTag(a, c.today); return <Row key={a.id} to={page(a.talent_id)}><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{c.name(a.talent_id)}</span><span className="block truncate text-sm text-ink-soft">{a.title}</span></span><StatusChip value={t.text} tone={t.tone} /></Row>; })}</ul> : <None>None are ending soon.</None>}</Box>
      <Box title="Live campaigns">{live.length ? <ul className="divide-y divide-rule">{live.map((x) => { const reach = c.results.filter((r) => r.campaign_id === x.id).reduce((a, r) => a + r.reach, 0); return <Row key={x.id} to="/app/talent/campaigns"><span className="min-w-0 flex-1"><span className="block truncate text-base font-bold">{x.name}</span><span className="block text-sm text-ink-soft">{[c.client(x.resident_id), `${reach.toLocaleString("en-GB")} reached`].filter(Boolean).join(", ")}</span></span><ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></Row>; })}</ul> : <None>None are running.</None>}</Box>
    </div>
  </div>;
}

function Roster({ c }: { c: Ctx }) {
  const [q, setQ] = useState(""), [kind, setKind] = useState("all"), [free, setFree] = useState(""), [sort, setSort] = useState("name");
  const jobs = [...new Set(c.talent.filter((t) => t.active && t.category).map((t) => t.category as string))].sort(), gone = c.talent.filter((t) => !t.active).length;
  const list = c.talent.filter((t) => (kind === "gone" ? !t.active : t.active && (kind === "all" || t.kind === kind || t.category === kind)) && (!free || !c.bookings.some((b) => b.talent_id === t.id && isOn(b) && b.booked_on === free)) && [t.name, t.category, t.notes, ...t.handles.map((h) => h.handle)].join(" ").toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === "reach" ? b.followers_total - a.followers_total : sort === "rate" ? a.day_rate_ugx - b.day_rate_ugx : a.name.localeCompare(b.name)));
  const chips = [["all", "Everyone"], ["roster", "Signed to us"], ["freelance", "Freelance"], ...jobs.map((j) => [j, j]), ...(gone ? [["gone", `Not active ${gone}`]] : [])];
  return <>
    <div className="grid gap-2 md:flex md:items-end"><label className="relative block md:w-72"><span className="sr-only">Find talent</span><Search className="absolute left-3.5 top-3.5 h-5 w-5 text-ink-faint" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find talent" className="field min-h-12 w-full !pl-11 text-base" /></label>
      <div className="grid grid-cols-2 gap-2 md:ml-auto md:flex"><label className="block text-sm font-semibold text-ink-soft">Free on<input type="date" min={c.today} value={free} onChange={(e) => setFree(e.target.value)} className="field mt-1 min-h-12 w-full text-base font-normal text-ink" /></label><label className="block text-sm font-semibold text-ink-soft">Order<select value={sort} onChange={(e) => setSort(e.target.value)} className="field mt-1 min-h-12 w-full text-base font-normal text-ink"><option value="name">Name</option><option value="reach">Most followers</option><option value="rate">Lowest rate</option></select></label></div></div>
    <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto p-0.5">{chips.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("tab-btn focus-ring shrink-0", kind === k && "hero-ink")}>{l}</button>)}</div>
    {list.length ? <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">{list.map((t) => { const n = nextOf(c.bookings, t.id, c.today); return <li key={t.id} className="surface flex min-w-0 flex-col overflow-hidden !p-0"><Link to={page(t.id)} className="focus-ring group block flex-1"><span className="relative block"><Portrait t={t} src={c.photos[t.photo_path ?? ""]} className={cn("w-full !rounded-none [container-type:inline-size]", list.some((x) => x.photo_path) ? "aspect-[4/5]" : "aspect-[5/4] md:aspect-[5/3]")} /><span className="absolute left-2 top-2"><StatusChip value={n?.booked_on === c.today ? "Booked today" : t.kind === "roster" ? "Signed" : "Freelance"} tone={n?.booked_on === c.today ? "amber" : t.kind === "roster" ? "teal" : "neutral"} /></span></span>
      <span className="block p-3 md:p-4"><span className="line-clamp-2 text-base font-extrabold leading-snug md:text-lg">{t.name}</span><span className="block truncate text-sm text-ink-soft">{t.category ?? "Talent"}</span><span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">{t.followers_total > 0 && <span className="num font-bold">{short(t.followers_total)} followers</span>}<span className="num text-ink-soft">{t.day_rate_ugx ? `${ugx(t.day_rate_ugx)} a day` : "No rate yet"}</span></span>{n && n.booked_on !== c.today && <span className="mt-1.5 block text-sm font-semibold">Booked {niceDay(n.booked_on, c.today)}{c.place(n) ? `, ${c.place(n)}` : ""}</span>}</span></Link>{c.canManage && t.active && <div className="px-3 pb-3 md:px-4 md:pb-4"><button type="button" aria-label={`Book ${t.name}`} onClick={() => c.open({ k: "book", who: t.id, day: free || undefined })} className={cn(soft, "w-full")}><CalendarPlus className="h-5 w-5" aria-hidden />Book</button></div>}</li>; })}</ul>
      : <p className="surface mt-4 p-6 text-base text-ink-soft">{c.talent.length ? (free ? "Nobody here is free that day." : "Nobody matches that.") : "Nobody is on file yet. Add the first person."}</p>}
  </>;
}

function Profile({ c, t }: { c: Ctx; t: Talent }) {
  const mine = c.bookings.filter((b) => b.talent_id === t.id), up = mine.filter(isOn).sort((a, b) => a.booked_on.localeCompare(b.booked_on)), past = mine.filter((b) => !isOn(b)), deals = c.contracts.filter((a) => a.talent_id === t.id), logins = c.logins.filter((l) => l.talent_id === t.id), src = c.photos[t.photo_path ?? ""], wa = waNumber(t.phone);
  const reach = c.results.filter((r) => r.talent_id === t.id).reduce((a, r) => a + r.reach, 0), act = "focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white/15 px-4 text-base font-bold";
  const [all, setAll] = useState(false);
  return <>
    <ShellName name={t.name} />
    <Link to="/app/talent/roster" className="focus-ring mb-2 inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-semibold text-ink-soft"><ArrowLeft className="h-4 w-4" aria-hidden />Roster</Link>
    <section aria-label={t.name} className="hero-ink overflow-hidden !p-0 md:grid md:grid-cols-[280px_1fr]">
      <span className="relative block"><Portrait t={t} src={src} className={cn("w-full !rounded-none [container-type:inline-size]", src ? "aspect-[5/4]" : "aspect-[3/2]", "md:h-full md:min-h-[330px] md:!aspect-auto")} />{c.canManage && "photo_path" in t && <span className="absolute bottom-3 left-3"><PhotoPick folder="talent" id={t.id} has={!!src} onDone={async (p) => { await c.save(db.from("talent").update({ photo_path: p }).eq("id", t.id), "Photo saved."); }} className="bg-white text-[#17171b]" /></span>}</span>
      <div className="p-5 md:p-7"><div className="flex flex-wrap gap-2"><StatusChip value={t.kind === "roster" ? "Signed to us" : "Freelance"} tone={t.kind === "roster" ? "teal" : "blue"} />{!t.active && <StatusChip value="Not active" tone="stop" />}</div>
        <h1 className="mt-2 break-words text-[34px] font-extrabold leading-[1.05] tracking-tight md:text-[44px]">{t.name}</h1><p className="mt-1 text-lg">{t.category ?? "Talent"}</p>
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">{[["Day rate", t.day_rate_ugx ? ugx(t.day_rate_ugx) : "Not set"], ["Followers", t.followers_total ? short(t.followers_total) : "None added"], ["Jobs done", String(mine.filter((b) => ["done", "paid"].includes(b.status)).length)], ["We owe", ugx(owedTo(c.bookings, t.id))], ...(reach ? [["Reached for us", short(reach)]] : [])].map(([k, v]) => <div key={k}><dt className="text-sm opacity-80">{k}</dt><dd className="num text-xl font-extrabold">{v}</dd></div>)}</dl>
        <div className="mt-6 flex flex-wrap gap-2">{c.canManage && t.active && <button type="button" onClick={() => c.open({ k: "book", who: t.id })} className="hero-btn focus-ring inline-flex min-h-12 items-center justify-center gap-2 px-6 text-base font-bold max-md:w-full"><CalendarPlus className="h-5 w-5" aria-hidden />Book {t.name.split(" ")[0]}</button>}{c.canManage && <>{wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={act}><MessageCircle className="h-5 w-5" aria-hidden />WhatsApp</a>}{t.phone && <a href={`tel:${t.phone.replace(/[^\d+]/g, "")}`} className={act}><Phone className="h-5 w-5" aria-hidden />Call</a>}{t.email && <a href={`mailto:${t.email}`} className={act}><Mail className="h-5 w-5" aria-hidden />Email</a>}<button type="button" onClick={() => c.open({ k: "person", t })} className={act}><Pencil className="h-4 w-4" aria-hidden />Change</button></>}</div>
      </div>
    </section>
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(310px,1fr)]">
      <div className="grid gap-4"><Box title="Bookings">{mine.length ? <ul className="divide-y divide-rule">{[...up, ...past.slice(0, all ? undefined : 5)].map((b) => <BookingRow key={b.id} c={c} b={b} solo />)}</ul> : <None>Not booked yet.</None>}{past.length > 5 && !all && <button type="button" onClick={() => setAll(true)} className={cn(soft, "mt-2 w-full")}>Show older ones</button>}</Box></div>
      <div className="grid gap-4">
        <Box title="Social pages">{t.handles.length ? <ul className="divide-y divide-rule">{t.handles.map((h) => <li key={h.platform + h.handle}><a href={handleLink(h)} target="_blank" rel="noopener noreferrer" className="focus-ring flex min-h-[56px] items-center gap-3 rounded-md"><PlatformBadge name={placeName(h.platform)} /><span className="min-w-0 flex-1 truncate text-base font-bold">@{h.handle.replace(/^@/, "")}</span><span className="num text-[15px] text-ink-soft">{h.followers ? short(h.followers) : ""}</span></a></li>)}</ul> : <None>None added yet.</None>}</Box>
        <Box title="Agreements" hint={c.canSign && <button type="button" onClick={() => c.open({ k: "agree", who: t.id })} className="focus-ring min-h-9 rounded-md font-bold text-signal">Add</button>}>{deals.length ? <ul className="divide-y divide-rule">{deals.map((a) => <DealRow key={a.id} c={c} a={a} solo />)}</ul> : <None>None yet, so check before you use their face in an ad.</None>}</Box>
        {t.notes && <Box title="Notes"><p className="whitespace-pre-wrap break-words text-base">{t.notes}</p></Box>}
        {c.canManage && <Box title="Their login">{logins.length ? <ul className="divide-y divide-rule">{logins.map((l) => <li key={l.id} className="flex min-h-[52px] items-center gap-3"><span className="min-w-0 flex-1 truncate text-[15px]">{l.email}</span><button type="button" onClick={() => c.open({ k: "login", t, l })} className="tab-btn focus-ring shrink-0">New password</button></li>)}</ul> : <><None>They cannot see their bookings and pay until they have one.</None><button type="button" onClick={() => c.open({ k: "login", t, l: null })} className={cn(soft, "mt-2 w-full")}>Give them a login</button></>}</Box>}
        {c.canManage && <button type="button" onClick={() => void c.save(db.from("talent").update({ active: !t.active }).eq("id", t.id), t.active ? `${t.name} is off the roster. Their history stays.` : `${t.name} is back.`)} className="focus-ring min-h-11 justify-self-start rounded-md text-[15px] font-bold text-signal">{t.active ? "Take off the roster" : "Bring back to the roster"}</button>}
      </div>
    </div>
  </>;
}

function Bookings({ c }: { c: Ctx }) {
  const [who, setWho] = useState(""), [tab, setTab] = useState("open"), l = c.bookings.filter((b) => !who || b.talent_id === who), up = (a: Booking, b: Booking) => a.booked_on.localeCompare(b.booked_on);
  const groups: [string, string, Booking[]][] = tab === "open" ? [["ask", "Needs an answer", l.filter((b) => b.status === "requested" || (b.status === "confirmed" && b.booked_on < c.today)).sort(up)], ["next", "Coming up", l.filter((b) => b.status === "confirmed" && b.booked_on >= c.today).sort(up)], ["pay", "Waiting for pay", l.filter((b) => b.status === "done")]] : [["paid", "Paid", l.filter((b) => b.status === "paid")], ["off", "Cancelled", l.filter((b) => b.status === "cancelled")]];
  const any = groups.some((g) => g[2].length);
  return <><div className="flex flex-wrap items-center gap-2"><div role="group" aria-label="Which bookings" className="flex gap-2">{[["open", "Open"], ["past", "Finished"]].map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("tab-btn focus-ring !min-h-12", tab === k && "hero-ink")}>{n}</button>)}</div><label className="max-md:flex-1 md:ml-auto"><span className="sr-only">Talent</span><select value={who} onChange={(e) => setWho(e.target.value)} className="field min-h-12 w-full text-base"><option value="">Everyone</option>{c.talent.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label></div>
    {groups.map(([k, n, g]) => g.length > 0 && <section key={k}><div className="mb-2 mt-6 flex items-baseline justify-between"><h2 className="text-lg font-extrabold tracking-tight">{n}</h2><span className="num text-sm text-ink-soft">{ugx(g.reduce((a, b) => a + b.fee_ugx, 0))}</span></div><ul className="surface divide-y divide-rule !px-4 !py-1">{g.map((b) => <BookingRow key={b.id} c={c} b={b} />)}</ul></section>)}
    {!any && <p className="surface mt-4 p-6 text-base text-ink-soft">{tab === "open" ? "No open bookings. Press Book talent to make one." : "Nothing finished yet."}</p>}</>;
}

function DealRow({ c, a, solo }: { c: Ctx; a: Agreement; solo?: boolean }) {
  const t = agreementTag(a, c.today);
  return <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"><span className="min-w-0 flex-1 basis-52">{solo ? <span className="block text-base font-bold">{a.title}</span> : <Link to={page(a.talent_id)} className="focus-ring block rounded text-base font-bold hover:text-signal">{c.name(a.talent_id)}</Link>}<span className="block text-sm text-ink-soft">{[!solo && a.title, a.usage_terms, a.territory, a.ends_on ? `until ${fullDay(a.ends_on)}` : "no end date"].filter(Boolean).join(", ")}</span></span><StatusChip value={t.text} tone={t.tone} />{c.canSign && a.status === "draft" && <button type="button" onClick={() => void c.save(db.from("talent_contracts").update({ status: "signed" }).eq("id", a.id), "Marked signed.")} className="tab-btn focus-ring">Mark signed</button>}</li>;
}
function Agreements({ c }: { c: Ctx }) {
  const rank = (a: Agreement) => (a.status === "draft" ? 0 : a.status === "signed" ? 1 : 2), list = [...c.contracts].sort((a, b) => rank(a) - rank(b) || (a.ends_on ?? "9999").localeCompare(b.ends_on ?? "9999")), bare = c.talent.filter((t) => t.active && !c.contracts.some((a) => a.talent_id === t.id && a.status === "signed"));
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]"><Box title="All agreements">{list.length ? <ul className="divide-y divide-rule">{list.map((a) => <DealRow key={a.id} c={c} a={a} />)}</ul> : <None>None yet.</None>}</Box>
    <Box title="No signed agreement" hint={bare.length ? String(bare.length) : undefined}>{bare.length ? <ul className="divide-y divide-rule">{bare.map((t) => <li key={t.id} className="flex min-h-[56px] items-center gap-3"><Link to={page(t.id)} className="focus-ring min-w-0 flex-1 truncate rounded text-base font-bold hover:text-signal">{t.name}</Link>{c.canSign && <button type="button" onClick={() => c.open({ k: "agree", who: t.id })} className="tab-btn focus-ring shrink-0">Add one</button>}</li>)}</ul> : <None>Everyone active has one.</None>}</Box></div>;
}
