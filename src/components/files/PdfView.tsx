import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import worker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

/* Some web hosts send .mjs files under the wrong type, which browsers refuse to run. Naming the type here avoids that. */
let ready: Promise<void> | null = null;
const prepare = () => (ready ??= fetch(worker).then((r) => { if (!r.ok) throw new Error("reader"); return r.blob(); }).then((b) => { GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([b], { type: "text/javascript" })); }).catch((e) => { ready = null; throw e; }));

/** One page, drawn only when it comes near the screen, and cleared again when it is far away. */
function Page({ pdf, n, width, shape }: { pdf: PDFDocumentProxy; n: number; width: number; shape: number }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [near, setNear] = useState(n < 3), [ratio, setRatio] = useState(shape);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "1200px 0px" }); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    if (!near) { c.width = c.height = 0; return; }
    let off = false, stop: (() => void) | undefined;
    void (async () => {
      const page = await pdf.getPage(n); if (off) return;
      const base = page.getViewport({ scale: 1 }); setRatio(base.height / base.width);
      const dense = Math.min(window.devicePixelRatio || 1, 2), scale = Math.min((width / base.width) * dense, 4096 / Math.max(base.width, base.height)), view = page.getViewport({ scale });
      c.width = Math.floor(view.width); c.height = Math.floor(view.height);
      const ctx = c.getContext("2d"); if (!ctx) return;
      const job = page.render({ canvasContext: ctx, viewport: view }); stop = () => job.cancel();
      await job.promise;
    })().catch(() => undefined);
    return () => { off = true; stop?.(); };
  }, [near, pdf, n, width]);
  return <div ref={box} data-page={n} className="mx-auto bg-white shadow-md" style={{ width, height: Math.round(width * ratio) }}><canvas ref={canvas} role="img" aria-label={`Page ${n}`} className="block h-full w-full" /></div>;
}

export default function PdfView({ blob, zoom, room, onFail, onNote }: { blob: Blob; zoom: number; room: number; onFail: (m: string) => void; onNote: (t: string) => void }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null), [shape, setShape] = useState(1.414);
  useEffect(() => {
    let off = false, task: ReturnType<typeof getDocument> | undefined;
    void (async () => {
      const data = new Uint8Array(await blob.arrayBuffer());
      await prepare(); if (off) return;
      task = getDocument({ data, isEvalSupported: false });
      const d = await task.promise, first = (await d.getPage(1)).getViewport({ scale: 1 });
      if (off) return;
      setShape(first.height / first.width); setPdf(d); onNote(d.numPages === 1 ? "1 page" : `${d.numPages} pages`);
    })().catch((e: Error) => { if (!off) onFail(e.message === "reader" || e.name === "TypeError" ? "The PDF reader did not load. Check your internet and open it again." : e.name === "PasswordException" ? "This PDF has a password. Download it to open it." : "This PDF is damaged and could not be shown. Try downloading it."); });
    return () => { off = true; void task?.destroy(); };
  }, [blob]); // eslint-disable-line react-hooks/exhaustive-deps
  const width = Math.round(Math.min(room - 24, 900) * zoom);
  return pdf && room ? <div className="grid w-max min-w-full gap-3 p-3">{Array.from({ length: pdf.numPages }, (_, i) => <Page key={i} pdf={pdf} n={i + 1} width={width} shape={shape} />)}</div> : <p className="p-6 text-[15px]">Opening</p>;
}
