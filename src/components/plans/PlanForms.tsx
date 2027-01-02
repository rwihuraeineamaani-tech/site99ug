import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import { Label, red, soft } from "@/components/content/bits";
import FileMark from "@/components/files/FileMark";
import type { Plans } from "@/hooks/usePlans";
import { sizeName } from "@/lib/files";
import { readable } from "@/lib/heic";
import { addProspect, addVersion, changePlan, KIND, makePlan, period, periodName, PLAN_FILES, planFileProblem, type Plan, type PlanKind, type Targets } from "@/lib/plans";
import { webLink } from "@/lib/studio";
import { cn } from "@/lib/utils";

export const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink", area = "field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]";
const Pick = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) => <button type="button" aria-pressed={on} onClick={onClick} className={cn("tab-btn focus-ring !min-h-11", on && "hero-ink")}>{children}</button>;

/** Choose or drop the files of one version. */
function Files({ list, onChange }: { list: File[]; onChange: (l: File[]) => void }) {
  const box = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  const add = async (more: File[]) => {
    const ok: File[] = [];
    for (const raw of more) {
      const problem = planFileProblem(raw);
      if (problem) { toast.error(problem); continue; }
      if (list.length + ok.length >= PLAN_FILES) { toast.error(`Up to ${PLAN_FILES} files in one version.`); break; }
      try { ok.push(await readable(raw)); } catch (e) { toast.error((e as Error).message); }
    }
    if (ok.length) onChange([...list, ...ok]);
  };
  return (
    <div onDragOver={(e: DragEvent) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}>
      <span className="text-sm font-semibold text-ink-soft">Files</span>
      {list.length > 0 && <ul className="mt-1.5 grid gap-2">{list.map((x, i) => <li key={`${x.name}${i}`} className="flex items-center gap-3 rounded-lg bg-paper-sunken p-2"><FileMark name={x.name} type={x.type} /><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{x.name}</span><span className="num text-sm text-ink-soft">{sizeName(x.size)}</span></span><button type="button" aria-label={`Take out ${x.name}`} onClick={() => onChange(list.filter((_, k) => k !== i))} className="focus-ring grid h-11 w-11 place-items-center rounded-lg"><X className="h-5 w-5" aria-hidden /></button></li>)}</ul>}
      <input ref={box} type="file" multiple aria-label="Choose files" className="sr-only" tabIndex={-1} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <button type="button" onClick={() => box.current?.click()} className={cn("focus-ring mt-1.5 flex min-h-[64px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-rule-strong px-4 text-[15px] font-semibold", over && "bg-signal/10")}><Paperclip className="h-5 w-5" aria-hidden />{list.length ? "Add more" : "Choose the PDF, pictures or document"}</button>
    </div>
  );
}
const PRESETS: [string, number, number][] = [["This month", 0, 1], ["Next month", 1, 1], ["3 months", 1, 3], ["6 months", 1, 6], ["12 months", 1, 12]];
function Period({ a, b, today, kind, onChange }: { a: string; b: string; today: string; kind: PlanKind; onChange: (a: string, b: string) => void }) {
  return (
    <fieldset><legend className="text-sm font-semibold text-ink-soft">Which period?</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">{PRESETS.filter(([, , n]) => kind === "plan" || n === 1).map(([l, from, n]) => { const [x, y] = period(today, from, n); return <Pick key={l} on={a === x && b === y} onClick={() => onChange(x, y)}>{l}</Pick>; })}</div>
      <div className="mt-2 grid grid-cols-2 gap-3"><Label text="From"><input type="date" required value={a} onChange={(e) => onChange(e.target.value, b)} className={f} /></Label><Label text="To"><input type="date" required min={a} value={b} onChange={(e) => onChange(a, e.target.value)} className={f} /></Label></div>
      {a && b && b < a && <p role="alert" className="mt-1.5 text-sm font-semibold text-signal">The end is before the start.</p>}
    </fieldset>
  );
}
const WANT: [keyof Targets, string][] = [["videos", "Videos"], ["posts", "Posts"], ["stories", "Stories"], ["shoots", "Shoot days"]];
const Wants = ({ v, onChange }: { v: Targets; onChange: (t: Targets) => void }) => (
  <fieldset><legend className="text-sm font-semibold text-ink-soft">How many each month?</legend><div className="mt-1 grid grid-cols-4 gap-2">{WANT.map(([k, l]) => <label key={k} className="flex flex-col justify-end text-sm text-ink-soft">{l}<input inputMode="numeric" value={v[k] ?? ""} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "").slice(0, 3)); const t = { ...v }; if (n) t[k] = n; else delete t[k]; onChange(t); }} className={cn(f, "num")} /></label>)}</div></fieldset>
);

