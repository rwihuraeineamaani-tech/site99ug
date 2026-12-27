import { useEffect, useState } from "react";
import { toast } from "sonner";
import PostExtrasEditor from "@/components/content/PostExtrasEditor";
import { PlatformIcon, PlatformRow } from "@/components/content/PlatformIcons";
import { Box, Label, ink } from "@/components/content/bits";
import type { Item } from "@/hooks/useStudio";
import { PLATFORMS } from "@/lib/contentFlow";
import { niceDay, postDay, postTime } from "@/lib/studio";
import { change, planFields } from "@/lib/studioMoves";
import { cn } from "@/lib/utils";

export function PlatformPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return <div role="group" aria-label="Where it goes out" className="flex flex-wrap gap-2">{PLATFORMS.map((p) => { const on = value.includes(p); return <button key={p} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== p) : [...value, p])} className={cn("tab-btn focus-ring", on && "hero-ink")}><PlatformIcon name={p} />{p}</button>; })}</div>;
}
export function DayTime({ day, time, onDay, onTime }: { day: string; time: string; onDay: (v: string) => void; onTime: (v: string) => void }) {
  return <div className="grid grid-cols-[1.4fr_1fr] gap-3"><Label text="Goes out on"><input type="date" value={day} onChange={(e) => onDay(e.target.value)} className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" /></Label><Label text="At"><input type="time" value={time} onChange={(e) => onTime(e.target.value)} className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" /></Label></div>;
}

/** When and where it goes out, and the words with it. The same facts feed the calendar, the client and the handler. */
export default function PostingBox({ item, apps, canEdit, today, onSaved }: { item: Item; apps: string[]; canEdit: boolean; today: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [more, setMore] = useState(false);
  const day0 = postDay(item) ?? "", time0 = postTime(item) ?? "18:00", plats0 = item.platforms.length ? item.platforms : apps;
  const [day, setDay] = useState(day0), [time, setTime] = useState(time0), [plats, setPlats] = useState(plats0), [cap, setCap] = useState(item.caption_suggestions ?? "");
  useEffect(() => { if (!open) { setDay(day0); setTime(time0); setPlats(plats0); setCap(item.caption_suggestions ?? ""); } }, [open, item]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    try { await change(item.id, { platforms: plats, caption_suggestions: cap.trim() || null, ...(day !== day0 || time !== time0 ? planFields(day, time) : {}) }); toast.success("Saved."); setOpen(false); onSaved(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const caption = item.client_caption ?? item.caption_suggestions;
  return (
    <Box title="Posting" hint={canEdit && <button type="button" onClick={() => setOpen((v) => !v)} className="focus-ring min-h-9 rounded-md font-bold text-signal">{open ? "Close" : "Change"}</button>}>
      {open ? (
        <div className="grid gap-4">
          <DayTime day={day} time={time} onDay={setDay} onTime={setTime} />
          <div><p className="mb-1.5 text-sm font-semibold text-ink-soft">Where</p><PlatformPicker value={plats} onChange={setPlats} /></div>
          <Label text="Caption"><textarea rows={4} value={cap} onChange={(e) => setCap(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label>
          <button type="button" disabled={busy} onClick={() => void save()} className={ink}>{busy ? "Saving" : "Save"}</button>
        </div>
      ) : (
        <dl className="grid gap-3 text-base">
          <div className="flex items-center justify-between gap-3"><dt className="text-ink-soft">Goes out</dt><dd className="text-right font-bold">{item.posted_at ? `Went live ${niceDay(new Date(item.posted_at).toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" }), today)}` : day0 ? `${niceDay(day0, today).replace(/^./, (c) => c.toUpperCase())}${item.scheduled_post_at ? `, ${time0}` : ""}` : "No day yet"}</dd></div>
          <div className="flex items-center justify-between gap-3"><dt className="text-ink-soft">Where</dt><dd>{item.platforms.length ? <PlatformRow list={item.platforms} max={7} size="h-7 w-7" /> : <span className="font-bold">Not chosen</span>}</dd></div>
          <div><dt className="text-ink-soft">Caption{item.client_caption ? ", changed by the client" : ""}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-[15px]">{caption || "No caption yet."}</dd></div>
        </dl>
      )}
      {canEdit && !item.posted_at && <><button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="focus-ring mt-2 min-h-11 rounded-md text-[15px] font-bold text-signal">{more ? "Hide collab and tags" : "Collab, tags and what the client sees"}</button>{more && <PostExtrasEditor item={item as never} onSaved={onSaved} />}</>}
    </Box>
  );
}
