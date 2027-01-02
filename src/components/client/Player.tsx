import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { clock } from "@/lib/contentVideos";

export type Handle = { jump: (at: number) => void; pause: () => void };
/** The client's video: one big button, one bar, and a mark where each comment is. */
export default forwardRef<Handle, { src?: string; title: string; marks: number[]; onTime: (s: number) => void }>(function Player({ src, title, marks, onTime }, handle) {
  const v = useRef<HTMLVideoElement>(null), [on, setOn] = useState(false), [now, setNow] = useState(0), [len, setLen] = useState(0), [mute, setMute] = useState(false), [bad, setBad] = useState(false);
  const tick = (t: number) => { setNow(t); onTime(t); };
  useImperativeHandle(handle, () => ({ jump: (at) => { const p = v.current; if (!p) return; p.pause(); p.currentTime = at; tick(at); p.scrollIntoView({ behavior: "smooth", block: "center" }); }, pause: () => v.current?.pause() }));
  const toggle = () => { const p = v.current; if (!p) return; if (p.paused) void p.play().catch(() => undefined); else p.pause(); };
  const full = () => { const p = v.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null; if (p?.requestFullscreen) void p.requestFullscreen().catch(() => undefined); else p?.webkitEnterFullscreen?.(); };
  const small = "focus-ring grid h-11 w-10 place-items-center rounded-lg";
  return (
    <div className="relative h-[min(62vh,520px)] min-h-[372px] overflow-hidden rounded-[14px] bg-[#17171b] text-white md:h-[min(74vh,660px)]">
      <video ref={v} src={src ? `${src}#t=0.1` : undefined} playsInline preload="metadata" aria-label={title} onClick={toggle} className="absolute inset-0 h-full w-full object-contain" onPlay={() => setOn(true)} onPause={() => setOn(false)} onLoadedMetadata={(e) => { setLen(e.currentTarget.duration || 0); setBad(false); }} onTimeUpdate={(e) => tick(e.currentTarget.currentTime)} onError={() => src && setBad(true)} />
      {bad ? <p className="absolute inset-0 grid place-content-center px-8 text-center">This phone cannot play the video here. Download it to watch.</p>
        : !on && <button type="button" onClick={toggle} aria-label="Play" className="round focus-ring absolute left-1/2 top-[42%] grid h-[68px] w-[68px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#17171b]"><Play className="ml-1 h-7 w-7 fill-current" aria-hidden /></button>}
      <div className="absolute inset-x-0 bottom-0 bg-[#17171bcc] px-3.5 pb-1 pt-2.5">
        <div className="relative h-6"><input type="range" min={0} max={len || 1} step={0.1} value={Math.min(now, len || 1)} onChange={(e) => { if (v.current) v.current.currentTime = +e.target.value; tick(+e.target.value); }} aria-label="Move through the video" aria-valuetext={clock(now)} className="my-1 w-full accent-[#e5483c]" />
          {!!len && marks.map((m, i) => <span key={i} aria-hidden className="round pointer-events-none absolute top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-[#ffd24a]" style={{ left: `${(m / len) * 100}%` }} />)}</div>
        <div className="flex items-center text-[13px] font-bold"><button type="button" onClick={toggle} aria-label={on ? "Pause" : "Play"} className={`${small} -ml-2`}>{on ? <Pause className="h-5 w-5 fill-current" aria-hidden /> : <Play className="h-5 w-5 fill-current" aria-hidden />}</button><span className="num">{clock(now)} of {clock(len)}</span>
          <button type="button" onClick={() => { setMute(!mute); if (v.current) v.current.muted = !mute; }} aria-label={mute ? "Sound on" : "Sound off"} className={`${small} ml-auto`}>{mute ? <VolumeX className="h-5 w-5" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}</button><button type="button" onClick={full} aria-label="Full screen" className={`${small} -mr-2`}><Maximize className="h-5 w-5" aria-hidden /></button></div>
      </div>
    </div>
  );
});