/** A new board or plan, with its first version. The client may not have signed yet. */
export function NewPlan({ p, open, onClose, client, kind: first, month }: { p: Plans; open: boolean; onClose: () => void; client?: string; kind?: PlanKind; /** First day of the month a board is for. */ month?: string }) {
  const go = useNavigate(), today = p.st.today;
  const [kind, setKind] = useState<PlanKind>("plan"), [who, setWho] = useState(""), [name, setName] = useState(""), [span, setSpan] = useState<[string, string]>(["", ""]), [title, setTitle] = useState(""), [want, setWant] = useState<Targets>({}), [files, setFiles] = useState<File[]>([]), [link, setLink] = useState(""), [busy, setBusy] = useState("");
  const turn = (k: PlanKind) => { setKind(k); setSpan(k === "board" ? (month ? period(month, 0, 1) : period(today, 1, 1)) : period(today, 1, 6)); };
  useEffect(() => { if (open) { turn(first ?? "plan"); setWho(client ?? ""); setName(""); setTitle(""); setWant({}); setFiles([]); setLink(""); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const parent = kind === "board" && who && who !== "new" ? p.plans.find((x) => x.kind === "plan" && x.resident_id === who && !x.archived_at && x.starts_on <= span[0] && x.ends_on >= span[1]) : undefined;
  const auto = span[0] && span[1] && span[1] >= span[0] ? `${KIND[kind]}, ${periodName(span[0], span[1])}` : KIND[kind], url = link.trim() ? webLink(link) : "";
  const named = name.trim().toLowerCase(), same = named ? p.st.clients.find((c) => c.name.trim().toLowerCase() === named) : undefined;
  const bad = !who || (who === "new" && name.trim().length < 2) || !span[0] || !span[1] || span[1] < span[0] || url === null;
  const save = async () => {
    setBusy("Saving");
    let id = "";
    try {
      const resident_id = who === "new" ? same?.id ?? await addProspect(name) : who;
      id = await makePlan({ resident_id, kind, title: title.trim() || auto, starts_on: span[0], ends_on: span[1], parent_id: parent?.id ?? null, targets: Object.keys(want).length ? want : parent?.targets ?? {} });
      if (files.length || url) await addVersion(id, files, "", url ?? "", (n) => setBusy(`Uploaded ${n} of ${files.length}`));
      toast.success(files.length || url ? "Saved as version 1." : "Saved. Add the file when it is ready.");
    } catch (e) { toast.error(id ? `It was made, but the files were not saved. ${(e as Error).message}` : (e as Error).message); }
    setBusy("");
    if (id) { onClose(); await p.refresh(); go(`/app/plans/${id}`); }
  };
  return (
    <Panel title="New plan or board" open={open} onClose={() => !busy && onClose()}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div role="group" aria-label="What is it" className="grid grid-cols-2 gap-2">{([["plan", "The months ahead"], ["board", "One month's ideas"]] as const).map(([k, hint]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => turn(k)} className={cn("focus-ring min-h-[58px] rounded-lg px-3 py-2 text-left", kind === k ? "hero-ink" : "bg-paper-sunken text-ink")}><span className="block text-[15px] font-bold leading-tight">{KIND[k]}</span><span className="block text-[13px] leading-snug opacity-80">{hint}</span></button>)}</div>
        <Label text="Client"><select value={who} onChange={(e) => setWho(e.target.value)} className={f}><option value="">Choose</option><option value="new">A client not signed yet</option><optgroup label="Clients">{p.st.clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.prospect ? " (not signed yet)" : ""}</option>)}</optgroup></select></Label>
        {who === "new" && <Label text="Their name" hint={same ? `${same.name} is already in the system, so this goes there.` : "They stay out of invoices and the active clients until they sign."}><input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={f} /></Label>}
        <Period a={span[0]} b={span[1]} today={today} kind={kind} onChange={(a, b) => setSpan([a, b])} />
        {parent && <p className="text-[15px] text-ink-soft">This goes under <b className="text-ink">{parent.title}</b>.</p>}
        <Wants v={want} onChange={setWant} />
        <Files list={files} onChange={setFiles} />
        <Label text="Or a link" hint={url === null ? "That is not a web link yet." : undefined}><input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={f} /></Label>
        <Label text="Name"><input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} placeholder={auto} className={f} /></Label>
        <button type="submit" disabled={!!busy || bad} className={red}>{busy || "Save it"}</button>
      </form>
    </Panel>
  );
}

