import { useState } from "react";
import { Copy, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Label, red, soft } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { PASSWORD_HINT, suggestPassword } from "@/lib/password";
import { bookingRows, clashes, jobOf, num, openShoots, projectOf, withProject, PLACES, placeName, type Agreement, type Booking, type Campaign, type Project, type Res, type Save, type Shoot, type TLogin, type Talent } from "@/lib/talent";
import { niceDay } from "@/lib/studio";
import { cn } from "@/lib/utils";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = supabase as any;
const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", area = "field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]";
const amount = (t: string) => (num(t) ? num(t).toLocaleString("en-GB") : "");
export const JOBS = ["Model", "Host", "Creator", "Actor", "Musician", "Dancer", "Voice"];

export function PersonSheet({ t, save, onClose }: { t: Talent | null; save: Save; onClose: () => void }) {
  const [v, setV] = useState({ name: t?.name ?? "", kind: t?.kind ?? "roster", category: t?.category ?? "", rate: String(t?.day_rate_ugx || ""), phone: t?.phone ?? "", email: t?.email ?? "", notes: t?.notes ?? "" });
  const [hs, setHs] = useState((t?.handles?.length ? t.handles : [{ platform: "instagram", handle: "", followers: 0 }]).map((h) => ({ platform: h.platform, handle: h.handle, followers: String(h.followers || "") }))), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!v.name.trim()) return void toast.error("Type their name.");
    const handles = hs.filter((h) => h.handle.trim()).map((h) => ({ platform: h.platform, handle: h.handle.trim().replace(/^@/, ""), followers: num(h.followers) }));
    const x = { name: v.name.trim(), kind: v.kind, category: v.category.trim() || null, day_rate_ugx: num(v.rate), phone: v.phone.trim() || null, email: v.email.trim() || null, notes: v.notes.trim() || null, handles, followers_total: handles.reduce((a, h) => a + h.followers, 0) };
    setBusy(true); const ok = await save(t ? db.from("talent").update(x).eq("id", t.id) : db.from("talent").insert(x), t ? "Saved." : `${x.name} is on file.`); setBusy(false); if (ok) onClose();
  };
  return <Panel title={t ? "Change their details" : "Add talent"} sub={t?.name} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    <Label text="Name"><input autoFocus={!t} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={f} /></Label>
    <div role="group" aria-label="Type" className="grid grid-cols-2 gap-2">{([["roster", "Signed to us"], ["freelance", "Freelance"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => setV({ ...v, kind: k })} className={cn("tab-btn focus-ring !min-h-12 justify-center", v.kind === k && "hero-ink")}>{l}</button>)}</div>
    <div className="grid grid-cols-2 gap-3"><Label text="What they do"><input list="talent-jobs" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} className={f} /><datalist id="talent-jobs">{JOBS.map((j) => <option key={j} value={j} />)}</datalist></Label><Label text="Day rate, UGX"><input inputMode="numeric" value={amount(v.rate)} onChange={(e) => setV({ ...v, rate: e.target.value })} className={f} /></Label></div>
    <fieldset className="grid gap-2"><legend className="mb-1.5 text-sm font-semibold text-ink-soft">Social pages and followers</legend>{hs.map((h, i) => { const set = (x: object) => setHs((l) => l.map((y, n) => (n === i ? { ...y, ...x } : y))); return <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg bg-paper-sunken p-2"><div className="grid gap-2"><div className="grid grid-cols-2 gap-2"><select aria-label="App" value={h.platform} onChange={(e) => set({ platform: e.target.value })} className="field min-h-11 w-full text-base">{[...new Set([h.platform, ...PLACES])].map((p) => <option key={p} value={p}>{placeName(p)}</option>)}</select><input aria-label="Followers" placeholder="Followers" inputMode="numeric" value={amount(h.followers)} onChange={(e) => set({ followers: e.target.value })} className="field min-h-11 w-full text-base" /></div><input aria-label="Name on the app" placeholder="@name" value={h.handle} onChange={(e) => set({ handle: e.target.value })} className="field min-h-11 w-full text-base" /></div><button type="button" aria-label="Remove this page" onClick={() => setHs((l) => l.filter((_, n) => n !== i))} className="focus-ring grid h-11 w-9 place-items-center rounded-lg text-ink-soft"><X className="h-5 w-5" aria-hidden /></button></div>; })}
      <button type="button" onClick={() => setHs((l) => [...l, { platform: PLACES.find((p) => !l.some((h) => h.platform === p)) ?? "instagram", handle: "", followers: "" }])} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-md text-[15px] font-bold text-signal"><Plus className="h-5 w-5" aria-hidden />Add a page</button></fieldset>
    <div className="grid grid-cols-2 gap-3"><Label text="Phone"><input type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} className={f} /></Label><Label text="Email"><input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} className={f} /></Label></div>
    <Label text="Notes"><textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Sizes, languages, what they will not do" className={area} /></Label>
    <button type="submit" disabled={busy} className={red}>{t ? "Save" : "Add them"}</button>
  </form></Panel>;
}

