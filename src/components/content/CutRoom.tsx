import { Who } from "@/components/people/Who";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, Download, ExternalLink, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import Pictures from "@/components/content/Pictures";
import { useCanAddPictures } from "@/hooks/useCanAddPictures";
import { wayOf } from "@/lib/making";
import CutPlayer, { type PlayerHandle } from "@/components/content/CutPlayer";
import { StatusChip } from "@/components/system/StatusChip";
import { noteUse } from "@/lib/contentHistory";
import { addComment, clock, deleteDay, isStill, loadComments, loadVideos, saveFiles, sizeLabel, slidesOf, tickComment, videoLink, type ContentVideo, type VideoComment } from "@/lib/contentVideos";
import { driveFolder, drivePreview, readNotes, seconds, webLink, type Note } from "@/lib/studio";
import { UPLOADED, startUpload, useUploads } from "@/lib/uploads";
import { cn } from "@/lib/utils";

type Row = { key: string; at: number | null; body: string; by: string; byId?: string | null; client: boolean; done: boolean; old: number | null; tick: (() => Promise<void>) | null };
const niceDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Kampala" });

/**
 * The cut and everything said about it. An uploaded video plays here with comments on the exact second.
 * A Drive link plays here too when it can, and a cut sent directly still gets its comments, kept with the post.
 */
