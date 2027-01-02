import { useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import { Label, red, soft } from "@/components/content/bits";
import type { Item } from "@/hooks/useStudio";
import { POST_WINDOWS } from "@/lib/contentFlow";
import { noteUse } from "@/lib/contentHistory";
import { saveFiles } from "@/lib/contentVideos";
import { finalCaption, tagsOf } from "@/lib/postReview";
import { webLink, wrongApp } from "@/lib/studio";
import { change } from "@/lib/studioMoves";
import { wayOf } from "@/lib/making";
import { cn } from "@/lib/utils";

const HOME: Record<string, string> = { Instagram: "https://www.instagram.com/", TikTok: "https://www.tiktok.com/upload", YouTube: "https://studio.youtube.com/", Facebook: "https://www.facebook.com/", X: "https://x.com/compose/post", LinkedIn: "https://www.linkedin.com/feed/", WhatsApp: "https://web.whatsapp.com/" };
const hourNow = () => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(new Date())) % 24;
/** The busy time closest to now, so most people never need to change it. */
const near = () => { const h = hourNow(); return POST_WINDOWS.find((w) => (h >= w.from && h < w.to) || (w.to > 24 && h < w.to - 24))?.key ?? POST_WINDOWS.reduce((a, b) => (Math.abs(b.from - h) < Math.abs(a.from - h) ? b : a)).key; };

