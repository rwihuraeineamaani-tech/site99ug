import { useState } from "react";
import { Copy, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Label, red, soft } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { PASSWORD_HINT, suggestPassword } from "@/lib/password";
import { clashes, num, PLACES, placeName, type Agreement, type Booking, type Campaign, type Res, type Save, type Shoot, type TLogin, type Talent } from "@/lib/talent";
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

export function BookSheet({ who, talent, bookings, residents, shoots, campaigns, today, save, onClose }: { who?: string; talent: Talent[]; bookings: Booking[]; residents: Res[]; shoots: Shoot[]; campaigns: Campaign[]; today: string; save: Save; onClose: () => void }) {
  const first = talent.find((t) => t.id === who);
  const [v, setV] = useState({ talent: who ?? "", day: today, fee: String(first?.day_rate_ugx || ""), client: "", shoot: "", campaign: "", brief: "" }), [busy, setBusy] = useState(false);
  const hit = v.talent ? clashes(bookings, v.talent, v.day) : [], days = shoots.filter((s) => s.shoot_date && s.shoot_date >= today && (!v.client || s.resident_id === v.client)), name = (id: string | null) => residents.find((r) => r.id === id)?.name ?? "Project";
  const go = async () => { if (!v.talent) return void toast.error("Choose who to book."); setBusy(true); const ok = await save(db.from("talent_bookings").insert({ talent_id: v.talent, resident_id: v.client || null, campaign_id: v.campaign || null, shoot_day_id: v.shoot || null, booked_on: v.day, fee_ugx: num(v.fee), brief: v.brief.trim() || null }), "Booked. Confirm it when they say yes."); setBusy(false); if (ok) onClose(); };
  return <Panel title="Book talent" sub={first?.name} open onClose={onClose}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    {!who && <Label text="Who?"><select autoFocus value={v.talent} onChange={(e) => { const t = talent.find((x) => x.id === e.target.value); setV({ ...v, talent: e.target.value, fee: String(t?.day_rate_ugx || "") }); }} className={f}><option value="">Choose</option>{talent.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Label>}
    <Label text="Client"><select value={v.client} onChange={(e) => setV({ ...v, client: e.target.value, shoot: "" })} className={f}><option value="">No client yet</option>{residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Label>
    {days.length > 0 && <Label text="Shoot day" hint="They show on its call sheet."><select value={v.shoot} onChange={(e) => { const s = shoots.find((x) => x.id === e.target.value); setV({ ...v, shoot: e.target.value, day: s?.shoot_date ?? v.day, client: s?.resident_id ?? v.client }); }} className={f}><option value="">Not on a shoot day</option>{days.map((s) => <option key={s.id} value={s.id}>{name(s.resident_id)}, {niceDay(s.shoot_date as string, today)}</option>)}</select></Label>}
    <div className="grid grid-cols-2 gap-3"><Label text="Date"><input type="date" required value={v.day} onChange={(e) => setV({ ...v, day: e.target.value })} className={f} /></Label><Label text="Fee, UGX"><input inputMode="numeric" value={amount(v.fee)} onChange={(e) => setV({ ...v, fee: e.target.value })} className={f} /></Label></div>
    {hit.length > 0 && <p role="alert" className="rounded-lg bg-signal/10 p-3.5 text-[15px] font-semibold">They already have {hit.length === 1 ? "a booking" : `${hit.length} bookings`} that day{hit[0].resident_id ? ` with ${name(hit[0].resident_id)}` : ""}.</p>}
    {campaigns.some((c) => ["planning", "live"].includes(c.status)) && <Label text="Campaign"><select value={v.campaign} onChange={(e) => setV({ ...v, campaign: e.target.value })} className={f}><option value="">None</option>{campaigns.filter((c) => ["planning", "live"].includes(c.status)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Label>}
    <Label text="What they will do"><textarea rows={2} value={v.brief} onChange={(e) => setV({ ...v, brief: e.target.value })} className={area} /></Label>
    <button type="submit" disabled={busy || !v.day} className={red}>Book them</button>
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
  const [busy, setBusy] = useState(false);
  return <Panel title={`Confirm ${name}?`} sub={niceDay(b.booked_on, today).replace(/^./, (c) => c.toUpperCase())} open onClose={onClose}><div className="grid gap-4"><p className="text-base">Finance gets an approved bill for <b className="num">UGX {b.fee_ugx.toLocaleString("en-GB")}</b> straight away.</p><button type="button" disabled={busy} onClick={async () => { setBusy(true); const ok = await save(db.from("talent_bookings").update({ status: "confirmed" }).eq("id", b.id), "Confirmed. The bill is with finance."); setBusy(false); if (ok) onClose(); }} className={red}>Confirm and send the bill</button></div></Panel>;
}
export type { Agreement };
