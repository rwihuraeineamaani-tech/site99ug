import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Download, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import FileMark from "@/components/files/FileMark";
import { isHeic, readable } from "@/lib/heic";
import { kindName, kindOf, onShowFile, saveBlob, sizeName, type ViewDoc } from "@/lib/files";

export { saveBlob, type ViewDoc };
/* Each reader is only downloaded the first time somebody opens that kind of file. */
const PdfView = lazy(() => import("@/components/files/PdfView")), WordView = lazy(() => import("@/components/files/WordView")), SheetView = lazy(() => import("@/components/files/SheetView"));

class Guard extends Component<{ onFail: (m: string) => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { this.props.onFail("The reader did not load. Check your internet and open it again, or download the file."); }
  render() { return this.state.bad ? null : this.props.children; }
}
const cant = (n: string) => (/\.doc$/i.test(n) ? "This is the old Word format from before 2007, which cannot be shown here. Download it, or save it again as .docx." : /\.pptx?$/i.test(n) ? "PowerPoint files cannot be shown here yet. Download it, or send it as a PDF." : "This kind of file cannot be shown here. Download it to open it.");
const loading = <p className="p-6 text-[15px]">Opening</p>;

function Words({ blob, zoom }: { blob: Blob; zoom: number }) {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => { void blob.slice(0, 5e5).text().then(setT); }, [blob]);
  return t === null ? loading : <pre className="whitespace-pre-wrap break-words p-5 font-sans text-ink" style={{ fontSize: 15 * zoom }}>{t}</pre>;
}

/** Shows a PDF, Word, Excel, photo, video, sound or text file inside the app. */
export default function DocViewer({ doc, onClose }: { doc: ViewDoc | null; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null), [url, setUrl] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [note, setNote] = useState(""), [zoom, setZoom] = useState(1), [room, setRoom] = useState(0);
  const watch = useRef<ResizeObserver>();
  const box = (el: HTMLDivElement | null) => { watch.current?.disconnect(); if (!el) return; const read = () => setRoom(el.clientWidth); watch.current = new ResizeObserver(read); watch.current.observe(el); read(); };
  const boxRef = useRef(box);
  useEffect(() => {
    setBlob(null); setUrl(null); setErr(null); setNote(""); setZoom(1);
    if (!doc) return;
    let u: string | null = null, off = false;
    void (async () => {
      const got = await doc.load(); if (off) return;
      setBlob(got);
      const kind = kindOf(doc.filename, got.type);
      if (!["image", "video", "audio"].includes(kind)) return;
      const show = isHeic({ name: doc.filename, type: got.type }) ? await readable(new File([got], doc.filename, { type: got.type })) : got;
      if (off) return;
      u = URL.createObjectURL(show); setUrl(u);
    })().catch((e: Error) => { if (!off) setErr(e?.message || "This file could not be opened."); });
    return () => { off = true; if (u) URL.revokeObjectURL(u); };
  }, [doc]);
  const name = doc?.filename ?? "", kind = kindOf(name, blob?.type), zooms = !err && ["pdf", "word", "sheet", "image", "text"].includes(kind);
  const step = (d: number) => setZoom((z) => Math.round(Math.min(4, Math.max(0.5, z + d)) * 100) / 100);
  const tool = "focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink disabled:opacity-40";
  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[100dvh] max-h-[100dvh] w-full max-w-5xl flex-col gap-0 overflow-hidden !bg-paper-raised !p-0 max-sm:!rounded-none sm:h-[92vh]">
        <header className="flex shrink-0 items-center gap-3 border-b border-rule py-2.5 pl-3 pr-12 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:pl-4">
          <FileMark name={name} type={blob?.type} />
          <div className="min-w-0 flex-1"><DialogTitle className="truncate text-base font-extrabold leading-tight">{doc?.title}</DialogTitle><DialogDescription className="truncate text-sm">{[kindName(name, blob?.type), blob && sizeName(blob.size), note].filter(Boolean).join(", ")}</DialogDescription></div>
        </header>
        <div ref={boxRef.current} className="min-h-0 flex-1 overflow-auto overscroll-contain bg-paper-sunken">
          {err ? <div role="alert" className="grid h-full place-content-center gap-4 p-6 text-center"><p className="max-w-sm text-[15px]">{err}</p></div> : !blob ? loading : (
            <Guard key={name} onFail={setErr}><Suspense fallback={loading}>
              {kind === "pdf" ? <PdfView blob={blob} zoom={zoom} room={room} onFail={setErr} onNote={setNote} />
                : kind === "word" ? <WordView blob={blob} zoom={zoom} room={room} onFail={setErr} />
                : kind === "sheet" ? <SheetView blob={blob} name={name} zoom={zoom} onFail={setErr} onNote={setNote} />
                : kind === "text" ? <Words blob={blob} zoom={zoom} />
                : kind === "other" ? <div className="grid h-full place-content-center p-6 text-center"><p className="max-w-sm text-[15px]">{cant(name)}</p></div>
                : !url ? loading
                : kind === "image" ? <div className="grid min-h-full w-max min-w-full place-items-center"><img src={url} alt={doc?.title ?? ""} onError={() => setErr("This picture could not be shown. Download it to open it.")} style={{ width: zoom === 1 ? undefined : room * zoom, maxWidth: zoom === 1 ? room : "none" }} className="block h-auto" /></div>
                : kind === "video" ? <video src={url} controls playsInline className="mx-auto h-full max-w-full" />
                : <div className="grid h-full place-items-center p-6"><audio src={url} controls className="w-full max-w-md" /></div>}
            </Suspense></Guard>)}
        </div>
        <footer className="flex shrink-0 items-center gap-1 border-t border-rule px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-3">
          {zooms && <><button type="button" aria-label="Smaller" disabled={!blob || zoom <= 0.5} onClick={() => step(-0.25)} className={tool}><ZoomOut className="h-5 w-5" aria-hidden /></button><button type="button" onClick={() => setZoom(1)} aria-label="Back to normal size" className="num focus-ring min-h-11 min-w-14 rounded-lg text-sm font-bold">{Math.round(zoom * 100)}%</button><button type="button" aria-label="Bigger" disabled={!blob || zoom >= 4} onClick={() => step(0.25)} className={tool}><ZoomIn className="h-5 w-5" aria-hidden /></button></>}
          <button type="button" disabled={!blob} onClick={() => blob && saveBlob(blob, name)} className="ctl ctl-solid focus-ring ml-auto inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-bold disabled:opacity-50"><Download className="h-5 w-5" aria-hidden />Download</button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

/** The one viewer the whole app uses. */
export function FileHost() {
  const [doc, setDoc] = useState<ViewDoc | null>(null);
  useEffect(() => { onShowFile(setDoc); return () => onShowFile(null); }, []);
  return <DocViewer doc={doc} onClose={() => setDoc(null)} />;
}
