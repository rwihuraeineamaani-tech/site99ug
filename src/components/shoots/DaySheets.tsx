import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Copy, FileText, Mail, Search } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Avatar } from "@/components/system/MyAvatar";
import { Label, Cover, ink, kindWord, red, soft } from "@/components/content/bits";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/useMyRoles";
import type { Shoots } from "@/hooks/useShoots";
import type { Item } from "@/hooks/useStudio";
import { CREW_ROLES, refCode } from "@/lib/contentFlow";
import { setOutcome } from "@/lib/clientMoney";
import { downloadShootBrief, loadShootBrief } from "@/lib/shootBriefPdf";
import { briefText, callAt, crewOfDay, freeOn, GEAR_KINDS, holding, toFilm, type ShootDay, type Shot } from "@/lib/shoots";
import { niceDay, webLink } from "@/lib/studio";
import { cn } from "@/lib/utils";

const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", area = "field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]";
type Clash = { block_id: string; owner_kind: "staff" | "resident"; owner_user_id: string | null; resident_id: string | null; title: string; strictness: "warn" | "hard" };
const fail = (error: { message: string } | null) => { if (error) throw new Error(error.message); };
const says = (e: unknown) => toast.error(e instanceof Error ? e.message : "That did not save.");

/** One tick row for a post, a piece of kit or a person. */
const Tick = ({ on, off, onChange, children }: { on: boolean; off?: boolean; onChange: () => void; children: React.ReactNode }) => (
  <li><button type="button" role="checkbox" aria-checked={on} disabled={off} onClick={onChange} className="focus-ring flex min-h-[60px] w-full items-center gap-3 rounded-lg py-1.5 text-left disabled:opacity-55"><span aria-hidden className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md border-2", on ? "border-signal bg-signal text-white" : "border-rule-strong")}>{on && <Check className="h-4 w-4" strokeWidth={3} />}</span>{children}</button></li>
);
const PostLine = ({ i, sub }: { i: Item; sub?: string }) => <><Cover id={i.id} className="!h-12 !w-9" /><span className="min-w-0 flex-1"><span className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">{i.title}</span><span className="block text-sm text-ink-soft">{sub ?? `${kindWord(i.content_type)}, ${refCode(i.ref_no)}`}</span></span></>;

