import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";

/** Links in someone else's file may only go to a web page, an email or a place in the same file. */
export function safeLinks(root: ParentNode) {
  root.querySelectorAll("a[href]").forEach((a) => { const h = a.getAttribute("href") ?? ""; if (/^(https?:|mailto:)/i.test(h)) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); } else if (!h.startsWith("#")) a.removeAttribute("href"); });
  root.querySelectorAll("script, iframe, object, embed").forEach((x) => x.remove());
}

/** A Word file, page by page. It sits in its own box so its styles never touch the app. */
export default function WordView({ blob, zoom, room, onFail }: { blob: Blob; zoom: number; room: number; onFail: (m: string) => void }) {
  const host = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement | null>(null), [wide, setWide] = useState(0);
  useEffect(() => {
    let off = false;
    void (async () => {
      const body = document.createElement("div"), style = document.createElement("div");
      await renderAsync(blob, body, style, { className: "doc", inWrapper: false, renderAltChunks: false, renderComments: false, renderChanges: false, useBase64URL: true });
      if (off || !host.current) return;
      safeLinks(body);
      const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: "open" }), own = document.createElement("style");
      own.textContent = "section.doc{background:#fff;color:#000;margin:0 auto 12px;box-shadow:0 1px 6px rgba(0,0,0,.25);box-sizing:border-box}img{max-width:100%}";
      root.replaceChildren(style, own, body); inner.current = body;
      setWide(Math.max(320, ...[...body.querySelectorAll<HTMLElement>("section.doc")].map((s) => s.offsetWidth)));
    })().catch(() => { if (!off) onFail("This Word file could not be shown. Download it to open it in Word."); });
    return () => { off = true; };
  }, [blob]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const b = inner.current; if (b && wide && room) { b.style.width = `${wide}px`; b.style.margin = "0 auto"; b.style.setProperty("zoom", String((Math.min(room - 24, wide) / wide) * zoom)); } }, [wide, room, zoom]);
  return <div className="w-max min-w-full p-3">{!wide && <p className="p-3 text-[15px]">Opening</p>}<div ref={host} /></div>;
}
