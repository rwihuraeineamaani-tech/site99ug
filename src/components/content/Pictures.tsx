import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { VIDEO_BUCKET } from "@/lib/contentVideos";
import { cn } from "@/lib/utils";

/** A poster, a story or the slides of a carousel. Swipe, use the arrows or press a small picture. */
export default function Pictures({ paths, title, onSlide }: { paths: string[]; title: string; onSlide?: (n: number) => void }) {
  const [urls, setUrls] = useState<Record<string, string>>({}), [bad, setBad] = useState(false), [at, setAt] = useState(0), strip = useRef<HTMLDivElement>(null), key = paths.join("|");
  useEffect(() => {
    let off = false; setAt(0); setBad(false);
    supabase.storage.from(VIDEO_BUCKET).createSignedUrls(key.split("|"), 3 * 3600).then(({ data, error }) => { if (off) return; if (error) return setBad(true); setUrls(Object.fromEntries((data ?? []).filter((x) => x.path && x.signedUrl).map((x) => [x.path as string, x.signedUrl]))); });
    return () => { off = true; };
  }, [key]);
  useEffect(() => { onSlide?.(at + 1); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (n: number) => { const s = strip.current; if (s) s.scrollTo({ left: n * s.clientWidth, behavior: "smooth" }); };
  const arrow = "round focus-ring absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white disabled:hidden max-md:hidden";
  return (
    <div className="grid grid-cols-1 gap-2">
      <div className="relative overflow-hidden rounded-xl bg-[#101013]">
        <div ref={strip} onScroll={(e) => { const s = e.currentTarget; setAt(Math.round(s.scrollLeft / Math.max(1, s.clientWidth))); }} tabIndex={0} aria-label={title} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
          {paths.map((p, i) => <div key={p} className="grid h-[min(66vh,560px)] w-full shrink-0 snap-center place-items-center">{/\.pdf$/i.test(p) ? (urls[p] ? <iframe src={urls[p]} title={title} className="h-full w-full border-0 bg-white" /> : null) : urls[p] ? <img src={urls[p]} alt={paths.length > 1 ? `${title}, slide ${i + 1}` : title} className="max-h-[min(66vh,560px)] max-w-full object-contain" /> : <span className="text-[15px] text-white">{bad ? "This picture did not load." : "Loading"}</span>}</div>)}
        </div>
        {paths.length > 1 && <><button type="button" aria-label="Previous slide" disabled={!at} onClick={() => go(at - 1)} className={cn(arrow, "left-3")}><ChevronLeft className="h-6 w-6" aria-hidden /></button><button type="button" aria-label="Next slide" disabled={at >= paths.length - 1} onClick={() => go(at + 1)} className={cn(arrow, "right-3")}><ChevronRight className="h-6 w-6" aria-hidden /></button><span className="num absolute right-3 top-3 rounded-md bg-black/70 px-2 py-1 text-sm font-bold text-white">{at + 1} of {paths.length}</span></>}
      </div>
      {paths.length > 1 && <div className="no-scrollbar flex gap-2 overflow-x-auto p-0.5">{paths.map((p, i) => <button key={p} type="button" aria-label={`Slide ${i + 1}`} aria-pressed={i === at} onClick={() => go(i)} className={cn("focus-ring h-14 w-12 shrink-0 overflow-hidden rounded-md bg-paper-sunken", i === at && "ring-2 ring-signal")}>{urls[p] && !/\.pdf$/i.test(p) && <img src={urls[p]} alt="" className="h-full w-full object-cover" />}</button>)}</div>}
    </div>
  );
}