/** Plans a new shoot day, or changes one. It checks the client's and the crew's calendars before it saves. */
export function PlanSheet({ s, day, first, open, onClose }: { s: Shoots; day?: ShootDay; first?: string; open: boolean; onClose: () => void }) {
  const { st } = s, go = useNavigate(), { has } = useMyRoles(), force = has("admin", "founder", "managing_director");
  const empty = { owner: first ?? "", date: "", time: "", place: "", notes: "" };
  const [v, setV] = useState(empty), [picked, setPicked] = useState<string[]>([]), [busy, setBusy] = useState(false), [clash, setClash] = useState<Clash[] | null>(null), [why, setWhy] = useState("");
  const taken = useMemo(() => new Set(s.shots.filter((x) => x.outcome === "planned" && s.days.some((d) => d.id === x.shoot_day_id && !["done", "cancelled"].includes(d.status))).map((x) => x.content_id)), [s.shots, s.days]);
  const waiting = useMemo(() => toFilm(st.items, taken).find((g) => g.owner === v.owner)?.items ?? [], [st.items, taken, v.owner]);
  useEffect(() => { if (!open) return; setClash(null); setWhy(""); setV(day ? { owner: day.resident_id ? `r:${day.resident_id}` : `p:${day.project_id}`, date: day.shoot_date ?? "", time: callAt(day) ?? "", place: day.location ?? "", notes: day.notes ?? "" } : { ...empty, owner: first ?? "" }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && !day) setPicked(waiting.map((i) => i.id)); }, [open, v.owner]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = v.owner.startsWith("r:") ? v.owner.slice(2) : null;
  const places = [...new Set(s.days.filter((d) => d.location && (res ? d.resident_id === res : d.project_id === v.owner.slice(2))).map((d) => d.location as string))].slice(0, 4);
  const ids = day ? s.shots.filter((x) => x.shoot_day_id === day.id).map((x) => x.content_id) : picked;
  const who = (c: Clash) => (c.owner_kind === "resident" ? st.clients.find((r) => r.id === c.resident_id)?.name ?? "The client" : st.person(c.owner_user_id)?.name ?? "Someone on the crew");

  const save = async (forced = false) => {
    if (!v.owner) return void toast.error("Choose the client first.");
    setBusy(true);
    let made: string | null = null;
    try {
      if (v.date && !forced && (v.date !== day?.shoot_date || (v.time || null) !== callAt(day))) {
        const crew = [...new Set(ids.flatMap((i) => (st.crew[i] ?? []).map((c) => c.user_id)).filter((u): u is string => !!u))];
        const { data, error } = await supabase.rpc("availability_conflicts", { _user_ids: crew.length ? crew : null, _resident_id: res, _on_date: v.date, _from_time: v.time || null, _to_time: null } as never);
        fail(error);
        const l = (data as unknown as Clash[]) ?? [], hard = l.filter((c) => c.strictness === "hard");
        if (hard.length) { setClash(hard); setBusy(false); return; }
        if (l.length) toast.warning(`${l.map((c) => `${who(c)} has ${c.title}`).join(". ")}. Saved anyway.`);
      }
      const id = day?.id ?? await (async () => { const { data, error } = await supabase.from("shoot_days").insert(res ? { resident_id: res } : { project_id: v.owner.slice(2) }).select("id").single(); fail(error); made = (data as { id: string }).id; return made; })();
      if (forced && clash) fail((await supabase.from("schedule_overrides").insert(clash.map((c) => ({ shoot_day_id: id, on_date: v.date, blocked_user_id: c.owner_kind === "staff" ? c.owner_user_id : null, blocked_resident_id: c.owner_kind === "resident" ? c.resident_id : null, reason: why.trim(), approved_by: st.userId })) as never)).error);
      const { data: ok, error } = await supabase.from("shoot_days").update({ shoot_date: v.date || null, call_time: v.time || null, location: v.place.trim() || null, notes: v.notes.trim() || null }).eq("id", id).select("id"); fail(error);
      if (!ok?.length) throw new Error("You cannot change this shoot day.");
      if (day && v.date && v.date !== day.shoot_date && ["confirmed", "shooting"].includes(day.status) && ids.length) fail((await supabase.from("content_items").update({ shoot_at: v.date }).in("id", ids).in("stage", ["Scheduled", "Shooting"])).error);
      if (!day) for (const c of picked) fail((await supabase.rpc("add_to_shoot_day" as never, { _day_id: id, _content_id: c } as never) as { error: { message: string } | null }).error);
      toast.success(day ? "Saved." : "The shoot day is ready. Check it, then confirm."); onClose(); await s.refresh(); if (!day) go(`/app/shoots/${id}`);
    } catch (e) { says(e); if (made) { onClose(); await s.refresh(); go(`/app/shoots/${made}`); } } finally { setBusy(false); }
  };

  return (
    <Panel title={clash ? "That day is blocked" : day ? "Change the plan" : "Plan a shoot day"} open={open} onClose={onClose}>
      {clash ? <div className="grid gap-4">
        <ul className="grid gap-2">{clash.map((c) => <li key={c.block_id} className="rounded-lg bg-signal/10 p-3.5 text-[15px]"><b>{who(c)}</b> is not free {niceDay(v.date, st.today)}: {c.title}</li>)}</ul>
        {force ? <><Label text="Why go ahead anyway?" hint="Your reason is kept on record."><textarea rows={2} value={why} onChange={(e) => setWhy(e.target.value)} className={area} /></Label><button type="button" disabled={busy || !why.trim()} onClick={() => void save(true)} className={red}>Book it anyway</button></> : <p className="text-[15px] text-ink-soft">A founder or the managing director can book over this.</p>}
        <button type="button" onClick={() => setClash(null)} className={soft}>Choose another day</button>
      </div> : <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {!day && <Label text="Client or project"><select autoFocus value={v.owner} onChange={(e) => setV({ ...v, owner: e.target.value })} className={f}><option value="">Choose</option><optgroup label="Clients">{st.clients.map((c) => <option key={c.id} value={`r:${c.id}`}>{c.name}</option>)}</optgroup><optgroup label="Projects">{st.projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.title}</option>)}</optgroup></select></Label>}
        <div className="grid grid-cols-2 gap-3"><Label text="Date"><input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} className={f} /></Label><Label text="Call time"><input type="time" value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} className={f} /></Label></div>
        <div><Label text="Place"><input value={v.place} onChange={(e) => setV({ ...v, place: e.target.value })} placeholder="Name it, or paste a map link" className={f} /></Label>{places.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{places.map((p) => <button key={p} type="button" aria-pressed={v.place === p} onClick={() => setV({ ...v, place: p })} className={cn("tab-btn focus-ring max-w-full truncate", v.place === p && "hero-ink")}>{p}</button>)}</div>}</div>
        <Label text="Notes for the crew"><textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Dress code, parking, who to ask for" className={area} /></Label>
        {!day && v.owner && <fieldset><legend className="text-sm font-semibold text-ink-soft">What will you film?</legend>{waiting.length ? <ul className="mt-1 max-h-72 divide-y divide-rule overflow-y-auto">{waiting.map((i) => <Tick key={i.id} on={picked.includes(i.id)} onChange={() => setPicked((l) => (l.includes(i.id) ? l.filter((x) => x !== i.id) : [...l, i.id]))}><PostLine i={i} /></Tick>)}</ul> : <p className="mt-1 text-[15px] text-ink-soft">No approved posts are waiting for a shoot. You can add them later.</p>}</fieldset>}
        <button type="submit" disabled={busy || !v.owner} className={red}>{busy ? "Saving" : day ? "Save" : picked.length ? `Make the day with ${picked.length} ${picked.length === 1 ? "shot" : "shots"}` : "Make the day"}</button>
      </form>}
    </Panel>
  );
}