type Lists = { talent: Talent[]; bookings: Booking[]; residents: Res[]; projects: Project[]; shoots: Shoot[]; campaigns: Campaign[] };
/** Books one or more people onto a shoot day, or into a project or campaign for the days it needs. */
export function BookSheet({ who, day, shoot, canPlan, talent, bookings, residents, projects, shoots, campaigns, today, save, onClose }: Lists & { who?: string; day?: string; shoot?: string; canPlan: boolean; today: string; save: Save; onClose: () => void }) {
  const active = talent.filter((t) => t.active), person = (id: string) => ({ id, fee: String(active.find((t) => t.id === id)?.day_rate_ugx || "") }), open = openShoots(shoots, today), preset = open.find((s) => s.id === shoot);
  const [into, setInto] = useState<"shoot" | "project">(shoot || open.length || !projects.length ? "shoot" : "project"), [people, setPeople] = useState(who ? [person(who)] : []);
  const [v, setV] = useState({ shoot: preset?.id ?? "", owner: "", work: "", campaign: "", job: "" }), [days, setDays] = useState<string[]>([preset?.shoot_date ?? day ?? ""]), [busy, setBusy] = useState(false);
  const owner = (s: { resident_id: string | null; project_id: string | null }) => residents.find((r) => r.id === s.resident_id)?.name ?? projects.find((p) => p.id === s.project_id)?.title ?? "No client";
  const making = into === "shoot" && v.shoot === "new", at = into === "shoot" ? open.find((s) => s.id === v.shoot) : undefined, fixed = at?.shoot_date ?? null, dates = (fixed ? [fixed] : into === "shoot" ? days.slice(0, 1) : days).filter(Boolean), live = campaigns.filter((c) => ["planning", "live"].includes(c.status));
  const camp = v.work.startsWith("c:") ? campaigns.find((c) => c.id === v.work.slice(2)) : undefined, title = v.work.startsWith("p:") ? projects.find((p) => p.id === v.work.slice(2))?.title ?? null : null, rest = active.filter((t) => !people.some((p) => p.id === t.id)), total = people.reduce((a, p) => a + num(p.fee), 0) * new Set(dates).size;
  const already = (id: string) => (at ? bookings.some((b) => b.talent_id === id && b.shoot_day_id === at.id && b.status !== "cancelled") : false);
  const warn = people.flatMap((p) => { const n = active.find((t) => t.id === p.id)?.name ?? "They"; if (already(p.id)) return [`${n} is on this shoot day already.`]; return [...new Set(dates)].flatMap((d) => clashes(bookings, p.id, d).slice(0, 1).map(() => `${n} has another booking ${niceDay(d, today).replace(/^(Today|Tomorrow)/, (x) => x.toLowerCase())}.`)); });
  const go = async () => {
    if (!people.length) return void toast.error("Choose who to book.");
    if (into === "shoot" && !v.shoot) return void toast.error("Choose the shoot day.");
    if (making && !v.owner) return void toast.error("Choose who the shoot is for.");
    if (into === "project" && !v.work) return void toast.error("Choose the project.");
    if (!dates.length) return void toast.error("Choose the date.");
    if (people.every((p) => already(p.id))) return void toast.error("They are on this shoot day already.");
    setBusy(true); let made: string | null = null;
    try {
      const [k, id] = [v.owner.slice(0, 1), v.owner.slice(2)];
      if (making) { const x = await db.from("shoot_days").insert({ [k === "r" ? "resident_id" : "project_id"]: id, shoot_date: dates[0] }).select("id").single(); if (x.error) throw new Error(x.error.message); made = x.data.id as string; }
      const rows = bookingRows({ people: people.filter((p) => !already(p.id)).map((p) => ({ id: p.id, fee: num(p.fee) })), days: dates, resident: making ? (k === "r" ? id : null) : at?.resident_id ?? camp?.resident_id ?? null, shoot: made ?? at?.id ?? null, campaign: camp?.id ?? (into === "shoot" ? v.campaign || null : null), project: title, job: v.job });
      const ok = await save(db.from("talent_bookings").insert(rows), rows.length === 1 ? "Booked. Confirm it when they say yes." : `${rows.length} bookings made. Confirm each one when they say yes.`);
      if (!ok) { if (made) await db.from("shoot_days").delete().eq("id", made); return; }
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return <Panel title="Book talent" sub={people.length === 1 ? active.find((t) => t.id === people[0].id)?.name : undefined} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    <div role="group" aria-label="Book them into" className="grid grid-cols-2 gap-2">{([["shoot", "A shoot day"], ["project", "A project"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={into === k} onClick={() => setInto(k)} className={cn("tab-btn focus-ring !min-h-12 justify-center", into === k && "hero-ink")}>{l}</button>)}</div>
    {into === "shoot" ? <>
      <Label text="Which shoot day?" hint={v.shoot && !making ? "They show on its call sheet." : undefined}><select value={v.shoot} onChange={(e) => setV({ ...v, shoot: e.target.value })} className={f}><option value="">Choose</option>{open.map((s) => <option key={s.id} value={s.id}>{owner(s)}, {s.shoot_date ? niceDay(s.shoot_date, today) : "no date yet"}</option>)}{canPlan && <option value="new">Plan a new shoot day</option>}</select></Label>
      {!open.length && !making && <p className="-mt-2 text-sm text-ink-soft">{canPlan ? "No shoot days are coming up. Plan a new one here." : "No shoot days are coming up. Ask the content team to plan one, or book a project."}</p>}
      {making && <Label text="Who is the shoot for?"><select value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })} className={f}><option value="">Choose</option><optgroup label="Clients">{residents.map((r) => <option key={r.id} value={`r:${r.id}`}>{r.name}</option>)}</optgroup><optgroup label="Projects">{projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.title}</option>)}</optgroup></select></Label>}
      {(making || (at && !fixed)) && <Label text={making ? "Date" : "Date to hold for them"}><input type="date" min={today} value={days[0]} onChange={(e) => setDays([e.target.value])} className={f} /></Label>}
    </> : <>
      <Label text="Which project?"><select value={v.work} onChange={(e) => setV({ ...v, work: e.target.value })} className={f}><option value="">Choose</option><optgroup label="Projects">{projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.title}</option>)}</optgroup>{live.length > 0 && <optgroup label="Campaigns">{live.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}</optgroup>}</select></Label>
      <fieldset className="grid gap-2"><legend className="text-sm font-semibold text-ink-soft">Days we need them</legend>{days.map((d, i) => <span key={i} className="flex gap-2"><input type="date" aria-label={`Day ${i + 1}`} min={today} value={d} onChange={(e) => setDays((l) => l.map((x, n) => (n === i ? e.target.value : x)))} className="field min-h-12 min-w-0 flex-1 text-base" />{days.length > 1 && <button type="button" aria-label={`Remove day ${i + 1}`} onClick={() => setDays((l) => l.filter((_, n) => n !== i))} className="focus-ring grid h-12 w-10 place-items-center rounded-lg text-ink-soft"><X className="h-5 w-5" aria-hidden /></button>}</span>)}<button type="button" onClick={() => setDays((l) => [...l, l[l.length - 1] ? new Date(Date.parse(l[l.length - 1]) + 864e5).toISOString().slice(0, 10) : ""])} className="focus-ring inline-flex min-h-11 items-center gap-2 justify-self-start rounded-md text-[15px] font-bold text-signal"><Plus className="h-5 w-5" aria-hidden />Add a day</button></fieldset>
    </>}
    <fieldset className="grid gap-2"><legend className="mb-1.5 text-sm font-semibold text-ink-soft">Who, and their fee for a day</legend>
      {people.map((p) => <div key={p.id} className="flex items-center gap-2 rounded-lg bg-paper-sunken p-2 pl-3"><b className="min-w-0 flex-1 truncate text-[15px]">{active.find((t) => t.id === p.id)?.name}</b><input inputMode="numeric" aria-label={`Fee for ${active.find((t) => t.id === p.id)?.name}, UGX`} placeholder="Fee, UGX" value={amount(p.fee)} onChange={(e) => setPeople((l) => l.map((x) => (x.id === p.id ? { ...x, fee: e.target.value } : x)))} className="field num min-h-11 !w-32 text-right text-base" /><button type="button" aria-label={`Take off ${active.find((t) => t.id === p.id)?.name}`} onClick={() => setPeople((l) => l.filter((x) => x.id !== p.id))} className="focus-ring grid h-11 w-9 place-items-center rounded-lg text-ink-soft"><X className="h-5 w-5" aria-hidden /></button></div>)}
      {rest.length > 0 && <select aria-label="Add a person" value="" onChange={(e) => e.target.value && setPeople((l) => [...l, person(e.target.value)])} className="field min-h-12 w-full text-base"><option value="">{people.length ? "Add someone else" : "Choose who"}</option>{rest.map((t) => <option key={t.id} value={t.id}>{t.name}{t.category ? `, ${t.category}` : ""}</option>)}</select>}</fieldset>
    {warn.length > 0 && <div role="alert" className="grid gap-1 rounded-lg bg-signal/10 p-3.5 text-[15px] font-semibold">{warn.map((w) => <p key={w}>{w}</p>)}</div>}
    <Label text="What they will do"><textarea rows={2} value={v.job} onChange={(e) => setV({ ...v, job: e.target.value })} className={area} /></Label>
    {into === "shoot" && live.length > 0 && <Label text="Part of a campaign?"><select value={v.campaign} onChange={(e) => setV({ ...v, campaign: e.target.value })} className={f}><option value="">No</option>{live.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Label>}
    <div className="flex items-center gap-3">{total > 0 && <span className="text-[15px]">Total <b className="num">UGX {total.toLocaleString("en-GB")}</b></span>}<button type="submit" disabled={busy} className={cn(red, "ml-auto")}>{busy ? "Booking" : people.length > 1 ? `Book ${people.length} people` : "Book them"}</button></div>
  </form></Panel>;
}