/** The three steps of putting it out: save it, copy the words, post it and paste each link. */
export default function PostSteps({ item, video, today, canFinish, onDone }: { item: Item; video: { path: string; pages?: string[] | null } | null; today: string; canFinish: boolean; onDone: () => void }) {
  const [links, setLinks] = useState<Record<string, string>>({}), [when, setWhen] = useState<Record<string, string>>({}), [day, setDay] = useState(today), [saved, setSaved] = useState(false), [copied, setCopied] = useState(false), [busy, setBusy] = useState(false);
  const tags = tagsOf(item as never).filter((t) => t.status !== "rejected").map((t) => t.handle), caption = [finalCaption(item as never), tags.join(" ")].filter(Boolean).join("\n\n"), drive = webLink(item.edit_file_url);
  const list = item.platforms, done = list.filter((p) => webLink(links[p])), start = near();
  const finish = async () => {
    setBusy(true);
    const slots = Object.fromEntries(done.map((p) => [p, { url: webLink(links[p]) as string, windows: [when[p] ?? start] }]));
    const hours = done.map((p) => POST_WINDOWS.find((w) => w.key === (when[p] ?? start))).filter(Boolean) as typeof POST_WINDOWS;
    const at = (h: number) => new Date(Date.parse(`${day}T00:00:00+03:00`) + h * 36e5).toISOString();
    try {
      await change(item.id, { stage: "Posted", posted_slots: slots, posted_links: done.map((p) => `${p}: ${slots[p].url}`), posted_from: at(Math.min(...hours.map((w) => w.from))), posted_to: at(Math.max(...hours.map((w) => w.to))) });
      toast.success("It is live. The numbers are due in 10 days."); onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const Num = ({ n, ok }: { n: number; ok: boolean }) => <span aria-hidden className={cn("round num grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold", ok ? "bg-acc-teal text-white" : "bg-paper-sunken")}>{ok ? <Check className="h-5 w-5" /> : n}</span>;
  return (
    <ol className="divide-y divide-rule">
      <li className="flex gap-3.5 pb-5"><Num n={1} ok={saved} /><div className="min-w-0 flex-1"><h3 className="text-base font-bold leading-9">{wayOf(item.content_type).still ? (/carousel|photo/i.test(item.content_type) ? "Save the pictures" : "Save the design") : "Save the video"}</h3>
        {video ? <button type="button" className={cn(soft, "mt-1")} onClick={() => saveFiles(video, item.title).then(() => { setSaved(true); noteUse(item.id, "file_saved"); }).catch((e) => toast.error((e as Error).message))}><Download className="h-5 w-5" aria-hidden />{video.pages?.length ? `Save all ${video.pages.length + 1}` : "Save to this device"}</button> : drive ? <a href={drive} target="_blank" rel="noopener noreferrer" onClick={() => setSaved(true)} className={cn(soft, "mt-1")}><ExternalLink className="h-5 w-5" aria-hidden />Open in Drive</a> : <p className="text-[15px] text-ink-soft">It was sent directly, so take it from there.</p>}</div></li>
      <li className="flex gap-3.5 py-5"><Num n={2} ok={copied} /><div className="min-w-0 flex-1"><h3 className="text-base font-bold leading-9">Copy the caption</h3>
        {caption ? <><p onCopy={() => noteUse(item.id, "caption_copied")} className="whitespace-pre-wrap break-words text-[15px] text-ink-soft">{caption}</p><button type="button" className={cn(soft, "mt-3")} onClick={() => navigator.clipboard.writeText(caption).then(() => { setCopied(true); noteUse(item.id, "caption_copied"); toast.success("Copied."); }).catch(() => toast.error("Copying is blocked here. Select the words instead."))}><Copy className="h-5 w-5" aria-hidden />{tags.length ? "Copy caption and tags" : "Copy caption"}</button></> : <p className="text-[15px] text-ink-soft">No caption yet. Add one under Posting.</p>}</div></li>
      <li className="flex gap-3.5 pt-5"><Num n={3} ok={!!done.length && done.length === list.length} /><div className="min-w-0 flex-1"><h3 className="text-base font-bold leading-9">Post it, then paste each link</h3>
        {!list.length && <p className="text-[15px] text-ink-soft">No app is chosen. Choose them under Posting.</p>}
        <ul className="mt-1 grid gap-3">{list.map((p) => { const v = links[p] ?? "", bad = v && !webLink(v) ? "That is not a web link yet." : wrongApp(p, v) ? `This does not look like a ${p} link.` : ""; return (
          <li key={p} className="rounded-xl bg-paper-sunken p-3">
            <div className="flex items-center gap-2.5"><PlatformBadge name={p} className="h-8 w-8" /><b className="flex-1 text-base">{p}</b><a href={HOME[p] ?? "#"} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-bold text-signal">Open<ExternalLink className="h-4 w-4" aria-hidden /></a></div>
            <input value={v} onChange={(e) => setLinks({ ...links, [p]: e.target.value })} inputMode="url" placeholder={`Paste the ${p} link`} aria-label={`${p} link`} className="field mt-2 min-h-12 w-full !bg-paper-raised text-base" />
            {bad && <p className="mt-1 text-sm font-semibold text-signal">{bad}</p>}
            {webLink(v) && <Label text="Went out in" className="mt-2"><select value={when[p] ?? start} onChange={(e) => setWhen({ ...when, [p]: e.target.value })} className="field mt-1 min-h-11 w-full !bg-paper-raised text-base font-normal text-ink">{POST_WINDOWS.map((w) => <option key={w.key} value={w.key}>{w.label.replace(" traffic", "")}, {w.range.replace("–", " to ")}</option>)}</select></Label>}
          </li>
        ); })}</ul>
        {canFinish && list.length > 0 && <div className="mt-4 grid gap-3">
          <Label text="Day it went out"><input type="date" max={today} value={day} onChange={(e) => setDay(e.target.value)} className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" /></Label>
          <button type="button" disabled={busy || !done.length || !day || list.some((p) => links[p]?.trim() && !webLink(links[p]))} onClick={() => void finish()} className={red}>{busy ? "Saving" : done.length && done.length < list.length ? `Finish with ${done.length} of ${list.length}` : "It is live"}</button>
          {!done.length && <p className="text-sm text-ink-soft">Paste at least one link to finish.</p>}
        </div>}
      </div></li>
    </ol>
  );
}
