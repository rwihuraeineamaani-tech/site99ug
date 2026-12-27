import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { clock } from "@/lib/contentVideos";
import { cn } from "@/lib/utils";

export type Mark = { id: string; at: number; done: boolean; text: string };
export type PlayerHandle = { jump: (at: number) => void; pause: () => void };
const SPEEDS = [1, 1.5, 2, 0.5];

/** The video with its comments marked along the bar. Press a mark to go to that second. */
export default forwardRef<PlayerHandle, { src?: string; title: string; marks: Mark[]; onTime: (s: number) => void; onShape?: (tall: boolean) => void; onProblem?: () => void }>(function CutPlayer({ src, title, marks, onTime, onShape, onProblem }, handle) {
  const v = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false), [now, setNow] = useState(0), [len, setLen] = useState(0), [mute, setMute] = useState(false), [speed, setSpeed] = useState(0), [bad, setBad] = useState(false);
  const jump = (at: number) => { const p = v.current; if (!p) return; p.currentTime = at; p.pause(); setNow(at); onTime(at); };
  useImperativeHandle(handle, () => ({ jump: (at) => { jump(at); box.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, pause: () => v.current?.pause() }));
  const toggle = () => { const p = v.current; if (!p) return; if (p.paused) void p.play().catch(() => undefined); else p.pause(); };
  const full = () => { const p = v.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null; if (p?.requestFullscreen) void p.requestFullscreen().catch(() => undefined); else p?.webkitEnterFullscreen?.(); };
  const tick = (t: number) => { setNow(t); onTime(t); };
  const btn = "focus-ring grid h-11 w-10 shrink-0 place-items-center rounded-lg text-white hover:bg-white/10";
  return (
    <div ref={box} className="overflow-hidden rounded-xl bg-[#111114] text-white">
      <div className="relative">
        <video ref={v} src={src} playsInline preload="metadata" aria-label={title} onClick={toggle} className="mx-auto block max-h-[62vh] min-h-[220px] w-full bg-black object-contain"
          onPlay={() => setOn(true)} onPause={() => setOn(false)} onLoadedMetadata={(e) => { setLen(e.currentTarget.duration || 0); onShape?.(e.currentTarget.videoHeight > e.currentTarget.videoWidth); setBad(false); }} onTimeUpdate={(e) => tick(e.currentTarget.currentTime)} onSeeked={(e) => tick(e.currentTarget.currentTime)} onError={() => { if (src) { setBad(true); onProblem?.(); } }} />
        {!on && !bad && src && <button type="button" onClick={toggle} aria-label="Play" className="round focus-ring absolute inset-0 m-auto grid h-16 w-16 place-items-center rounded-full bg-black/55 text-white"><Play className="ml-1 h-7 w-7 fill-current" aria-hidden /></button>}
        {bad && <p className="absolute inset-0 grid place-content-center px-6 text-center text-[15px]">This browser cannot play the video. Download it to watch.</p>}
      </div>
      <div className="px-3 pb-2 pt-3">
        <div className="relative h-8">
          <input type="range" min={0} max={len || 1} step={0.1} value={Math.min(now, len || 1)} onChange={(e) => { const p = v.current; if (p) { p.currentTime = +e.target.value; tick(+e.target.value); } }} aria-label="Move through the video" aria-valuetext={clock(now)} className="cut-range absolute inset-x-0 top-2.5 w-full" style={{ ["--p" as string]: `${len ? (now / len) * 100 : 0}%` }} />
          {!!len && marks.map((m) => <button key={m.id} type="button" title={`${clock(m.at)} ${m.text}`} aria-label={`Comment at ${clock(m.at)}: ${m.text}`} onClick={() => jump(m.at)} className={cn("round absolute top-0 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-[#111114]", m.done ? "bg-white/50" : "bg-[#ffcf3a]")} style={{ left: `${Math.min(100, (m.at / len) * 100)}%` }} />)}
        </div>
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={toggle} aria-label={on ? "Pause" : "Play"} className={btn}>{on ? <Pause className="h-5 w-5 fill-current" aria-hidden /> : <Play className="h-5 w-5 fill-current" aria-hidden />}</button>
          <span className="num px-1 text-sm font-semibold">{clock(now)} / {clock(len)}</span>
          <button type="button" onClick={() => { const n = (speed + 1) % SPEEDS.length; setSpeed(n); if (v.current) v.current.playbackRate = SPEEDS[n]; }} aria-label={`Speed ${SPEEDS[speed]} times`} className={cn(btn, "num ml-auto w-12 text-sm font-bold")}>{SPEEDS[speed]}x</button>
          <button type="button" onClick={() => { setMute(!mute); if (v.current) v.current.muted = !mute; }} aria-label={mute ? "Sound on" : "Sound off"} className={btn}>{mute ? <VolumeX className="h-5 w-5" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}</button>
          <button type="button" onClick={full} aria-label="Full screen" className={btn}><Maximize className="h-5 w-5" aria-hidden /></button>
        </div>
      </div>
    </div>
  );
});
