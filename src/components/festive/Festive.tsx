import { useEffect, useMemo, useRef, useState } from "react";
import { Snowflake } from "lucide-react";

/** Festive season runs 25 Nov to 6 Jan. */
export function isFestiveSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 10 && day >= 25) || m === 11 || (m === 0 && day <= 6);
}

const KEY = "site99:festive-snow";
const reduceMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Small Santa hat placed on a logo. Parent must be `relative`. */
export function SantaHat({ className = "" }: { className?: string }) {
  if (!isFestiveSeason()) return null;
  return (
    <svg aria-hidden viewBox="0 0 64 52" className={`festive-hat pointer-events-none absolute ${className}`}>
      <defs>
        <linearGradient id="hatRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8333f" /><stop offset="1" stopColor="#9e1020" />
        </linearGradient>
      </defs>
      <path d="M8 40 C14 18 30 4 50 8 C56 10 58 18 56 26 C52 20 46 18 42 22 C46 28 50 34 54 40 Z" fill="url(#hatRed)" />
      <rect x="4" y="36" width="54" height="12" rx="6" fill="#fbfbfb" />
      <circle cx="56" cy="28" r="6" fill="#fbfbfb" />
    </svg>
  );
}

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const resize = () => { w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); addEventListener("resize", resize);
    const n = Math.min(110, Math.round(innerWidth / 12));
    const flakes = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.8,
      s: 0.3 + Math.random() * 1, d: Math.random() * Math.PI * 2,
    }));
    // settled snow along the bottom
    const cols = 80; const pile = new Array(cols).fill(0); const maxPile = 14;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (const f of flakes) {
        f.y += f.s * (0.6 + f.r / 3); f.d += 0.01; f.x += Math.sin(f.d) * 0.45;
        const col = Math.max(0, Math.min(cols - 1, Math.floor((f.x / w) * cols)));
        if (f.y > h - pile[col]) {
          if (pile[col] < maxPile && f.r > 2) pile[col] += 0.12;
          f.y = -5; f.x = Math.random() * w;
        }
        ctx.globalAlpha = 0.5 + f.r / 6;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.92;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let i = 0; i < cols; i++) {
        const a = (pile[Math.max(0, i - 1)] + pile[i] + pile[Math.min(cols - 1, i + 1)]) / 3;
        ctx.lineTo((i / (cols - 1)) * w, h - a);
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}

const BULB = ["#ff3b3b", "#ffc53d", "#2fd16a", "#3da9ff", "#fff2cf"];