/** Puts posts on the day: ones already waiting, or something filmed on the spot. */
export function AddShots({ s, day, open, onClose }: { s: Shoots; day: ShootDay; open: boolean; onClose: () => void }) {
  const { st } = s, late = ["confirmed", "shooting", "done"].includes(day.status), shut = !["draft", "confirmed", "shooting"].includes(day.status);
  const [tab, setTab] = useState<"wait" | "spot">("wait"), [picked, setPicked] = useState<string[]>([]), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  const blank = { title: "", type: "Vertical short-form video", notes: "", link: "", editor: "" }, [v, setV] = useState(blank);
  useEffect(() => { if (open) { setPicked([]); setQ(""); setV(blank); setTab(shut ? "spot" : "wait"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = new Set(s.shots.filter((x) => x.shoot_day_id === day.id).map((x) => x.content_id));
  const list = st.items.filter((i) => ["Idea", "Approved", "Crewed", "Scheduled"].includes(i.stage) && !i.cancelled_at && !on.has(i.id) && (day.resident_id ? i.resident_id === day.resident_id : i.project_id === day.project_id) && i.title.toLowerCase().includes(q.trim().toLowerCase()));
  const where = (i: Item) => { const d = st.shoot[i.id]; return i.stage === "Scheduled" && d?.date ? `On the ${niceDay(d.date, st.today)} shoot now. It will move here.` : i.stage === "Idea" ? "Not approved yet. Adding it approves it." : undefined; };
  const add = async () => { setBusy(true); try { for (const c of picked) fail((await supabase.rpc("add_to_shoot_day" as never, { _day_id: day.id, _content_id: c } as never) as { error: { message: string } | null }).error); toast.success(picked.length === 1 ? "Added." : `${picked.length} added.`); onClose(); } catch (e) { says(e); } finally { setBusy(false); await s.refresh(); } };
  const spot = async () => {
    if (v.link.trim() && !webLink(v.link)) return void toast.error("That is not a web link.");
    setBusy(true);
    const { error } = await supabase.rpc("add_spontaneous_idea" as never, { _day_id: day.id, _title: v.title.trim(), _type: v.type, _notes: v.notes.trim() || null, _link: webLink(v.link), _editor: v.editor || null } as never) as { error: { message: string } | null };
    setBusy(false); if (error) return void toast.error(error.message);
    toast.success("Added. It is with editing now."); onClose(); await s.refresh();
  };
  return (
    <Panel title="Add a shot" open={open} onClose={onClose}>
      {late && !shut && <div role="group" aria-label="What kind" className="mb-4 grid grid-cols-2 gap-2">{([["wait", "From the plan"], ["spot", "Filmed on the spot"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("tab-btn focus-ring !min-h-12 justify-center", tab === k && "hero-ink")}>{l}</button>)}</div>}
      {tab === "wait" ? <div className="grid gap-3">
        <label className="relative block"><span className="sr-only">Find a post</span><Search className="absolute left-3.5 top-3.5 h-5 w-5 text-ink-faint" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a post" className="field min-h-12 w-full !pl-11 text-base" /></label>
        {list.length ? <ul className="max-h-[46vh] divide-y divide-rule overflow-y-auto">{list.map((i) => <Tick key={i.id} on={picked.includes(i.id)} onChange={() => setPicked((l) => (l.includes(i.id) ? l.filter((x) => x !== i.id) : [...l, i.id]))}><PostLine i={i} sub={where(i)} /></Tick>)}</ul> : <p className="py-3 text-[15px] text-ink-soft">{q ? "Nothing matches that." : "Every post for this client is already on a day or past filming."}</p>}
        <button type="button" disabled={busy || !picked.length} onClick={() => void add()} className={red}>{picked.length > 1 ? `Add ${picked.length} shots` : "Add to the day"}</button>
      </div> : <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void spot(); }}>
        <p className="text-[15px] text-ink-soft">For something you thought of and filmed that day. It goes straight to editing.</p>
        <Label text="Name"><input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className={f} /></Label>
        <Label text="Type"><select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })} className={f}>{["Vertical short-form video", "Long-form video", "Carousel", "Poster", "Photo set"].map((t) => <option key={t}>{t}</option>)}</select></Label>
        <Label text="Editor"><select value={v.editor} onChange={(e) => setV({ ...v, editor: e.target.value })} className={f}><option value="">Decide later</option>{st.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Label>
        <Label text="Link to the footage"><input inputMode="url" value={v.link} onChange={(e) => setV({ ...v, link: e.target.value })} placeholder="https://" className={f} /></Label>
        <Label text="Notes for the editor"><textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} className={area} /></Label>
        <button type="submit" disabled={busy || !v.title.trim()} className={red}>Add and send to editing</button>
      </form>}
    </Panel>
  );
}