/** Changes a booking. Once finance has the bill, the fee stays as it is. */
export function ChangeBooking({ b, name, talent, bookings, residents, projects, shoots, campaigns, today, save, onClose }: Lists & { b: Booking; name: string; today: string; save: Save; onClose: () => void }) {
  const was = projectOf(b), [v, setV] = useState({ place: b.shoot_day_id ? `s:${b.shoot_day_id}` : was ? `p:${was}` : b.campaign_id ? `c:${b.campaign_id}` : "", day: b.booked_on, fee: String(b.fee_ugx || ""), job: jobOf(b) }), [busy, setBusy] = useState(false);
  const billed = b.status !== "requested", k = v.place.slice(0, 1), id = v.place.slice(2), at = k === "s" ? shoots.find((s) => s.id === id) : undefined, day = at?.shoot_date ?? v.day, list = openShoots(shoots, today), hit = clashes(bookings, b.talent_id, day, b.id), owner = (s: Shoot) => residents.find((r) => r.id === s.resident_id)?.name ?? projects.find((p) => p.id === s.project_id)?.title ?? "No client";
  const go = async () => {
    if (!day) return void toast.error("Choose the date."); setBusy(true);
    const camp = k === "c" ? campaigns.find((c) => c.id === id) : undefined, moved = v.place !== (b.shoot_day_id ? `s:${b.shoot_day_id}` : was ? `p:${was}` : b.campaign_id ? `c:${b.campaign_id}` : "");
    const ok = await save(db.from("talent_bookings").update({ booked_on: day, brief: withProject(k === "p" ? id : null, v.job), ...(billed ? {} : { fee_ugx: num(v.fee) }), ...(moved ? { shoot_day_id: at?.id ?? null, campaign_id: camp?.id ?? (k === "s" ? b.campaign_id : null), resident_id: at?.resident_id ?? camp?.resident_id ?? null } : {}) }).eq("id", b.id), "Saved."); setBusy(false); if (ok) onClose();
  };
  return <Panel title="Change the booking" sub={name || talent.find((t) => t.id === b.talent_id)?.name} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    <Label text="Booked into"><select value={v.place} onChange={(e) => setV({ ...v, place: e.target.value })} className={f}><option value="">Only a date</option><optgroup label="Shoot days">{[...list, ...(at && !list.includes(at) ? [at] : [])].map((s) => <option key={s.id} value={`s:${s.id}`}>{owner(s)}, {s.shoot_date ? niceDay(s.shoot_date, today) : "no date yet"}</option>)}</optgroup><optgroup label="Projects">{[...new Set([...projects.map((p) => p.title), ...(was ? [was] : [])])].map((t) => <option key={t} value={`p:${t}`}>{t}</option>)}</optgroup>{campaigns.length > 0 && <optgroup label="Campaigns">{campaigns.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name}</option>)}</optgroup>}</select></Label>
    <div className="grid grid-cols-2 gap-3"><Label text="Date"><input type="date" disabled={!!at?.shoot_date} value={day} onChange={(e) => setV({ ...v, day: e.target.value })} className={f} /></Label><Label text="Fee, UGX"><input inputMode="numeric" disabled={billed} value={amount(v.fee)} onChange={(e) => setV({ ...v, fee: e.target.value })} className={f} /></Label></div>
    {billed && <p className="-mt-2 text-sm text-ink-soft">Finance has the bill, so the fee cannot change here. Cancel and book again to change it.</p>}
    {hit.length > 0 && <p role="alert" className="rounded-lg bg-signal/10 p-3.5 text-[15px] font-semibold">They have another booking that day.</p>}
    <Label text="What they will do"><textarea rows={2} value={v.job} onChange={(e) => setV({ ...v, job: e.target.value })} className={area} /></Label>
    <button type="submit" disabled={busy} className={red}>Save</button>
  </form></Panel>;
}

