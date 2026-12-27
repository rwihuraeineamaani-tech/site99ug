import { memo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Camera, Clock } from "lucide-react";
import { StatusChip } from "@/components/system/StatusChip";
import { PlatformRow } from "@/components/content/PlatformIcons";
import { Cover, Faces, kindWord } from "@/components/content/bits";
import type { Item, Person } from "@/hooks/useStudio";
import { refCode } from "@/lib/contentFlow";
import { niceDay, postTime, type Move } from "@/lib/studio";
import { dueWords } from "@/lib/team";
import { cn } from "@/lib/utils";

/** A post with everything the lists say about it already worked out. */
export type Line = { item: Item; owner: string; status: { text: string; tone: string }; move: Move; mine: boolean; late: number; day: string | null; team: (Person | null)[]; next: string; cover?: string; ids: string[]; due: string | null };

const Day = ({ l, today }: { l: Line; today: string }) => {
  if (l.item.posted_at || l.status.text.startsWith("Shoot ")) return null;
  if (l.due) { const late = Date.parse(l.due) < Date.now(); return <span className={cn("inline-flex items-center gap-1.5", late && "font-semibold text-signal")}><Clock className="h-4 w-4 shrink-0" aria-hidden />{late ? "Was due" : "Due"} {dueWords(l.due)}</span>; }
  const shoot = ["Crewed", "Scheduled", "Shooting"].includes(l.item.stage) && l.item.shoot_at;
  if (shoot) return <span className="inline-flex items-center gap-1.5"><Camera className="h-4 w-4 shrink-0" aria-hidden />Shoot {niceDay(shoot, today)}</span>;
  if (!l.day) return null;
  const t = postTime(l.item);
  return <span className={cn("inline-flex items-center gap-1.5", l.late > 0 && "font-semibold text-signal")}><CalendarDays className="h-4 w-4 shrink-0" aria-hidden />{l.late ? `Was for ${niceDay(l.day, today)}` : `Out ${niceDay(l.day, today)}${t ? `, ${t}` : ""}`}</span>;
};

/** On the board: a picture first, then whose move it is. */
export const PieceCard = memo(function PieceCard({ l, today }: { l: Line; today: string }) {
  return (
    <li className="min-w-0">
      <Link to={`/app/content/${l.item.ref_no}`} className={cn("surface focus-ring group block overflow-hidden !p-0 transition-colors hover:!border-rule-strong", l.mine && "ring-2 ring-signal/70")}>
        <span className="relative block"><Cover id={l.item.id} src={l.cover} className="!h-[116px] !w-full !rounded-none" /><span className="absolute bottom-2 left-2"><PlatformRow list={l.item.platforms} max={3} /></span><span className="absolute right-2 top-2"><Faces people={l.team} max={2} /></span></span>
        <span className="block p-3">
          <span className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-ink">{l.item.title}</span>
          <span className="mt-0.5 block truncate text-sm text-ink-soft">{kindWord(l.item.content_type)}, {l.owner}</span>
          <span className="mt-2 flex flex-wrap items-center gap-1.5"><StatusChip value={l.status.text} tone={l.status.tone as never} /></span>
          <span className="mt-2 block text-[13px] text-ink-soft empty:hidden"><Day l={l} today={today} /></span>
          <span className={cn("mt-2.5 flex items-center justify-between gap-2 border-t border-rule pt-2.5 text-sm font-bold", l.mine ? "text-signal" : "text-ink-soft")}><span className="min-w-0 leading-snug">{l.mine ? l.move.what : l.next}</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></span>
        </span>
      </Link>
    </li>
  );
});

/** In a list, on the phone and under "My move". */
export const PieceRow = memo(function PieceRow({ l, today, hint }: { l: Line; today: string; hint?: boolean }) {
  return (
    <li>
      <Link to={`/app/content/${l.item.ref_no}`} className="focus-ring flex min-h-[84px] items-center gap-3.5 rounded-md py-3">
        <Cover id={l.item.id} src={l.cover} className="!h-[64px] !w-[50px]" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-base font-bold leading-snug text-ink">{l.item.title}</span>
          <span className="mt-0.5 block truncate text-sm text-ink-soft">{kindWord(l.item.content_type)}, {l.owner}<span className="max-md:hidden">, {refCode(l.item.ref_no)}</span></span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-ink-soft"><StatusChip value={l.status.text} tone={l.status.tone as never} /><Day l={l} today={today} />{hint && !l.mine && l.next && <span className="max-md:hidden">{l.next}</span>}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-2 md:flex-row md:items-center md:gap-4"><PlatformRow list={l.item.platforms} max={3} /><Faces people={l.team} max={3} /></span>
      </Link>
    </li>
  );
});
