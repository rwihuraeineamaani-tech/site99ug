import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import AiRecommendations from "@/components/content/AiRecommendations";
import { PlatformBadge } from "@/components/content/PlatformIcons";
import { PostedDayFix } from "@/components/content/PostedDayFix";
import { Box, Label, red } from "@/components/content/bits";
import type { Item } from "@/hooks/useStudio";
import { METRIC_FIELDS, metricFieldsFor } from "@/lib/contentFlow";
import { buildMetrics, filledCount, flatForAi, toByPlatform, unsplitLegacy } from "@/lib/contentMetrics";
import { parsePostLink } from "@/lib/postLinks";
import { niceDay } from "@/lib/studio";
import { change } from "@/lib/studioMoves";
import { cn } from "@/lib/utils";

/** How it did on each app, and why. */
export default function NumbersBox({ item, canEdit, onDone }: { item: Item; canEdit: boolean; onDone: () => void }) {
  const plats = item.platforms.length ? item.platforms : Object.keys(item.posted_slots ?? {}).length ? Object.keys(item.posted_slots ?? {}) : ["All platforms"];
  const [nums, setNums] = useState(() => toByPlatform(item.metrics, plats)), [note, setNote] = useState(String((item.metrics as { note?: string } | null)?.note ?? "")), [tab, setTab] = useState(plats[0]), [busy, setBusy] = useState(false);
  const fields = metricFieldsFor(item.content_type), cur = nums[tab] ?? {}, legacy = Object.entries(unsplitLegacy(item.metrics, plats)), done = item.stage === "Archived", any = plats.some((p) => filledCount(nums[p], fields));
  const save = async () => {
    setBusy(true);
    try { await change(item.id, { metrics: buildMetrics(nums, note), metrics_filled_at: new Date().toISOString(), ...(done ? {} : { stage: "Archived" }) }); toast.success("Numbers saved."); onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Box title="Numbers" hint={done ? "In" : item.metrics_due_at ? `Due ${niceDay(item.metrics_due_at)}` : undefined}>
      <div className="flex flex-wrap gap-2">{item.posted_links.map((l) => { const p = parsePostLink(l); return <a key={l} href={p.url} target="_blank" rel="noopener noreferrer" className="tab-btn focus-ring"><PlatformBadge name={p.platform} />{p.platform}<ExternalLink className="h-4 w-4 text-ink-faint" aria-hidden /></a>; })}</div>
      {plats.length > 1 && <div role="tablist" aria-label="App" className="mt-4 flex flex-wrap gap-2">{plats.map((p) => <button key={p} type="button" role="tab" aria-selected={p === tab} onClick={() => setTab(p)} className={cn("tab-btn focus-ring", p === tab && "hero-ink")}>{p}<span className="num font-semibold">{filledCount(nums[p], fields)}/{fields.length}</span></button>)}</div>}
      {!!(item.metrics as { auto?: object } | null)?.auto && <p className="mt-3 text-[15px] text-ink-soft">Likes, comments, shares and saves were filled in by the evening check. Add the rest and save. What you save stays.</p>}
      {legacy.length > 0 && <p className="mt-3 rounded-lg bg-paper-sunken px-3.5 py-3 text-[15px]">Saved earlier for every app together: {legacy.map(([k, v]) => `${METRIC_FIELDS.find((f) => f.key === k)?.label ?? k} ${v}`).join(", ")}.</p>}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">{fields.map((f) => <Label key={f.key} text={f.label}><input disabled={!canEdit} inputMode={f.key === "avg_watch_time" ? "text" : "decimal"} value={cur[f.key] ?? ""} onChange={(e) => setNums({ ...nums, [tab]: { ...cur, [f.key]: e.target.value } })} className="field num mt-1 min-h-12 w-full text-base font-bold text-ink" /></Label>)}</div>
      <Label text="Why did it do well, or not?" className="mt-4"><textarea rows={3} disabled={!canEdit} value={note} onChange={(e) => setNote(e.target.value)} className="field mt-1 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label>
      {canEdit && <button type="button" disabled={busy || !any || !note.trim()} onClick={() => void save()} className={cn(red, "mt-4 max-md:w-full")}>{busy ? "Saving" : done ? "Save the numbers" : "Save and finish"}</button>}
      {canEdit && (!any || !note.trim()) && <p className="mt-2 text-sm text-ink-soft">Add at least one number and say why.</p>}
      {canEdit && <PostedDayFix id={item.id} postedAt={item.posted_at} onSaved={onDone} />}
      <div className="mt-3"><AiRecommendations title={item.title} platforms={item.platforms} postedWhen={item.posted_at} metrics={flatForAi(nums, fields)} note={note} /></div>
    </Box>
  );
}
