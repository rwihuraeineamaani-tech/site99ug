import { useEffect, useRef, useState } from "react";
import { Snowflake } from "lucide-react";

/** Festive season runs 25 Nov to 6 Jan (Kampala calendar). */
export function isFestiveSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 10 && day >= 25) || m === 11 || (m === 0 && day <= 6);
}

const KEY = "site99:festive-snow";

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let w = 0, h = 0, raf = 0;
    const resize = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
    resize(); addEventListener("resize", resize);
    const n = Math.min(90, Math.round(innerWidth / 14));
    const flakes = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.6,
      s: 0.4 + Math.random() * 1.1, d: Math.random() * Math.PI * 2,
    }));
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.shadowColor = "rgba(160,190,255,0.6)"; ctx.shadowBlur = 4;
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.5;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] mix-blend-screen" />;
}

function Lights() {
  const colors = ["festive-red", "festive-gold", "festive-green", "festive-blue"];
  return (
    <div aria-hidden className="festive-lights pointer-events-none fixed inset-x-0 top-0 z-[61] flex h-4 justify-around overflow-hidden">
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} className={`festive-bulb ${colors[i % 4]}`} style={{ animationDelay: `${(i % 4) * 0.4}s` }} />
      ))}
    </div>
  );
}

export function FestiveLayer() {
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== "off");
  const [reduce] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (!isFestiveSeason()) return null;
  const toggle = () => { const v = !on; setOn(v); localStorage.setItem(KEY, v ? "on" : "off"); };
  return (
    <>
      <Lights />
      {on && !reduce && <Snow />}
      <button
        onClick={toggle}
        aria-label={on ? "Stop the snow" : "Let it snow"}
        title={on ? "Stop the snow" : "Let it snow"}
        className="fixed bottom-4 left-4 z-[62] flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/80 text-foreground shadow-lg backdrop-blur transition hover:scale-110"
      >
        <Snowflake className={`h-5 w-5 ${on ? "animate-[spin_6s_linear_infinite]" : "opacity-50"}`} />
      </button>
    </>
  );
}