/** Everything about one shot that is not needed while filming. */
export function ShotSheet({ s, day, shot, item, canRun, onClose }: { s: Shoots; day: ShootDay; shot: Shot | null; item: Item | null; canRun: boolean; onClose: () => void }) {
  const go = useNavigate(), [note, setNote] = useState(""), [where, setWhere] = useState(""), [to, setTo] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setNote(shot?.outcome_note ?? ""); setWhere(shot?.footage_where ?? ""); setTo(""); }, [shot?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shot || !item) return null;
  const others = s.days.filter((d) => d.id !== day.id && ["draft", "confirmed", "shooting"].includes(d.status) && (day.resident_id ? d.resident_id === day.resident_id : d.project_id === day.project_id));
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast.success(ok); onClose(); } catch (e) { says(e); } finally { setBusy(false); await s.refresh(); } };
  const rpc = async (n: string, a: Record<string, unknown>) => { const { error } = await supabase.rpc(n as never, a as never) as { error: { message: string } | null }; fail(error); };
  return (
    <Panel title={item.title} sub={`${kindWord(item.content_type)}, ${refCode(item.ref_no)}`} open onClose={onClose}>
      <div className="grid gap-4">
        {item.notes && <div className="rounded-lg bg-paper-sunken p-3.5"><p className="text-sm font-semibold text-ink-soft">Brief</p><p className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">{item.notes}</p></div>}
        {canRun ? <>
          <Label text="Where is the footage?"><input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Card 2, or a Drive folder" className={f} /></Label>
          <Label text="Note"><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is missing, or what to use" className={area} /></Label>
          <button type="button" disabled={busy || (note === (shot.outcome_note ?? "") && where === (shot.footage_where ?? ""))} onClick={() => void run(() => setOutcome(shot.id, shot.outcome, note.trim() || null, where.trim() || null, s.st.userId), "Saved.")} className={red}>Save</button>
          {shot.outcome !== "shot" && <div className="border-t border-rule pt-4"><Label text="Move it to another day"><select value={to} onChange={(e) => setTo(e.target.value)} className={f}><option value="">Choose the day</option>{others.map((d) => <option key={d.id} value={d.id}>{d.shoot_date ? niceDay(d.shoot_date, s.st.today) : "No date yet"}</option>)}<option value="new">A new shoot day</option></select></Label>{to && <button type="button" disabled={busy} onClick={() => void run(() => rpc("move_shoot_day_item", { _content_id: item.id, _to_day_id: to === "new" ? null : to }), "Moved.")} className={cn(ink, "mt-3 w-full")}>Move it</button>}</div>}
          {shot.outcome === "planned" && ["draft", "confirmed", "shooting"].includes(day.status) && <button type="button" disabled={busy} onClick={() => void run(() => rpc("remove_from_shoot_day", { _content_id: item.id }), "Taken off this day.")} className={cn(soft, "text-signal")}>Take it off this day</button>}
        </> : (shot.outcome_note || shot.footage_where) && <p className="text-[15px]">{[shot.footage_where, shot.outcome_note].filter(Boolean).join(". ")}</p>}
        <button type="button" onClick={() => go(`/app/content/${item.ref_no}`)} className={soft}>Open the post</button>
      </div>
    </Panel>
  );
}