/** SVG strand: drooping wire with glass bulbs, each twinkling on its own rhythm. */
function Lights() {
  const [width, setWidth] = useState(() => innerWidth);
  useEffect(() => { const r = () => setWidth(innerWidth); addEventListener("resize", r); return () => removeEventListener("resize", r); }, []);
  const span = width < 640 ? 70 : 90;
  const sag = 16;
  const { path, bulbs } = useMemo(() => {
    const segs = Math.max(4, Math.round(width / span));
    const seg = width / segs;
    let d = `M0 2`;
    const b: { x: number; y: number; rot: number; color: string; delay: number; dur: number }[] = [];
    for (let i = 0; i < segs; i++) {
      const x0 = i * seg, x1 = x0 + seg;
      d += ` Q${x0 + seg / 2} ${2 + sag * 2} ${x1} 2`;
      for (const t of [0.3, 0.7]) {
        // point on quadratic: y = 2 + 2*sag*2*t*(1-t)
        const x = x0 + seg * t, y = 2 + 4 * sag * t * (1 - t);
        const slope = 4 * sag * (1 - 2 * t) / seg;
        b.push({ x, y, rot: Math.atan(slope) * 57 + (Math.random() * 14 - 7), color: BULB[b.length % BULB.length],
          delay: Math.random() * 4, dur: 2.4 + Math.random() * 3 });
      }
    }
    return { path: d, bulbs: b };
  }, [width, span]);
  return (
    <svg aria-hidden width={width} height={56} className="festive-strand pointer-events-none fixed left-0 top-0 z-[61]" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id="glassShine" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="0.35" stopColor="#fff" stopOpacity="0.15" /><stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
        <linearGradient id="capMetal" x1="0" x2="1">
          <stop offset="0" stopColor="#5b5f55" /><stop offset="0.5" stopColor="#c9cbbf" /><stop offset="1" stopColor="#4a4d45" />
        </linearGradient>
      </defs>
      <path d={path} fill="none" stroke="#1d2a1d" strokeWidth="2.2" strokeLinecap="round" />
      <path d={path} fill="none" stroke="#3b4d38" strokeWidth="0.8" transform="translate(0 -0.6)" />
      {bulbs.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.rot})`}>
          <g className="festive-sway" style={{ animationDelay: `${-b.delay}s`, animationDuration: `${b.dur + 2}s` }}>
            <circle cx="0" cy="17" r="15" fill={b.color} className="festive-halo" style={{ animationDelay: `${-b.delay}s`, animationDuration: `${b.dur}s` }} />
            <rect x="-3.2" y="0" width="6.4" height="6" rx="1" fill="url(#capMetal)" />
            <g className="festive-glow" style={{ animationDelay: `${-b.delay}s`, animationDuration: `${b.dur}s` }}>
              <path d="M-4.6 5.5 C-7.5 11 -6.5 21 0 24 C6.5 21 7.5 11 4.6 5.5 Z" fill={b.color} />
              <path d="M-4.6 5.5 C-7.5 11 -6.5 21 0 24 C6.5 21 7.5 11 4.6 5.5 Z" fill="url(#glassShine)" />
            </g>
          </g>
        </g>
      ))}
    </svg>
  );
}

/** Sparkle and snowflake burst on every tap or click. */
function useClickBurst(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const glyphs = ["❄", "✦", "✧", "❅", "★"];
    const colors = ["#ffd24d", "#ffffff", "#ff4d5a", "#3ee07a", "#9fd3ff"];
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest("button, a, [role=button], [role=tab], [role=menuitem], input[type=submit], summary, label")) return;
      const host = document.createElement("div");
      host.className = "festive-burst";
      host.style.left = `${e.clientX}px`; host.style.top = `${e.clientY}px`;
      const ring = document.createElement("span"); ring.className = "festive-ring"; host.appendChild(ring);
      const n = 12;
      for (let i = 0; i < n; i++) {
        const s = document.createElement("span");
        const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
        const dist = 26 + Math.random() * 34;
        s.textContent = glyphs[i % glyphs.length];
        s.style.setProperty("--dx", `${Math.cos(a) * dist}px`);
        s.style.setProperty("--dy", `${Math.sin(a) * dist + 14}px`);
        s.style.color = colors[i % colors.length];
        s.style.fontSize = `${9 + Math.random() * 9}px`;
        host.appendChild(s);
      }
      document.body.appendChild(host);
      setTimeout(() => host.remove(), 800);
    };
    addEventListener("pointerdown", onDown, { passive: true });
    return () => removeEventListener("pointerdown", onDown);
  }, [enabled]);
}

export function FestiveLayer() {
  const season = isFestiveSeason();
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== "off");
  const [reduce] = useState(reduceMotion);
  const active = season && on && !reduce;
  useClickBurst(active);
  useEffect(() => {
    document.documentElement.classList.toggle("festive-on", active);
    document.documentElement.classList.toggle("festive-season", season);
  }, [active, season]);
  if (!season) return null;
  const toggle = () => { const v = !on; setOn(v); localStorage.setItem(KEY, v ? "on" : "off"); };
  return (
    <>
      <Lights />
      {active && <Snow />}
      <button
        onClick={toggle}
        aria-label={on ? "Stop the snow" : "Let it snow"}
        title={on ? "Stop the snow" : "Let it snow"}
        className="festive-toggle fixed bottom-4 left-4 z-[62] flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/80 text-foreground shadow-lg backdrop-blur transition hover:scale-110"
      >
        <Snowflake className={`h-5 w-5 ${on ? "animate-[spin_6s_linear_infinite]" : "opacity-50"}`} />
      </button>
    </>
  );
}
