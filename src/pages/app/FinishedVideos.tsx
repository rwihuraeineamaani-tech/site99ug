import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PhoneVideos from "@/components/phone/PhoneVideos";
import { useIsMobile } from "@/hooks/use-mobile";
import { Cover } from "@/components/content/bits";
import { useCanAddPictures } from "@/hooks/useCanAddPictures";
import { typeShort, wayOf } from "@/lib/making";
import { Play, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import AppShell from "@/components/system/AppShell";
import Seo from "@/components/Seo";
import { Metric, PageHeader, StatusChip } from "@/components/system";
import { Button } from "@/components/ui/button";
import VideoPanel from "@/components/content/VideoPanel";
import { VIDEO_BUCKET, isStill, sizeLabel, slidesOf, type ContentVideo } from "@/lib/contentVideos";
import { STATE_LABEL, daysLeft, videoState, type VideoState } from "@/lib/videoLibrary";

type Item = { id: string; ref_no: number | null; title: string; content_type: string; stage: string; posted_at: string | null; client_review_state: string | null; residents: { name: string; client_approves_content: boolean | null } | null };
type Card = ContentVideo & { item: Item; state: VideoState; left: number | null };
const TABS = [["watch", "Watch"], ["soon", "Deleting soon"], ["gone", "Deleted files"], ["rules", "The rules"]] as const;
const GROUPS: [string, VideoState[]][] = [["Waiting for sign-off", ["signoff"]], ["With the client", ["client", "changes"]], ["Ready to post", ["ready"]], ["Still being made", ["editing"]], ["Posted", ["posted"]]];
const TONE: Partial<Record<VideoState, "amber" | "violet" | "lime" | "stop">> = { signoff: "amber", client: "violet", changes: "stop", ready: "lime", posted: "lime" };
const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" });

function VideoCard({ v, src }: { v: Card; src?: string }) {
  const to = `/app/content/${v.item.ref_no}`;
  return (
    <li>
      <Link to={to} className="focus-ring group block rounded-xl">
        <div className="card-lift relative aspect-[4/5] overflow-hidden rounded-xl bg-ink">
          <Cover id={v.item.id} src={src} className="h-full w-full !rounded-none" />
          {!isStill(v.path) && <span className="absolute inset-0 m-auto grid h-12 w-12 place-items-center rounded-full bg-black/55 text-white"><Play className="h-5 w-5" aria-hidden /></span>}
          <span className="num absolute right-2 top-2 rounded bg-black/75 px-2 py-1 text-xs font-bold text-white">{slidesOf(v).length > 1 ? `${slidesOf(v).length} slides` : sizeLabel(v.size_bytes)}</span>
          <span className="absolute bottom-2 left-2"><StatusChip value={v.left !== null ? (v.left ? `Deletes in ${v.left} ${v.left === 1 ? "day" : "days"}` : "Deletes tonight") : STATE_LABEL[v.state]} tone={v.left !== null && v.left <= 7 ? "stop" : TONE[v.state] ?? "neutral"} /></span>
        </div>
        <h3 className="mt-2 truncate text-[15px] font-bold group-hover:text-signal">{v.item.title}</h3>
        <p className="truncate text-sm text-ink-soft">{v.item.residents?.name ?? "Site 99"}, {typeShort(v.item.content_type).toLowerCase()}{v.version > 1 ? `, version ${v.version}` : ""}</p>
      </Link>
    </li>
  );
}

export default function FinishedVideos() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("watch");
  const [client, setClient] = useState("");
  const phone = useIsMobile(), pics = useCanAddPictures();
  const [params] = useSearchParams();
  const [adding, setAdding] = useState(params.get("upload") === "1");
  const [open, setOpen] = useState<Item[]>([]);
  const [pick, setPick] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("content_videos").select("*, item:content_items!inner(id, ref_no, title, content_type, stage, posted_at, client_review_state, residents(name, client_approves_content))").is("replaced_at", null).order("created_at", { ascending: false }).limit(300);
    if (error) { toast.error(error.message); setCards([]); return; }
    const list = ((data as unknown as (ContentVideo & { item: Item })[]) ?? []).map((v) => ({
      ...v,
      state: videoState(v, { stage: v.item.stage, posted_at: v.item.posted_at, client_review_state: v.item.client_review_state, client_approves: !!v.item.residents?.client_approves_content }),
      left: v.deleted_at ? null : daysLeft(v.item.posted_at),
    }));
    setCards(list);
    const paths = list.filter((v) => !v.deleted_at).map((v) => v.path);
    if (paths.length) {
      const { data: signed } = await supabase.storage.from(VIDEO_BUCKET).createSignedUrls(paths, 3 * 3600);
      setUrls(Object.fromEntries((signed ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path as string, s.signedUrl])));
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!adding) return;
    supabase.from("content_items").select("id, ref_no, title, content_type, stage, posted_at, client_review_state, residents(name, client_approves_content)").in("stage", ["Shooting", "Editing", "Review", "Handover"]).order("planned_at", { ascending: true }).limit(300)
      .then(({ data, error }) => { if (error) toast.error(error.message); setOpen((data as unknown as Item[]) ?? []); });
  }, [adding]);

  const all = useMemo(() => (cards ?? []).filter((c) => !client || c.item.residents?.name === client), [cards, client]);
  const clients = useMemo(() => [...new Set((cards ?? []).map((c) => c.item.residents?.name).filter(Boolean) as string[])].sort(), [cards]);
  const live = all.filter((c) => !c.deleted_at), gone = all.filter((c) => c.deleted_at), soon = live.filter((c) => c.left !== null).sort((a, b) => (a.left ?? 0) - (b.left ?? 0));
  const fits = open.filter((i) => pics || !wayOf(i.content_type).still);
  const chosen = open.find((i) => i.id === pick);
  const grid = (list: Card[]) => <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{list.map((v) => <VideoCard key={v.id} v={v} src={urls[v.path]} />)}</ul>;

  return (
    <AppShell eyebrow="Content">
      <Seo title="Finished work · Site 99" description="Every finished video and design, where it is and when it is deleted." path="/app/videos" noindex />
      <PageHeader className="max-md:hidden" eyebrow="Content" title={"Finished work."} lede="Upload the final version here. It is deleted 30 days after posting, so keep the original in Google Drive."
        actions={<Button className="min-h-11" onClick={() => setAdding((v) => !v)} aria-expanded={adding}><Upload className="h-4 w-4" aria-hidden /> Upload finished work</Button>} />
      {adding && (
        <section className="surface mb-5 p-4 md:p-5" aria-label="Upload finished work">
          <label className="block text-sm font-bold" htmlFor="which-post">Which post is it for?</label>
          <select id="which-post" className="field mt-2 min-h-12 w-full text-base" value={pick} onChange={(e) => { setPick(e.target.value); if (!e.target.value) load(); }}>
            <option value="">Choose the post</option>
            {fits.map((i) => <option key={i.id} value={i.id}>{i.residents?.name ? `${i.residents.name}: ` : ""}{i.title}, {typeShort(i.content_type).toLowerCase()}</option>)}
          </select>
          {!fits.length && <p className="mt-2 text-sm text-ink-soft">Posts show here once they are being made. Move one along in the Content pipeline first.</p>}
          {chosen && <VideoPanel key={chosen.id} itemId={chosen.id} title={chosen.title} postedAt={chosen.posted_at} still={wayOf(chosen.content_type).still} canUpload staff onHasVideo={(has) => { if (has && !cards?.some((c) => c.content_item_id === chosen.id)) load(); }} />}
        </section>
      )}
      {phone ? <PhoneVideos covers={Object.fromEntries(live.filter((c) => urls[c.path]).map((c) => [c.content_item_id, urls[c.path]]))} onUpload={() => { setAdding(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} /> : <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto p-0.5" role="tablist" aria-label="Finished work">
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`tab-btn focus-ring ${tab === k ? "hero-ink" : ""}`}>{l}</button>)}
        </div>
        {clients.length > 1 && <select aria-label="Client" className="field min-h-11 w-full text-sm sm:ml-auto sm:w-56" value={client} onChange={(e) => setClient(e.target.value)}><option value="">All clients</option>{clients.map((c) => <option key={c}>{c}</option>)}</select>}
      </div>
      {!cards ? <div className="surface h-64 animate-pulse" aria-busy="true" /> : tab === "watch" ? (
        <>
          <div className="mb-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Waiting for sign-off" value={live.filter((c) => c.state === "signoff").length} tone={live.some((c) => c.state === "signoff") ? "signal" : "default"} />
            <Metric label="With the client" value={live.filter((c) => c.state === "client" || c.state === "changes").length} />
            <Metric label="Ready to post" value={live.filter((c) => c.state === "ready").length} />
            <Metric label="Deleting this week" value={live.filter((c) => c.left !== null && c.left <= 7).length} />
          </div>
          {live.length ? GROUPS.map(([title, states]) => { const l = live.filter((c) => states.includes(c.state)); return l.length ? <section key={title} className="surface mb-3.5 p-4 md:p-5"><h2 className="mb-3 text-lg font-extrabold tracking-tight">{title}</h2>{grid(l)}</section> : null; })
            : <section className="surface p-6"><h2 className="text-lg font-extrabold tracking-tight">Nothing in the system yet</h2><p className="mt-1 text-[15px] text-ink-soft">Press Upload finished work and choose the post it is for. The client can then see it, comment and approve it.</p></section>}
        </>
      ) : tab === "soon" ? (
        <section className="surface p-4 md:p-5"><h2 className="mb-3 text-lg font-extrabold tracking-tight">Posted, and on their way out</h2>{soon.length ? grid(soon) : <p className="text-[15px] text-ink-soft">Nothing is waiting to be deleted. The 30 days start when a post is marked as posted.</p>}</section>
      ) : tab === "gone" ? (
        <section className="surface overflow-hidden !p-0">
          <h2 className="p-4 text-lg font-extrabold tracking-tight md:p-5">Deleted files</h2>
          {gone.length ? <ul className="divide-y divide-rule border-t border-rule">{gone.map((v) => <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-5"><div className="min-w-0 flex-1"><div className="truncate text-[15px] font-bold">{v.item.title}</div><div className="text-sm text-ink-soft">{v.item.residents?.name ?? "Site 99"}, deleted {day(v.deleted_at as string)}</div></div><Link to={`/app/content/${v.item.ref_no}`} className="tab-btn focus-ring">Open the post</Link></li>)}</ul> : <p className="border-t border-rule px-5 py-4 text-[15px] text-ink-soft">Nothing has been deleted yet.</p>}
        </section>
      ) : (
        <section className="surface p-5 md:p-6"><h2 className="text-lg font-extrabold tracking-tight">The rules</h2>
          <ul className="mt-3 max-w-prose list-disc space-y-2 pl-5 text-[15px]"><li>Keep the original in Google Drive. The system does not copy it there for you.</li><li>Videos: MP4 or MOV, up to 2 GB.</li>{pics && <li>Designs and photos: JPG, PNG, iPhone HEIC, WebP or PDF. A carousel takes up to 20, in order.</li>}<li>If the internet drops, the upload carries on when it is back. Keep the page open.</li><li>The client can see it, comment and download it until it is deleted. On a video, a comment lands on the exact second.</li><li>30 days after posting the file is deleted. The post, comments and numbers stay.</li></ul>
        </section>
      )}
      </>}
    </AppShell>
  );
}
