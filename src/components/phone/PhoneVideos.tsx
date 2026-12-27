import { withPostDay } from "@/lib/studio";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import Scene from "@/components/phone/Scene";
import { PhoneChips, PhoneEmpty } from "@/components/phone/kit";
import { StatusChip, type StateTone } from "@/components/system/StatusChip";
import { everyRow } from "@/lib/accounts";
import { daysLeft } from "@/lib/videoLibrary";
import { dayWords, kampalaDayOf, kampalaToday } from "@/lib/todoDates";

type Item = { id: string; ref_no: number; title: string; stage: string; planned_at: string | null; posted_at: string | null; cancelled_at: string | null; client_review_state: string | null; platforms: string[] | null; residents: { name: string; client_approves_content: boolean | null } | null };
type Show = "all" | "approve" | "ready" | "making" | "live";
const MAKING = ["Approved", "Crewed", "Scheduled", "Shooting", "Editing"];
const group = (i: Item): Show | null => (i.posted_at || i.stage === "Posted" ? "live" : i.stage === "Review" ? "approve" : i.stage === "Handover" ? "ready" : MAKING.includes(i.stage) ? "making" : null);

/** Every piece of work on a phone, as a wall of covers: what to approve, what is ready, what is being made, what is live. */
export default function PhoneVideos({ covers, onUpload }: { covers: Record<string, string>; onUpload: () => void }) {
  const [params, setParams] = useSearchParams();
  const asked = params.get("show") as Show | null;
  const show: Show = asked && ["all", "approve", "ready", "making", "live"].includes(asked) ? asked : "all";
  const [items, setItems] = useState<Item[] | null>(null);
  const [max, setMax] = useState(20);
  const today = kampalaToday();
  useEffect(() => {
    everyRow<Item>((a, b) => supabase.from("content_items").select("id, ref_no, title, stage, planned_at, scheduled_post_at, shoot_at, posted_at, cancelled_at, client_review_state, platforms, residents(name, client_approves_content)").not("stage", "in", '("Idea","Rejected","Archived")').order("id").range(a, b))
      .then((l) => setItems(withPostDay(l).filter((i) => !i.cancelled_at || i.posted_at))).catch((e) => { toast.error((e as Error).message); setItems([]); });
  }, []);
  const order: Show[] = ["approve", "ready", "making", "live"];
  const all = useMemo(() => (items ?? []).filter(group).sort((a, b) => order.indexOf(group(a) as Show) - order.indexOf(group(b) as Show) || (group(a) === "live" ? (b.posted_at ?? "").localeCompare(a.posted_at ?? "") : (a.planned_at ?? "9").localeCompare(b.planned_at ?? "9"))), [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = (s: Show) => all.filter((i) => group(i) === s).length;
  const list = show === "all" ? all : all.filter((i) => group(i) === show);
  const tag = (i: Item): [string, StateTone] => {
    const g = group(i);
    if (g === "live") { const d = covers[i.id] ? daysLeft(i.posted_at) : null; return d !== null && d <= 7 ? [d ? `Deletes in ${d} ${d === 1 ? "day" : "days"}` : "Deletes tonight", "stop"] : ["Live", "lime"]; }
    if (i.client_review_state === "changes") return ["Client wants changes", "stop"];
    if (g === "approve") return i.residents?.client_approves_content && i.client_review_state !== "approved" ? ["Client approval", "violet"] : ["Team approval", "amber"];
    return g === "ready" ? ["Ready to post", "teal"] : ["Being made", "blue"];
  };
  if (!items) return <div className="grid grid-cols-2 gap-3" aria-busy="true">{[0, 1, 2, 3].map((x) => <div key={x} className="surface aspect-[4/5] animate-pulse rounded-xl" />)}</div>;
  return (
    <div>
      <PhoneChips<Show> label="Show" value={show} onChange={(v) => { setMax(20); setParams(v === "all" ? {} : { show: v }, { replace: true }); }} options={[{ value: "all", label: "All" }, { value: "approve", label: `To approve ${n("approve")}` }, { value: "ready", label: `Ready to post ${n("ready")}` }, { value: "making", label: `Being made ${n("making")}` }, { value: "live", label: "Live" }]} />
      <button type="button" onClick={onUpload} className="pane focus-ring my-2.5 flex min-h-[54px] w-full items-center gap-3 rounded-xl px-4 text-base font-bold text-signal"><Plus className="h-[22px] w-[22px]" strokeWidth={2.4} aria-hidden />Upload a finished video</button>
      {list.length ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4">
          {list.slice(0, max).map((i) => {
            const [t, tone] = tag(i), day = kampalaDayOf(i.planned_at);
            return (
              <li key={i.id}>
                <Link to={`/app/content/${i.ref_no}`} className="focus-ring block rounded-xl">
                  <span className="scene relative block aspect-[4/5] !rounded-xl bg-ink">
                    {covers[i.id] ? <video src={`${covers[i.id]}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden className="h-full w-full object-cover" /> : <Scene seed={i.id} className="h-full w-full !rounded-none !shadow-none" />}
                    <span className="absolute bottom-2.5 left-2.5"><StatusChip value={t} tone={tone} /></span>
                  </span>
                  <span className="mt-2 line-clamp-2 text-[15px] font-bold leading-tight text-ink">{i.title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{i.residents?.name ?? "Site 99"}</span>
                  <span className="block text-sm leading-snug text-ink-soft">{group(i) === "live" ? i.platforms?.join(", ") || "Posted" : day ? `Planned ${dayWords(day, today)}` : "No date yet"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <PhoneEmpty>{show === "approve" ? "Nothing is waiting for approval." : show === "ready" ? "Nothing is ready to post yet." : "Nothing here yet."}</PhoneEmpty>}
      {list.length > max && <button type="button" onClick={() => setMax((x) => x + 20)} className="tab-btn focus-ring mt-4 w-full">Show more ({list.length - max} left)</button>}
      <Link to="/app/content" className="tab-btn focus-ring mt-3 w-full">Open the content pipeline</Link>
    </div>
  );
}