export default function CutRoom({ itemId, title, postedAt, driveUrl, sentDirect, remarks, nameOf, myName, canUpload: allowed, type, canNote, canTick, onRemarks, onChange }: {
  itemId: string; title: string; postedAt: string | null; driveUrl: string | null; sentDirect: boolean; remarks: string | null; nameOf: (id: string) => string; myName: string; canUpload: boolean; type: string; canNote: boolean; canTick: boolean;
  /** Changes the comments kept with the post. */
  onRemarks: (change: (list: Note[]) => Note[]) => Promise<void>; onChange: () => void;
}) {
  const way = wayOf(type), photo = way.still, pics = useCanAddPictures(), canUpload = allowed && (!photo || pics), slides = /carousel|photo/i.test(type);
  const [slide, setSlide] = useState(1);
  const [videos, setVideos] = useState<ContentVideo[] | null | undefined>(undefined);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [src, setSrc] = useState("");
  const [now, setNow] = useState(0);
  const [text, setText] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [tall, setTall] = useState(false);
  const player = useRef<PlayerHandle>(null), input = useRef<HTMLInputElement>(null);
  const up = useUploads().find((u) => u.itemId === itemId);
  const load = useCallback(async () => {
    try { const v = await loadVideos(itemId); setVideos(v); if (v) setComments(await loadComments(v.map((x) => x.id))); } catch (e) { setVideos((c) => c ?? []); toast.error((e as Error).message); }
  }, [itemId]);
  useEffect(() => { void load(); const done = (e: Event) => { if ((e as CustomEvent).detail === itemId) { void load(); onChange(); } }; addEventListener(UPLOADED, done); return () => removeEventListener(UPLOADED, done); }, [load, itemId, onChange]);
  const current = videos?.find((v) => !v.replaced_at) ?? null, watch = current && !current.deleted_at ? current : null;
  const flat = !!watch && isStill(watch.path), path = flat ? undefined : watch?.path;
  useEffect(() => { setSrc(""); if (path) videoLink(path).then(setSrc).catch((e) => toast.error((e as Error).message)); }, [path]);

  const version = useMemo(() => new Map((videos ?? []).map((v) => [v.id, v.version])), [videos]);
  const kept = useMemo(() => readNotes(remarks), [remarks]);
  const rows: Row[] = [
    ...comments.map((c): Row => ({ key: c.id, at: c.at_seconds, body: c.body, by: c.from_client ? "Client" : nameOf(c.author_id), byId: c.from_client ? null : c.author_id, client: c.from_client, done: !!c.done_at, old: c.video_id === current?.id ? null : version.get(c.video_id) ?? null, tick: canTick ? async () => { await tickComment(c.id, !c.done_at); setComments((l) => l.map((x) => (x.id === c.id ? { ...x, done_at: c.done_at ? null : new Date().toISOString() } : x))); onChange(); } : null })),
    ...kept.map((n, i): Row => ({ key: `n${i}`, at: n.at, body: n.body, by: n.by, client: false, done: n.done, old: null, tick: canTick ? () => onRemarks((l) => l.map((x, k) => (k === i && x.body === n.body ? { ...x, done: !x.done } : x))) : null })),
  ].sort((a, b) => Number(a.done) - Number(b.done) || (b.old ?? 1e9) - (a.old ?? 1e9) || (a.at ?? -1) - (b.at ?? -1));
  const left = rows.filter((r) => !r.done).length;
  const preview = !watch ? drivePreview(driveUrl) ?? driveFolder(driveUrl) : null, link = webLink(driveUrl), goes = deleteDay(postedAt);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim(), n = flat ? (slidesOf(watch as ContentVideo).length > 1 ? slide : 0) : photo && slides ? Number(time) || 0 : 0, on = n ? `Slide ${n}: ` : "";
    if (!body) return;
    const at = photo ? null : time.trim() ? seconds(time) : null;
    if (!watch && !photo && time.trim() && at === null) return toast.error("Write the time like 0:12.");
    setBusy(true);
    try {
      if (watch) { await addComment(watch.id, flat ? 0 : now, on + body); setComments(await loadComments((videos ?? []).map((v) => v.id))); onChange(); }
      else await onRemarks((l) => [...l, { at, body: on + body, by: myName, done: false }]);
      setText(""); setTime("");
    } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); }
  };
  const choose = (l?: FileList | null) => { const f = [...(l ?? [])]; if (f.length) startUpload(itemId, title, f, photo).catch((e) => toast.error((e as Error).message)); };
  const uploader = canUpload && videos !== null && (
    <>
      <input ref={input} type="file" multiple={slides} accept={photo ? "image/jpeg,image/png,image/webp,application/pdf,.heic,.heif" : "video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm"} className="sr-only" tabIndex={-1} aria-label={photo ? "Choose the pictures" : "Choose the video"} onChange={(e) => { choose(e.target.files); e.target.value = ""; }} />
      <button type="button" onClick={() => input.current?.click()} disabled={!!up && up.state !== "failed"} className="tab-btn focus-ring"><Upload className="h-4 w-4" aria-hidden />{up && up.state !== "failed" && up.state !== "done" ? `Uploading ${up.pct}%` : watch ? "Upload a new version" : slides ? "Upload the pictures" : photo ? "Upload the design" : "Upload the video"}</button>
    </>
  );

  return (
    <section aria-label={`The ${way.noun}`} className={cn("grid grid-cols-1 gap-4", watch && !flat && tall && "lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:[&>*:first-child]:row-span-2")}>
      {flat && watch ? <Pictures paths={slidesOf(watch)} title={title} onSlide={setSlide} /> : watch ? <CutPlayer ref={player} src={src || undefined} title={title} marks={rows.filter((r) => r.at !== null && !r.key.startsWith("n") && r.old === null).map((r) => ({ id: r.key, at: r.at as number, done: r.done, text: r.body }))} onTime={setNow} onShape={setTall} />
        : preview ? <iframe src={preview} title={title} allow="autoplay; fullscreen" allowFullScreen className={cn("aspect-[4/5] max-h-[66vh] w-full rounded-xl border-0 md:aspect-video", driveFolder(driveUrl) ? "bg-white" : "bg-black")} />
        : (
          <div onDragOver={(e) => canUpload && e.preventDefault()} onDrop={(e) => { if (!canUpload) return; e.preventDefault(); choose(e.dataTransfer.files); }} className="pane grid min-h-[210px] place-content-center justify-items-center rounded-xl px-6 py-8 text-center">
            <span className="key grid h-14 w-14 place-items-center rounded-xl">{sentDirect && !link ? <Send className="h-6 w-6" aria-hidden /> : <Upload className="h-6 w-6" aria-hidden />}</span>
            <h3 className="mt-3 text-lg font-extrabold tracking-tight">{current?.deleted_at ? `The ${photo ? "file" : "video"} was deleted` : link ? `The ${way.noun} ${way.key === "photos" ? "are" : "is"} on another site` : sentDirect ? "This was sent directly" : photo ? "Nothing to look at yet" : "No cut yet"}</h3>
            <p className="mt-1 max-w-sm text-[15px] text-ink-soft">{current?.deleted_at ? `It was deleted on ${niceDate(new Date(current.deleted_at))}. The original is in Google Drive.` : link ? "It cannot play here. Open the link, then write your comments below." : sentDirect ? (photo ? "Look at it where it was sent, then write your comments below." : "Watch it where it was sent, then write your comments below. Upload it here to comment on the exact second.") : photo ? (canUpload ? `Upload ${slides ? "the pictures in order" : "the design"}, or press Send for review to paste a link.` : "Press Send for review to paste a link, or say it was sent directly.") : canUpload ? "Upload the video, or press Send for review to paste a link." : "It shows here as soon as the editor sends it."}</p>
          </div>
        )}
      <div className="flex flex-wrap items-center gap-2">
        {uploader}
        {watch && <button type="button" onClick={() => void saveFiles(watch, title).then(() => noteUse(itemId, "file_saved")).catch((e) => toast.error((e as Error).message))} className="tab-btn focus-ring"><Download className="h-4 w-4" aria-hidden />Download</button>}
        {link && <a href={link} target="_blank" rel="noopener noreferrer" className="tab-btn focus-ring"><ExternalLink className="h-4 w-4" aria-hidden />{/drive\.google/.test(link) ? "Open in Drive" : "Open the link"}</a>}
        {watch && <span className="text-sm text-ink-soft">{[`Version ${watch.version}`, sizeLabel(watch.size_bytes), goes ? `deleted on ${niceDate(goes)}` : null].filter(Boolean).join(", ")}</span>}
      </div>

      <div className="surface overflow-hidden !p-0">
        <div className="flex items-baseline justify-between gap-3 px-4 pt-4 md:px-5"><h2 className="text-lg font-extrabold tracking-tight">Comments</h2><span className={cn("text-sm font-semibold", left ? "text-signal" : "text-ink-soft")}>{left ? `${left} to fix` : rows.length ? "All done" : ""}</span></div>
        {rows.length ? (
          <ul className="mt-1 divide-y divide-rule px-4 md:px-5">
            {rows.map((r) => (
              <li key={r.key} className="flex items-start gap-3 py-3">
                {r.at !== null && r.old === null && watch && !flat && !r.key.startsWith("n") ? <button type="button" onClick={() => player.current?.jump(r.at as number)} aria-label={`Go to ${clock(r.at)}`} className="focus-ring num mt-0.5 min-h-9 shrink-0 rounded-md bg-signal/10 px-2.5 text-sm font-bold text-signal">{clock(r.at)}</button> : r.at !== null && !photo ? <span className="num mt-0.5 shrink-0 rounded-md bg-paper-sunken px-2.5 py-1.5 text-sm font-bold text-ink-soft">{clock(r.at)}</span> : null}
                <div className="min-w-0 flex-1"><p className={cn("whitespace-pre-wrap break-words text-base leading-snug", r.done && "text-ink-soft line-through")}>{r.body}</p><p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">{r.client ? <StatusChip value="Client" tone="violet" /> : <Who id={r.byId} name={r.by} />}{r.old !== null && <span>on version {r.old}</span>}</p></div>
                {r.tick && <button type="button" onClick={() => r.tick?.().catch((e) => toast.error((e as Error).message))} aria-pressed={r.done} aria-label={r.done ? `Not done: ${r.body}` : `Mark as done: ${r.body}`} className={cn("focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-lg border", r.done ? "hero-ink border-transparent" : "border-rule-strong text-ink-faint")}><Check className="h-5 w-5" aria-hidden /></button>}
              </li>
            ))}
          </ul>
        ) : <p className="px-4 pb-1 pt-1 text-[15px] text-ink-soft md:px-5">Nothing yet.{canNote ? " Say what should change, one thing at a time." : ""}</p>}
        {canNote && (
          <form onSubmit={add} className="mt-2 flex flex-wrap items-end gap-2 border-t border-rule p-3 md:px-5">
            {flat && watch ? slidesOf(watch).length > 1 && <span className="num inline-flex min-h-12 items-center rounded-lg bg-paper-sunken px-3 text-sm font-bold">Slide {slide}</span> : photo ? slides && <input value={time} onChange={(e) => setTime(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Slide" aria-label="Slide number, if there is one" className="field num min-h-12 !w-[4.8rem] shrink-0 text-center text-base" /> : watch ? <span className="num inline-flex min-h-12 items-center gap-1.5 rounded-lg bg-paper-sunken px-3 text-sm font-bold"><Clock className="h-4 w-4" aria-hidden />{clock(now)}</span> : <input value={time} onChange={(e) => setTime(e.target.value)} inputMode="text" placeholder="0:12" aria-label="Time in the video, if there is one" className="field num min-h-12 !w-[4.8rem] shrink-0 text-center text-base" />}
            <textarea rows={1} value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} onFocus={() => player.current?.pause()} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="Add a comment" aria-label="Comment" className="field min-h-12 min-w-0 flex-1 basis-40 resize-none py-3 text-base [field-sizing:content]" />
            <button type="submit" disabled={busy || !text.trim()} className="hero-ink focus-ring min-h-12 rounded-lg px-5 text-base font-bold disabled:opacity-40">Add</button>
          </form>
        )}
      </div>
    </section>
  );
}
