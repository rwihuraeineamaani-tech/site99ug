import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { OptionList } from "@/components/sheet/menus";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Item } from "@/hooks/useStudio";
import { dayOn, DOT, reachable, sheetStatus, STATUS_LIST, value, type Status } from "@/lib/contentSheet";
import { movePost } from "@/lib/studioMoves";
import { useCanFix } from "@/hooks/useCanFix";
import { wayOf } from "@/lib/making";
import { cn } from "@/lib/utils";

/** The status of a post as a dropdown. It offers only the steps this post can really move to. */
export default function StatusMenu({ item, today, canEdit, full, shotId, onDone, onCancel, className }: { item: Item; today: string; canEdit: boolean; /** False for crew, who hand work in but do not approve or post it. */ full: boolean; shotId?: string; onDone: () => Promise<unknown> | void; onCancel: () => void; className?: string }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), fix = useCanFix(), now = sheetStatus(item);
  const word = (s: string) => (s === "Editing" && wayOf(item.content_type).maker === "designer" ? "Designing" : s);
  const look = <><span aria-hidden className={cn("round h-2.5 w-2.5 shrink-0 rounded-full", DOT[now])} />{busy ? "Saving" : word(now)}</>, box = cn("inline-flex min-h-10 items-center gap-2 rounded-lg bg-paper-sunken px-3 text-[15px] font-bold text-ink", className);
  if (!canEdit) return <span className={box}>{look}</span>;
  const pick = async (v: string) => {
    setOpen(false); const to = v as Status; if (to === now) return; if (to === "Cancelled") return onCancel();
    setBusy(true);
    try { await movePost(item, to, { today, day: dayOn(item), time: value(item, { id: "window", l: "", group: "", w: 0, kind: "window" }) || "18:00", fix, shotId }); toast.success(`${item.title} is ${word(to).toLowerCase()} now.`); }
    catch (e) { toast.error((e as Error).message); } finally { await onDone(); setBusy(false); }
  };
  return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><button type="button" disabled={busy} aria-label={`Status: ${word(now)}. Change it`} className={cn(box, "focus-ring")}>{look}<ChevronDown className="h-4 w-4 text-ink-soft" aria-hidden /></button></PopoverTrigger><PopoverContent align="start" className="z-[70] w-64 !bg-paper-raised !p-0 text-ink shadow-xl"><OptionList label="Status" value={now} options={STATUS_LIST.map((o) => ({ ...o, label: word(o.v) })).filter((o) => o.v === now || ((full || ["Planned", "Editing", "Under review"].includes(o.v)) && reachable(item, o.v as Status, fix, !!shotId)))} onPick={(v) => void pick(v)} /></PopoverContent></Popover>;
}
