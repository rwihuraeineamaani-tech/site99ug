import { Fragment, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Aperture, Camera, ChevronRight, Lightbulb, Mic, Package, Plus, Search, Wrench, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";
import { StatusChip } from "@/components/system/StatusChip";
import { Panel } from "@/components/chat/pieces";
import { Label, red, soft } from "@/components/content/bits";
import PhotoPick from "@/components/studio/PhotoPick";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/useMyRoles";
import { useShoots, type Shoots } from "@/hooks/useShoots";
import { CONDITIONS, GEAR_KINDS, gearLog, gearStatus, holding, kindLabel, spanDays, stillOut, type Gear } from "@/lib/shoots";
import { niceDay } from "@/lib/studio";
import { usePhotos } from "@/lib/studioPhotos";
import { cn } from "@/lib/utils";

const ICON: Record<string, LucideIcon> = { camera: Camera, lens: Aperture, lighting: Lightbulb, audio: Mic, grip: Wrench, other: Package };
const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink";
const Pic = ({ g, src, className }: { g: Gear; src?: string; className?: string }) => { const I = ICON[g.category] ?? Package; return <span className={cn("hero-ink grid shrink-0 place-items-center overflow-hidden !rounded-lg !shadow-none", className)}>{src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <I className="h-[42%] w-[42%]" strokeWidth={1.6} aria-hidden />}</span>; };
const table = () => supabase.from("equipment");

/** Everything the studio owns, where it is, and which shoot has it next. */
export default function Equipment() {
  const s = useShoots(), { isLeadership } = useMyRoles(), today = s.st.today;
  const [q, setQ] = useState(""), [kind, setKind] = useState("all"), [view, setView] = useState<"list" | "plan">("list"), [open, setOpen] = useState<string | "new" | null>(null);
  const photos = usePhotos(s.gear.map((g) => g.photo_path));
  const rows = useMemo(() => s.gear.map((g) => ({ g, now: gearStatus(g, s.books, s.days, today, s.owner), next: gearLog(g.id, s.books, s.days).filter((x) => x.d.shoot_date && x.d.shoot_date > today && ["confirmed", "shooting", "draft"].includes(x.d.status)).pop() })), [s.gear, s.books, s.days, s.owner, today]);
  const active = rows.filter((r) => r.g.active), kinds = GEAR_KINDS.filter(([k]) => rows.some((r) => (GEAR_KINDS.some((x) => x[0] === r.g.category) ? r.g.category : "other") === k));
  const list = rows.filter((r) => (kind === "all" ? r.g.active : kind === "retired" ? !r.g.active : kind === "look" ? r.g.active && r.now.sort < 2 : r.g.active && r.g.category === kind) && `${r.g.name} ${r.g.notes ?? ""} ${r.g.serial_no ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const away = active.filter((r) => r.now.sort === 2 || /^(Out|Not back)/.test(r.now.text)).length, look = active.filter((r) => r.now.sort === 0 || r.g.condition === "repair").length, retired = rows.length - active.length;
  const worth = active.reduce((a, r) => a + (r.g.value_ugx ?? 0) * r.g.quantity, 0), days = spanDays(today, 14);
  const add = isLeadership && <button type="button" onClick={() => setOpen("new")} className={cn(red, "max-md:w-full")}><Plus className="h-5 w-5" aria-hidden />Add equipment</button>;
  const chips: [string, string][] = [["all", "Everything"], ...(look ? [["look", `Needs a look ${look}`] as [string, string]] : []), ...kinds.map(([k, l]) => [k, l] as [string, string]), ...(retired ? [["retired", `Retired ${retired}`] as [string, string]] : [])];

  return (
    <AppShell eyebrow="Content">
      <Seo title="Equipment · Site 99" description="What the studio owns, where it is and which shoot has it next." path="/app/equipment" noindex />
      <PageHeader eyebrow="Content" title="Equipment." lede="What we own, where it is, and which shoot has it next." actions={add || undefined} />
      <section aria-label="Kit now" className="hero-ink p-5"><dl className="grid grid-cols-3 gap-3 md:flex md:gap-14">{[["Pieces", String(active.reduce((a, r) => a + r.g.quantity, 0))], ["Out now", String(away)], ["Needs a look", String(look)], ...(isLeadership && worth ? [["Worth, UGX", worth.toLocaleString("en-GB")]] : [])].map(([k, v]) => <div key={k} className={cn("min-w-0", k.startsWith("Worth") && "max-md:col-span-3")}><dd className="num text-[32px] font-extrabold leading-none tracking-tight">{v}</dd><dt className="mt-1.5 text-sm">{k}</dt></div>)}</dl></section>
      <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-5">
        <label className="relative block min-w-0 flex-1 md:max-w-xs"><span className="sr-only">Find equipment</span><Search className="absolute left-3.5 top-3.5 h-5 w-5 text-ink-faint" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find equipment" className="field min-h-12 w-full !pl-11 text-base" /></label>
        <div role="group" aria-label="View" className="flex gap-2 md:ml-auto">{([["list", "List"], ["plan", "2 weeks"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={cn("tab-btn focus-ring !min-h-12", view === k && "hero-ink")}>{l}</button>)}</div>
      </div>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto p-0.5">{chips.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("tab-btn focus-ring shrink-0", kind === k && "hero-ink")}>{l}</button>)}</div>

      {s.error ? <p role="alert" className="surface mt-4 p-4 font-semibold text-signal">The equipment did not load. {s.error.message}</p> : s.loading ? <p className="py-10 text-base text-ink-soft">Loading the equipment.</p> : !list.length ? <p className="surface mt-4 p-6 text-base text-ink-soft">{rows.length ? "Nothing matches that." : "Nothing on the list yet."}</p> : view === "list" ? (
        <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map(({ g, now, next }) => (
          <li key={g.id}><button type="button" onClick={() => setOpen(g.id)} className="surface focus-ring flex h-full w-full items-center gap-4 !p-3 text-left"><Pic g={g} src={photos[g.photo_path ?? ""]} className="h-[84px] w-[84px]" />
            <span className="min-w-0 flex-1"><span className="line-clamp-2 text-base font-bold leading-snug">{g.name}</span><span className="mt-0.5 block text-sm text-ink-soft">{kindLabel(g.category)}{g.quantity > 1 && `, ${g.quantity} of them`}</span><span className="mt-1.5 block"><StatusChip value={now.text} tone={now.tone} className="max-w-full !whitespace-normal" /></span>{next && <span className="mt-1 block truncate text-sm text-ink-soft">Next: {s.owner(next.d)}, {niceDay(next.d.shoot_date as string, today)}</span>}</span></button></li>))}</ul>
      ) : (
        <div className="surface mt-3 overflow-x-auto !p-0"><table className="w-full border-separate border-spacing-0 text-[13px]" style={{ tableLayout: "fixed", minWidth: 1120 }}>
          <thead><tr><th scope="col" className="sticky left-0 z-10 w-40 border-b border-r border-rule bg-paper-sunken px-3 py-2 text-left font-bold md:w-52">Equipment</th>{days.map((d) => <th key={d} scope="col" className={cn("border-b border-r border-rule bg-paper-sunken py-2 text-center font-semibold", d === today && "text-signal")}><span className="block text-[12px] font-medium">{new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}</span><span className="num text-[15px] font-extrabold">{Number(d.slice(8))}</span></th>)}</tr></thead>
          <tbody>{list.map(({ g }) => <tr key={g.id}><th scope="row" className="sticky left-0 z-10 border-b border-r border-rule bg-paper-raised text-left"><button type="button" onClick={() => setOpen(g.id)} className="focus-ring block min-h-12 w-full truncate px-3 text-left text-sm font-bold">{g.name}</button></th>{days.map((d) => { const h = holding(g.id, d, s.books, s.days), n = h.reduce((a, x) => a + x.b.qty, 0); return <td key={d} className="h-12 border-b border-r border-rule p-0.5">{h.length > 0 && <Link to={`/app/shoots/${h[0].d.id}`} title={h.map((x) => s.owner(x.d)).join(", ")} className={cn("focus-ring line-clamp-2 min-h-[42px] [overflow-wrap:normal] rounded-md px-1.5 py-1 text-[12px] font-bold leading-tight", n >= g.quantity ? "hero-red !shadow-none" : "bg-signal/15 text-ink")}>{g.quantity > 1 ? `${n} of ${g.quantity}` : s.owner(h[0].d)}</Link>}</td>; })}</tr>)}</tbody>
        </table><p className="px-3 py-2.5 text-sm text-ink-soft">Only confirmed shoot days hold equipment. An empty square means it is free.</p></div>
      )}
      {open && <GearSheet key={open} s={s} g={open === "new" ? null : s.gear.find((x) => x.id === open) ?? null} canEdit={isLeadership} photo={photos[s.gear.find((x) => x.id === open)?.photo_path ?? ""]} onOpen={setOpen} onClose={() => setOpen(null)} />}
    </AppShell>
  );
}

function GearSheet({ s, g, canEdit, photo, onOpen, onClose }: { s: Shoots; g: Gear | null; canEdit: boolean; photo?: string; onOpen: (id: string) => void; onClose: () => void }) {
  const extra = s.gear.length > 0 && "condition" in s.gear[0], { today } = s.st;
  const [edit, setEdit] = useState(!g), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const [v, setV] = useState({ name: g?.name ?? "", category: g?.category ?? "camera", quantity: String(g?.quantity ?? 1), notes: g?.notes ?? "", serial_no: g?.serial_no ?? "", condition: g?.condition ?? "good", value: g?.value_ugx ? String(g.value_ugx) : "" });
  const log = g ? gearLog(g.id, s.books, s.days) : [], now = g && gearStatus(g, s.books, s.days, today, s.owner), out = g ? stillOut(g.id, s.books) : [];
  const run = async (p: PromiseLike<{ data: unknown; error: { message: string } | null }>, ok: string, then: (d: { id: string }[]) => void) => { setBusy(true); const { data, error } = await p; setBusy(false); const l = (data as { id: string }[]) ?? []; if (error || !l.length) return void toast.error(error?.message ?? "Only leadership can change the equipment."); toast.success(ok); await s.refresh(); then(l); };
  const save = () => { if (!v.name.trim()) return void toast.error("Type its name."); const x = { name: v.name.trim(), category: v.category, quantity: Math.max(1, Number(v.quantity) || 1), notes: v.notes.trim() || null, ...(extra ? { serial_no: v.serial_no.trim() || null, condition: v.condition, value_ugx: Number(v.value) || null } : {}) }; void run(g ? table().update(x as never).eq("id", g.id).select("id") : table().insert(x as never).select("id"), g ? "Saved." : "Added.", (l) => (g ? setEdit(false) : onOpen(l[0].id))); };
  const back = async () => { setBusy(true); const { data, error } = await supabase.from("shoot_day_equipment").update({ back_at: new Date().toISOString(), back_by: s.st.userId } as never).in("id", out.map((b) => b.id)).select("id"); setBusy(false); if (error || !data?.length) return void toast.error(error?.message ?? "Only the crew of that shoot can bring it back."); toast.success("It is back in the studio."); await s.refresh(); };
  return (
    <Panel title={g ? g.name : "Add equipment"} sub={g ? `${kindLabel(g.category)}${g.quantity > 1 ? `, ${g.quantity} of them` : ""}` : undefined} open onClose={onClose}>
      {edit ? <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Label text="Name"><input autoFocus value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Sony FX3" className={f} /></Label>
        <div className="grid grid-cols-2 gap-3"><Label text="Kind"><select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} className={f}>{GEAR_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Label><Label text="How many"><input inputMode="numeric" value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value.replace(/\D/g, "") })} className={f} /></Label></div>
        {extra && <><Label text="How is it?"><select value={v.condition} onChange={(e) => setV({ ...v, condition: e.target.value })} className={f}>{CONDITIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Label><div className="grid grid-cols-2 gap-3"><Label text="Serial number"><input value={v.serial_no} onChange={(e) => setV({ ...v, serial_no: e.target.value })} className={f} /></Label><Label text="Worth, UGX"><input inputMode="numeric" value={v.value ? Number(v.value).toLocaleString("en-GB") : ""} onChange={(e) => setV({ ...v, value: e.target.value.replace(/\D/g, "") })} className={f} /></Label></div></>}
        <Label text="Notes"><textarea rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="What comes with it, or what to watch for" className="field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label>
        <button type="submit" disabled={busy} className={red}>{g ? "Save" : "Add it"}</button>{g && <button type="button" onClick={() => setEdit(false)} className={soft}>Cancel</button>}
      </form> : g && now && <div className="grid gap-4">
        <div className="relative"><Pic g={g} src={photo} className="!h-44 !w-full" />{extra && canEdit && <span className="absolute bottom-2 right-2"><PhotoPick folder="kit" id={g.id} has={!!photo} onDone={async (path) => { const { error } = await table().update({ photo_path: path } as never).eq("id", g.id); if (error) throw new Error(error.message); await s.refresh(); }} className="bg-white text-[#17171b]" /></span>}</div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[15px]">{([["Now", <StatusChip key="s" value={now.text} tone={now.tone} className="!whitespace-normal" />], ["Used on", `${log.filter((x) => x.d.status === "done").length} shoots`], extra && g.serial_no && ["Serial number", g.serial_no], extra && canEdit && g.value_ugx && ["Worth", `UGX ${g.value_ugx.toLocaleString("en-GB")}`], g.notes && ["Notes", g.notes]].filter(Boolean) as [string, React.ReactNode][]).map(([k, x]) => <Fragment key={k}><dt className="text-ink-soft">{k}</dt><dd className="min-w-0 whitespace-pre-wrap break-words text-right font-semibold">{x}</dd></Fragment>)}</dl>
        {out.length > 0 && <button type="button" disabled={busy} onClick={() => void back()} className={red}>It is back in the studio</button>}
        <section><h3 className="text-base font-extrabold">Shoots</h3>{log.length ? <ul className="max-h-56 divide-y divide-rule overflow-y-auto">{log.map(({ b, d }) => <li key={b.id}><Link to={`/app/shoots/${d.id}`} className="focus-ring flex min-h-[52px] items-center gap-3 rounded-md"><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-bold">{s.owner(d)}</span><span className="block text-sm text-ink-soft">{d.shoot_date ? niceDay(d.shoot_date, today).replace(/^./, (c) => c.toUpperCase()) : "No date yet"}{b.back_note && `, ${b.back_note}`}</span></span><ChevronRight className="h-5 w-5 text-ink-faint" aria-hidden /></Link></li>)}</ul> : <p className="mt-1 text-[15px] text-ink-soft">It has not been on a shoot yet.</p>}</section>
        {canEdit && <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setEdit(true)} className={soft}>Change</button><button type="button" disabled={busy} onClick={() => void run(table().update({ active: !g.active }).eq("id", g.id).select("id"), g.active ? "Retired. Its history stays." : "Back on the list.", onClose)} className={soft}>{g.active ? "Retire" : "Bring back"}</button></div>}
        {canEdit && !log.length && <button type="button" disabled={busy} onClick={() => (sure ? void run(table().delete().eq("id", g.id).select("id"), "Deleted.", onClose) : setSure(true))} className="focus-ring min-h-11 rounded-md text-[15px] font-bold text-signal">{sure ? "Press again to delete it for good" : "Delete it"}</button>}
      </div>}
    </Panel>
  );
}