/** The next version of a board or plan. The old ones stay. */
export function NewVersion({ p, plan, open, onClose, onSaved }: { p: Plans; plan: Plan; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [files, setFiles] = useState<File[]>([]), [note, setNote] = useState(""), [link, setLink] = useState(""), [busy, setBusy] = useState("");
  useEffect(() => { if (open) { setFiles([]); setNote(""); setLink(""); } }, [open]);
  const url = link.trim() ? webLink(link) : "";
  const save = async () => {
    setBusy("Saving");
    try { const n = await addVersion(plan.id, files, note, url ?? "", (k) => setBusy(`Uploaded ${k} of ${files.length}`)); toast.success(`Version ${n} is saved.`); onClose(); onSaved(); await p.refresh(); } catch (e) { toast.error((e as Error).message); }
    setBusy("");
  };
  return (
    <Panel title={`Version ${plan.version + 1}`} sub={plan.version ? `Version ${plan.version} stays in the history.` : undefined} open={open} onClose={() => !busy && onClose()}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Files list={files} onChange={setFiles} />
        <Label text="Or a link" hint={url === null ? "That is not a web link yet." : undefined}><input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={f} /></Label>
        {plan.version > 0 && <Label text="What changed?"><textarea rows={2} value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} placeholder="Swapped two reels, moved the promo to week 3" className={area} /></Label>}
        <button type="submit" disabled={!!busy || url === null || (!files.length && !url)} className={red}>{busy || `Save version ${plan.version + 1}`}</button>
      </form>
    </Panel>
  );
}

/** The name, the period, the monthly amounts and the plan a board belongs to. */
export function EditPlan({ p, plan, open, onClose }: { p: Plans; plan: Plan; open: boolean; onClose: () => void }) {
  const [v, setV] = useState(plan), [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setV(plan); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const parents = p.plans.filter((x) => x.kind === "plan" && x.resident_id === plan.resident_id && !x.archived_at && x.id !== plan.id);
  const run = async (c: Parameters<typeof changePlan>[1], done: string) => { setBusy(true); try { await changePlan(plan.id, c); toast.success(done); onClose(); await p.refresh(); } catch (e) { toast.error((e as Error).message); } setBusy(false); };
  return (
    <Panel title="Change the details" open={open} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run({ title: v.title.trim(), starts_on: v.starts_on, ends_on: v.ends_on, targets: v.targets, parent_id: v.parent_id }, "Saved."); }}>
        <Label text="Name"><input required maxLength={160} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} className={f} /></Label>
        <Period a={v.starts_on} b={v.ends_on} today={p.st.today} kind={plan.kind} onChange={(a, b) => setV({ ...v, starts_on: a, ends_on: b })} />
        {plan.kind === "board" && parents.length > 0 && <Label text="Part of"><select value={v.parent_id ?? ""} onChange={(e) => setV({ ...v, parent_id: e.target.value || null })} className={f}><option value="">No content plan</option>{parents.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Label>}
        <Wants v={v.targets} onChange={(targets) => setV({ ...v, targets })} />
        <button type="submit" disabled={busy || !v.title.trim() || !v.starts_on || !v.ends_on || v.ends_on < v.starts_on} className={red}>Save</button>
        <button type="button" disabled={busy} onClick={() => void run({ archived_at: plan.archived_at ? null : new Date().toISOString() }, plan.archived_at ? "It is back in the list." : "Put away. Nothing was deleted.")} className={soft}>{plan.archived_at ? "Bring it back" : "Put it away"}</button>
      </form>
    </Panel>
  );
}
