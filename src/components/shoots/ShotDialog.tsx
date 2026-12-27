import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { Box, Label, ink, soft } from "@/components/content/bits";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Shoots } from "@/hooks/useShoots";
import type { Item } from "@/hooks/useStudio";
import { setOutcome, type Outcome } from "@/lib/clientMoney";
import type { ShootDay, Shot } from "@/lib/shoots";
import { niceDay } from "@/lib/studio";
import { cn } from "@/lib/utils";
import { PostInside } from "@/pages/app/Post";

export type Line = Shot & { item: Item | null };
export const MARKS: [Outcome, string][] = [["shot", "Shot"], ["partly", "Partly"], ["missed", "Not shot"]];
const f = "field mt-1.5 min-h-12 w-full text-base font-normal text-ink";
const says = (e: unknown) => toast.error(e instanceof Error ? e.message : "That did not save.");

/** The whole post, opened from a shoot day: its status, crew, posting, files, comments and what happened on the day. */
export default function ShotDialog({ s, day, lines, open, team, canRun, onSet, onMark, onOpen }: { s: Shoots; day: ShootDay; lines: Line[]; open: string | null; team: boolean; canRun: boolean; onSet: boolean; onMark: (x: Line, o: Outcome) => void; onOpen: (id: string | null) => void }) {
  const at = lines.findIndex((l) => l.id === open), x = lines[at], close = () => onOpen(null);
  if (!x) return null;
  const nav = "focus-ring grid h-11 w-11 place-items-center rounded-lg bg-paper-sunken disabled:opacity-40";
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => { const t = document.activeElement as HTMLElement | null; if (t?.matches("input, textarea, select")) { e.preventDefault(); t.blur(); } }} className="flex flex-col md:!w-[94vw] md:!max-w-6xl gap-0 !p-0 max-md:h-[100dvh] max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:!rounded-none md:h-[92vh] [&>button]:hidden">
        <div className="flex shrink-0 items-center gap-2 border-b border-rule px-4 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] md:px-6">
          <DialogTitle className="min-w-0 flex-1 truncate text-base font-extrabold">Shot {at + 1} of {lines.length}<span className="font-medium text-ink-soft">, {s.owner(day)}</span></DialogTitle><DialogDescription className="sr-only">Everything about this post</DialogDescription>
          <button type="button" aria-label="Shot before" disabled={at === 0} onClick={() => onOpen(lines[at - 1].id)} className={nav}><ChevronLeft className="h-5 w-5" aria-hidden /></button><button type="button" aria-label="Next shot" disabled={at === lines.length - 1} onClick={() => onOpen(lines[at + 1].id)} className={nav}><ChevronRight className="h-5 w-5" aria-hidden /></button><button type="button" aria-label="Close" onClick={close} className={cn(nav, "ml-1")}><X className="h-5 w-5" aria-hidden /></button>
        </div>
        <div key={x.id} className="min-h-0 flex-1 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6">
          <PostInside id={x.content_id} embedded={{ shotId: x.id, team, onClose: close, above: <ShotBox s={s} day={day} x={x} canRun={canRun} onSet={onSet} onMark={onMark} onGone={close} /> }} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** What happened to it on the day. */
function ShotBox({ s, day, x, canRun, onSet, onMark, onGone }: { s: Shoots; day: ShootDay; x: Line; canRun: boolean; onSet: boolean; onMark: (x: Line, o: Outcome) => void; onGone: () => void }) {
  const [note, setNote] = useState(""), [where, setWhere] = useState(""), [to, setTo] = useState(""), [busy, setBusy] = useState(false), [more, setMore] = useState(false);
  useEffect(() => { setNote(x.outcome_note ?? ""); setWhere(x.footage_where ?? ""); setTo(""); }, [x.id, x.outcome_note, x.footage_where]);
  if (!canRun) return x.outcome_note || x.footage_where ? <Box title="On this shoot" className="mb-4"><p className="text-[15px]">{[x.footage_where, x.outcome_note].filter(Boolean).join(". ")}</p></Box> : null;
  const open = ["draft", "confirmed", "shooting"].includes(day.status), dirty = note !== (x.outcome_note ?? "") || where !== (x.footage_where ?? "");
  const others = s.days.filter((d) => d.id !== day.id && ["draft", "confirmed", "shooting"].includes(d.status) && (day.resident_id ? d.resident_id === day.resident_id : d.project_id === day.project_id));
  const run = async (fn: () => Promise<unknown>, ok: string, gone?: boolean) => { setBusy(true); try { await fn(); toast.success(ok); if (gone) onGone(); } catch (e) { says(e); } finally { await s.refresh(); setBusy(false); } };
  const rpc = async (n: string, a: Record<string, unknown>) => { const { error } = await supabase.rpc(n as never, a as never) as { error: { message: string } | null }; if (error) throw new Error(error.message); };
  return (
    <Box title="On this shoot" className="mb-4" hint={(x.outcome !== "shot" || open) && <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="focus-ring min-h-9 rounded-md font-bold text-signal">{more ? "Close" : "Move or take off"}</button>}>
      <div className="grid items-end gap-3 md:grid-cols-[auto_1fr_1fr_auto]">
        {onSet && <div role="group" aria-label="Was it shot?" className="grid grid-cols-3 gap-2">{MARKS.map(([o, l]) => <button key={o} type="button" aria-pressed={x.outcome === o} onClick={() => onMark(x, o)} className={cn("focus-ring min-h-12 rounded-lg px-4 text-[15px] font-bold", x.outcome === o ? (o === "shot" ? "bg-[#1f6b3a] text-white" : "hero-ink") : "bg-paper-sunken text-ink")}>{l}</button>)}</div>}
        <Label text="Where is the footage?"><input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Card 2, or a Drive folder" className={f} /></Label>
        <Label text="Note from the day" className={onSet ? undefined : "md:col-span-2"}><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is missing, or what to use" className={f} /></Label>
        <button type="button" disabled={busy || !dirty} onClick={() => void run(() => setOutcome(x.id, x.outcome, note.trim() || null, where.trim() || null, s.st.userId), "Saved.")} className={cn(ink, !dirty && "max-md:hidden")}>Save</button>
      </div>
      {more && <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-rule pt-4">
        {x.outcome !== "shot" && <><Label text="Move it to another day" className="min-w-0 flex-1 basis-60"><select value={to} onChange={(e) => setTo(e.target.value)} className={f}><option value="">Choose the day</option>{others.map((d) => <option key={d.id} value={d.id}>{d.shoot_date ? niceDay(d.shoot_date, s.st.today) : "No date yet"}</option>)}<option value="new">A new shoot day</option></select></Label><button type="button" disabled={busy || !to} onClick={() => void run(() => rpc("move_shoot_day_item", { _content_id: x.content_id, _to_day_id: to === "new" ? null : to }), "Moved.", true)} className={ink}>Move it</button></>}
        {x.outcome === "planned" && open && <button type="button" disabled={busy} onClick={() => void run(() => rpc("remove_from_shoot_day", { _content_id: x.content_id }), "Taken off this day.", true)} className={cn(soft, "text-signal")}>Take it off this day</button>}
        {x.outcome !== "planned" && x.outcome !== "missed" && <p className="text-[15px] text-ink-soft">It was filmed, so it stays on this day.</p>}
      </div>}
    </Box>
  );
}