/** Kit for the day. Something held by another confirmed shoot cannot go out twice. */
export function KitSheet({ s, day, open, onClose }: { s: Shoots; day: ShootDay; open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState("");
  const mine = s.books.filter((b) => b.shoot_day_id === day.id), list = s.gear.filter((g) => g.active);
  const flip = async (id: string) => {
    setBusy(id); const b = mine.find((x) => x.equipment_id === id);
    const { error } = b ? await supabase.from("shoot_day_equipment").delete().eq("id", b.id) : await supabase.from("shoot_day_equipment").insert({ shoot_day_id: day.id, equipment_id: id, qty: 1 });
    if (error) toast.error(error.message); await s.refresh(); setBusy("");
  };
  const last = s.days.filter((d) => d.id !== day.id && d.resident_id === day.resident_id && d.project_id === day.project_id && s.books.some((b) => b.shoot_day_id === d.id)).sort((a, b) => (b.shoot_date ?? "").localeCompare(a.shoot_date ?? ""))[0];
  const same = async () => { if (!last) return; setBusy("all"); const want = s.books.filter((b) => b.shoot_day_id === last.id && !mine.some((m) => m.equipment_id === b.equipment_id)).filter((b) => { const g = list.find((x) => x.id === b.equipment_id); return g && g.condition !== "broken" && freeOn(g, day.shoot_date, s.books, s.days, day.id) >= 1; }); const { error } = want.length ? await supabase.from("shoot_day_equipment").insert(want.map((b) => ({ shoot_day_id: day.id, equipment_id: b.equipment_id, qty: 1 }))) : { error: null }; if (error) toast.error(error.message); else toast.success(want.length ? "Same kit as last time." : "Nothing to add."); await s.refresh(); setBusy(""); };
  return (
    <Panel title="Choose the kit" sub={day.shoot_date ? `What is free ${niceDay(day.shoot_date, s.st.today)}` : "Set a date to see what is free"} open={open} onClose={onClose}>
      {last && !mine.length && <button type="button" disabled={!!busy} onClick={() => void same()} className={cn(ink, "mb-3 w-full")}>Same kit as last time</button>}
      {!list.length && <p className="text-[15px] text-ink-soft">There is no kit on the list yet. A founder can add it on the Equipment page.</p>}
      {GEAR_KINDS.map(([k, label]) => { const l = list.filter((g) => (GEAR_KINDS.some((x) => x[0] === g.category) ? g.category : "other") === k); return l.length ? <section key={k} className="mb-3"><h3 className="text-sm font-bold text-ink-soft">{label}</h3><ul className="divide-y divide-rule">{l.map((g) => {
        const b = mine.find((x) => x.equipment_id === g.id), free = freeOn(g, day.shoot_date, s.books, s.days, day.id), other = day.shoot_date ? holding(g.id, day.shoot_date, s.books, s.days, day.id)[0] : null, bad = g.condition === "broken";
        return <Tick key={g.id} on={!!b} off={!!busy || (!b && (free < 1 || bad)) || !!(b?.out_at && !b.back_at)} onChange={() => void flip(g.id)}><span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-ink">{g.name}</span><span className={cn("block text-sm", free < 1 || bad ? "text-signal" : "text-ink-soft")}>{bad ? "Broken" : free < 1 && other ? `With ${s.owner(other.d)} that day` : b?.out_at && !b.back_at ? "Already taken out" : g.quantity > 1 ? `${free} of ${g.quantity} free` : "Free"}</span></span></Tick>; })}</ul></section> : null; })}
      <button type="button" onClick={onClose} className={cn(red, "w-full")}>Done</button>
    </Panel>
  );
}

/** Puts one person on every shot of the day, so nobody has to open each post. */
export function CrewSheet({ s, ids, open, onClose }: { s: Shoots; ids: string[]; open: boolean; onClose: () => void }) {
  const [who, setWho] = useState(""), [role, setRole] = useState("Shooter"), [busy, setBusy] = useState(false);
  const rows = ids.map((id) => ({ id, crew: s.st.crew[id] ?? [] })), gaps = [...new Set(rows.flatMap((r) => r.crew.filter((c) => !c.user_id && !c.note?.trim()).map((c) => c.role)))];
  useEffect(() => { if (open) { setWho(""); setRole(gaps[0] ?? "Shooter"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const fill = rows.flatMap((r) => r.crew.filter((c) => c.role === role && !c.user_id && !c.note?.trim()).slice(0, 1).map((c) => c.id)), add = rows.filter((r) => !r.crew.some((c) => c.role === role)), kept = rows.length - fill.length - add.length;
  const save = async () => {
    setBusy(true);
    try { if (fill.length) fail((await supabase.from("content_crew").update({ user_id: who }).in("id", fill)).error); if (add.length) fail((await supabase.from("content_crew").insert(add.map((r) => ({ content_id: r.id, role, user_id: who, sort: r.crew.length })))).error); toast.success("Done."); onClose(); }
    catch (e) { says(e); } finally { setBusy(false); await s.refresh(); }
  };
  return (
    <Panel title="Add to the crew" sub="They join every shot on this day." open={open} onClose={onClose}>
      <div className="grid gap-4">
        <Label text="Who?"><select value={who} onChange={(e) => setWho(e.target.value)} className={f}><option value="">Choose a person</option>{s.st.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Label>
        <Label text="Doing what?"><select value={role} onChange={(e) => setRole(e.target.value)} className={f}>{[...new Set([...gaps, ...CREW_ROLES.filter((r) => r !== "Other")])].map((r) => <option key={r} value={r}>{r.replace(/^Other: ?/, "")}{gaps.includes(r) ? ", still needed" : ""}</option>)}</select></Label>
        {kept > 0 && <p className="text-[15px] text-ink-soft">{kept === rows.length ? `Every shot already has someone as ${role.toLowerCase()}. Open a post to change it.` : `${kept} ${kept === 1 ? "shot already has" : "shots already have"} someone as ${role.toLowerCase()}, so ${kept === 1 ? "it stays" : "they stay"} as ${kept === 1 ? "it is" : "they are"}.`}</p>}
        <button type="button" disabled={busy || !who || (!fill.length && !add.length)} onClick={() => void save()} className={red}>Add them</button>
      </div>
    </Panel>
  );
}

/** The brief as everyone will read it, with one button to send it. */
export function BriefSheet({ s, day, canSend, open, onClose }: { s: Shoots; day: ShootDay; canSend: boolean; open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false), { st } = s;
  const items = s.shots.filter((x) => x.shoot_day_id === day.id).map((x) => st.items.find((i) => i.id === x.content_id)).filter((i): i is Item => !!i);
  const name = (id: string) => st.person(id)?.name ?? "Someone", lines = (i: Item) => (st.crew[i.id] ?? []).map((c) => `${c.role}: ${c.user_id ? name(c.user_id) : c.note || "not chosen"}`);
  const kit = s.books.filter((b) => b.shoot_day_id === day.id).map((b) => s.gear.find((g) => g.id === b.equipment_id)?.name).filter((n): n is string => !!n);
  const text = briefText(day, s.owner(day), items.map((i) => ({ ...i, crew: lines(i) })), kit);
  const contact = st.clients.find((c) => c.id === day.resident_id)?.contact_user_id;
  const to = [...new Set([...crewOfDay(items.flatMap((i) => st.crew[i.id] ?? []), items.map((i) => i.id), name).people.map((p) => p.user), contact].filter((u): u is string => !!u))];
  const send = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.from("team_members").select("user_id, email").in("user_id", to); fail(error);
      const mails = [...new Set(((data as { email: string }[]) ?? []).map((m) => m.email).filter(Boolean))], at = new Date().toISOString();
      const templateData = { owner: s.owner(day), date: day.shoot_date ?? "", callTime: day.call_time ?? "", location: day.location ?? "", notes: day.notes ?? "", ideas: items.map((i) => ({ ref: refCode(i.ref_no), title: i.title, type: i.content_type, crew: lines(i).join(", ") })), gear: kit };
      const sent = await Promise.all(mails.map((m) => supabase.functions.invoke("send-transactional-email", { body: { templateName: "shoot-day-brief", recipientEmail: m, idempotencyKey: `shoot-brief-${day.id}-${at}-${m}`, templateData } }).then((r) => !r.error, () => false)));
      fail((await supabase.from("shoot_days").update({ brief_sent_at: at }).eq("id", day.id)).error);
      const ok = sent.filter(Boolean).length;
      if (ok) toast.success(`Emailed to ${ok} of ${mails.length}. It is in everyone's Alerts too.`); else toast.warning("It is in everyone's Alerts. The emails did not go out.");
      onClose(); await s.refresh();
    } catch (e) { says(e); } finally { setBusy(false); }
  };
  return (
    <Panel title="The brief" sub={day.brief_sent_at ? `Last sent ${new Date(day.brief_sent_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" })}` : "Not sent yet"} open={open} onClose={onClose}>
      <p className="max-h-[42vh] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-paper-sunken p-4 text-[15px] leading-relaxed">{text}</p>
      {canSend && <div className="mt-4"><div className="mb-3 flex flex-wrap items-center gap-2 text-[15px]">{to.length ? <><span className="text-ink-soft">Goes to</span>{to.map((u) => { const p = st.person(u); return <span key={u} className="inline-flex items-center gap-1.5 font-semibold"><Avatar name={p?.name ?? "?"} photo={p?.photo} className="h-6 w-6 text-[10px]" />{p?.name ?? "Someone"}</span>; })}</> : <span className="text-signal">Nobody is on the crew yet, so there is no one to send it to.</span>}</div>
        <button type="button" disabled={busy || !to.length} onClick={() => void send()} className={cn(red, "w-full")}><Mail className="h-5 w-5" aria-hidden />{busy ? "Sending" : day.brief_sent_at ? "Send it again" : "Send the brief"}</button></div>}
      <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => void navigator.clipboard.writeText(text).then(() => toast.success("Copied. Paste it in WhatsApp."), () => toast.error("It did not copy."))} className={soft}><Copy className="h-4 w-4" aria-hidden />Copy</button><button type="button" onClick={() => void loadShootBrief(day.id).then((b) => downloadShootBrief(b, "team")).catch(says)} className={soft}><FileText className="h-4 w-4" aria-hidden />PDF</button></div>
    </Panel>
  );
}