export function AgreementSheet({ who, talent, save, onClose }: { who?: string; talent: Talent[]; save: Save; onClose: () => void }) {
  const [v, setV] = useState({ talent_id: who ?? "", title: "", usage_terms: "", territory: "Uganda", starts_on: "", ends_on: "" }), [busy, setBusy] = useState(false);
  const go = async () => { if (!v.talent_id || !v.title.trim()) return void toast.error(v.talent_id ? "Give it a name." : "Choose the talent."); setBusy(true); const ok = await save(db.from("talent_contracts").insert({ ...v, title: v.title.trim(), usage_terms: v.usage_terms.trim() || null, territory: v.territory.trim() || null, starts_on: v.starts_on || null, ends_on: v.ends_on || null }), "Added. Mark it signed when it is."); setBusy(false); if (ok) onClose(); };
  return <Panel title="New agreement" sub={talent.find((t) => t.id === who)?.name} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    {!who && <Label text="Talent"><select value={v.talent_id} onChange={(e) => setV({ ...v, talent_id: e.target.value })} className={f}><option value="">Choose</option>{talent.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Label>}
    <Label text="Name"><input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} placeholder="Image release" className={f} /></Label>
    <Label text="Where can we use the content?"><input value={v.usage_terms} onChange={(e) => setV({ ...v, usage_terms: e.target.value })} placeholder="Social media, billboards" className={f} /></Label>
    <Label text="In which countries?"><input value={v.territory} onChange={(e) => setV({ ...v, territory: e.target.value })} className={f} /></Label>
    <div className="grid grid-cols-2 gap-3"><Label text="Starts"><input type="date" value={v.starts_on} onChange={(e) => setV({ ...v, starts_on: e.target.value })} className={f} /></Label><Label text="Use ends"><input type="date" value={v.ends_on} onChange={(e) => setV({ ...v, ends_on: e.target.value })} className={f} /></Label></div>
    <button type="submit" disabled={busy} className={red}>Add it</button>
  </form></Panel>;
}

