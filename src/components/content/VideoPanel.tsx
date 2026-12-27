import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VIDEO_BUCKET, addComment, checkVideo, clock, deleteDay, loadComments, loadVideos, saveVideo, sizeLabel, tickComment, videoLink, type ContentVideo, type VideoComment } from "@/lib/contentVideos";
import { uploadPieces } from "@/lib/videoUpload";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kampala" });

/** The finished video: upload it, watch it, comment at an exact second, download it before it is deleted. */
export default function VideoPanel({ itemId, title, postedAt, canUpload = false, staff = false, onHasVideo }: { itemId: string; title: string; postedAt?: string | null; canUpload?: boolean; staff?: boolean; onHasVideo?: (has: boolean) => void }) {
  const [videos, setVideos] = useState<ContentVideo[] | null | undefined>(undefined);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [src, setSrc] = useState("");
  const [now, setNow] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState<{ pct: number; waiting: boolean; name: string } | null>(null);
  const player = useRef<HTMLVideoElement>(null), input = useRef<HTMLInputElement>(null), stop = useRef<AbortController | null>(null);
  const tell = useRef(onHasVideo);
  tell.current = onHasVideo;
  const current = videos?.find((v) => !v.replaced_at) ?? null;
  const watchable = current && !current.deleted_at;

  const load = useCallback(async () => {
    try {
      const v = await loadVideos(itemId);
      setVideos(v);
      tell.current?.(!!v?.some((x) => !x.replaced_at && !x.deleted_at));
      if (v) setComments(await loadComments(v.map((x) => x.id)));
    } catch (e) {
      setVideos((cur) => cur ?? []);
      toast.error((e as Error).message);
    }
  }, [itemId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    setSrc("");
    if (watchable && current) videoLink(current.path).then(setSrc).catch((e) => toast.error((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, watchable]);
  useEffect(() => () => stop.current?.abort(), []);
  const sending = !!up;
  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [sending]);

  // Not switched on in the database yet: show nothing, so the Drive link carries on as before.
  if (videos === null || videos === undefined) return null;
  if (!videos.length && !canUpload) return null;

  const send = async (f: File) => {
    const ok = checkVideo(f);
    if ("problem" in ok) return toast.error(ok.problem);
    const path = `${itemId}/${crypto.randomUUID()}.${f.name.split(".").pop()?.toLowerCase()}`;
    stop.current = new AbortController();
    setUp({ pct: 0, waiting: false, name: f.name });
    try {
      await uploadPieces({ file: f, bucket: VIDEO_BUCKET, path, type: ok.type, signal: stop.current.signal, onProgress: (a, b) => setUp((u) => u && { ...u, pct: Math.round((a / b) * 100) }), onWaiting: (waiting) => setUp((u) => u && { ...u, waiting }) });
      await saveVideo({ content_item_id: itemId, path, file_name: f.name.slice(0, 200), size_bytes: f.size });
      toast.success("Video uploaded.");
      await load();
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    } finally {
      setUp(null);
    }
  };
  const comment = async () => {
    if (!current || !text.trim()) return;
    setBusy(true);
    try {
      await addComment(current.id, now, text.trim());
      setText("");
      setComments(await loadComments(videos.map((x) => x.id)));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const tick = async (c: VideoComment) => {
    try {
      await tickComment(c.id, !c.done_at);
      setComments((l) => l.map((x) => (x.id === c.id ? { ...x, done_at: c.done_at ? null : new Date().toISOString() } : x)));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const jump = (at: number) => {
    const p = player.current;
    if (!p) return;
    p.currentTime = at;
    p.pause();
    p.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const goes = deleteDay(postedAt);
  const version = new Map(videos.map((v) => [v.id, v.version]));
  const mine = [...comments].sort((a, b) => (version.get(b.video_id) ?? 0) - (version.get(a.video_id) ?? 0) || a.at_seconds - b.at_seconds);
  const left = mine.filter((c) => !c.done_at).length;

  return (
    <section aria-label="Finished video" className="mt-3 md:rounded-xl md:border md:border-rule md:bg-paper-raised md:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold text-ink">Finished video{current ? `, version ${current.version}` : ""}</h3>
        {current && <span className="text-sm text-ink-soft">{sizeLabel(current.size_bytes)}</span>}
      </div>

      {watchable && (
        <>
          <video ref={player} src={src || undefined} controls playsInline preload="metadata" className="mt-3 max-h-[70vh] w-full rounded-lg bg-black" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} onSeeked={(e) => setNow(e.currentTarget.currentTime)} aria-label={title} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-soft">{goes ? `Download it before ${day(goes)}. It is deleted then.` : "It is deleted 30 days after it is posted."}</p>
            <Button size="sm" variant="outline" className="min-h-11" onClick={() => videoLink(current.path, current.file_name).then((u) => { location.href = u; }).catch((e) => toast.error((e as Error).message))}>
              <Download className="h-4 w-4" aria-hidden /> Download
            </Button>
          </div>
          <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); comment(); }}>
            <input className="field min-h-12 flex-1 text-base" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} onFocus={() => player.current?.pause()} aria-label={`Comment at ${clock(now)}`} placeholder={`What should change at ${clock(now)}?`} />
            <Button type="submit" className="min-h-12" disabled={busy || !text.trim()}>Comment at {clock(now)}</Button>
          </form>
        </>
      )}
      {current?.deleted_at && <p className="mt-2 text-sm text-ink-soft">This video was deleted on {day(new Date(current.deleted_at))}. The original is in Google Drive.</p>}

      {!!mine.length && (
        <>
          <p className="mt-4 text-sm font-semibold text-ink-soft">{left ? `${left} still to fix` : "Every comment is done"}</p>
          <ul className="mt-1 divide-y divide-rule">
            {mine.map((c) => (
              <li key={c.id} className="flex items-start gap-3 py-3">
                {c.video_id === current?.id && watchable ? (
                  <button type="button" onClick={() => jump(c.at_seconds)} aria-label={`Go to ${clock(c.at_seconds)}`} className="focus-ring num min-h-11 shrink-0 rounded-md bg-signal/10 px-3 text-sm font-bold text-signal">{clock(c.at_seconds)}</button>
                ) : (
                  <span className="num shrink-0 rounded-md bg-paper-sunken px-3 py-2 text-sm text-ink-soft">{clock(c.at_seconds)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className={cn("break-words text-base text-ink", c.done_at && "text-ink-soft line-through")}>{c.body}</p>
                  <p className="text-sm text-ink-soft">{c.from_client ? "Client" : "Site 99"}{c.video_id !== current?.id ? `, on version ${version.get(c.video_id)}` : ""}{c.done_at ? ", done" : ""}</p>
                </div>
                {staff && <button type="button" onClick={() => tick(c)} aria-pressed={!!c.done_at} aria-label={`Mark done: ${c.body}`} className={cn("focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg border", c.done_at ? "hero-ink border-transparent" : "border-rule-strong text-ink-soft")}><Check className="h-5 w-5" aria-hidden /></button>}
              </li>
            ))}
          </ul>
        </>
      )}

      {canUpload && (
        <div className="mt-3">
          <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm" className="hidden" aria-label="Choose the finished video" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} />
          {up ? (
            <div role="status">
              <div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{up.waiting ? "Waiting for the internet. It carries on by itself." : `Uploading ${up.name}`}</span><span className="num font-bold">{up.pct}%</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-sunken"><div className="h-full rounded-full bg-signal transition-[width]" style={{ width: `${up.pct}%` }} /></div>
              <button type="button" className="focus-ring mt-2 min-h-11 text-sm font-semibold text-signal" onClick={() => stop.current?.abort()}>Stop the upload</button>
            </div>
          ) : (
            <Button type="button" variant={current ? "outline" : "default"} className="min-h-12 w-full" onClick={() => input.current?.click()}><Upload className="h-4 w-4" aria-hidden /> {current ? "Upload a new version" : "Upload the finished video"}</Button>
          )}
          <p className="mt-2 text-sm text-ink-soft">MP4 or MOV, up to 2 GB. Keep the original in Google Drive.</p>
        </div>
      )}
    </section>
  );
}