export function LoginSheet({ t, login, onDone, onClose }: { t: Talent; login: TLogin | null; onDone: () => void; onClose: () => void }) {
  const [email, setEmail] = useState(login?.email ?? t.email ?? ""), [pass, setPass] = useState(""), [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("admin-users", { body: login?.user_id ? { action: "talent_login_reset", talent_id: t.id, user_id: login.user_id, password: pass } : { action: "talent_login_create", talent_id: t.id, email: email.trim(), password: pass } });
    setBusy(false); const bad = (data as { error?: string } | null)?.error ?? error?.message; if (bad) return void toast.error(bad);
    toast.success(login?.user_id ? "New password set. Give it to them yourself." : `${t.name} can sign in now.`); onClose(); onDone();
  };
  return <Panel title={login ? "Set a new password" : "Give them a login"} sub={t.name} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    {!login && <Label text="Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={f} /></Label>}
    <Label text={login ? "New password" : "First password"} hint={PASSWORD_HINT}><input required autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} className={f} /></Label>
    <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setPass(suggestPassword())} className={soft}>Suggest one</button><button type="button" disabled={!pass} onClick={() => void navigator.clipboard.writeText(pass).then(() => toast.success("Copied."))} className={soft}><Copy className="h-4 w-4" aria-hidden />Copy</button></div>
    <button type="submit" disabled={busy || !pass} className={red}>{login ? "Set the password" : "Make the login"}</button>
  </form></Panel>;
}

/** Confirming costs money, so it says how much before it happens. */
export function ConfirmSheet({ b, name, today, save, onClose }: { b: Booking; name: string; today: string; save: Save; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [fee, setFee] = useState(String(b.fee_ugx || "")), n = num(fee);
  return <Panel title={`Confirm ${name}?`} sub={niceDay(b.booked_on, today).replace(/^./, (c) => c.toUpperCase())} open onClose={onClose}><form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const ok = await save(db.from("talent_bookings").update({ status: "confirmed", fee_ugx: n }).eq("id", b.id), n ? "Confirmed. The bill is with finance." : "Confirmed, with no fee."); setBusy(false); if (ok) onClose(); }}><Label text="Agreed fee, UGX"><input autoFocus={!b.fee_ugx} inputMode="numeric" value={amount(fee)} onChange={(e) => setFee(e.target.value)} className={f} /></Label><p className="text-base">{n ? "Finance gets an approved bill for this straight away." : "With no fee, finance gets no bill, so they are not paid for this."}</p><button type="submit" disabled={busy} className={red}>{n ? "Confirm and send the bill" : "Confirm with no fee"}</button></form></Panel>;
}
export type { Agreement };
