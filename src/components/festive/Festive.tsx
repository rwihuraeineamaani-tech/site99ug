import { FestiveGifts } from "./Gifts";
import { useEffect, useRef, useState } from "react";
import { Snowflake } from "lucide-react";

/** Festive season runs 25 Nov to 6 Jan. */
export function isFestiveSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 10 && day >= 25) || m === 11 || (m === 0 && day <= 6);
}

const KEY = "site99:festive-snow";
const reduceMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let w = 0, h = 0, raf = 0, base = 0, frames = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // Snow settles on top of the phone bottom navigation bar, not across it.
    const navTop = () => {
      const n = document.querySelector('nav[aria-label="Quick navigation"]') as HTMLElement | null;
      const r = n?.getBoundingClientRect();
      return r && r.height > 0 ? r.top : innerHeight;
    };
    const resize = () => { w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); base = navTop(); };
    resize(); addEventListener("resize", resize);
    const n = Math.min(34, Math.max(12, Math.round(innerWidth / 30)));
    const flakes = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 0.6 + Math.random() * 1.5,
      s: 0.25 + Math.random() * 0.7, d: Math.random() * Math.PI * 2,
    }));
    // settled snow along the bottom
    const cols = 80; const pile = new Array(cols).fill(0); const maxPile = 5;
    const tick = () => {
      if (++frames % 20 === 0) base = navTop();
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (const f of flakes) {
        f.y += f.s * (0.6 + f.r / 3); f.d += 0.01; f.x += Math.sin(f.d) * 0.45;
        const col = Math.max(0, Math.min(cols - 1, Math.floor((f.x / w) * cols)));
        if (f.y > base - pile[col]) {
          if (pile[col] < maxPile && f.r > 1.6) pile[col] += 0.05;
          f.y = -5; f.x = Math.random() * w;
        }
        ctx.globalAlpha = 0.35 + f.r / 8;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.92;
      ctx.beginPath(); ctx.moveTo(0, base);
      for (let i = 0; i < cols; i++) {
        const a = (pile[Math.max(0, i - 1)] + pile[i] + pile[Math.min(cols - 1, i + 1)]) / 3;
        ctx.lineTo((i / (cols - 1)) * w, base - a);
      }
      ctx.lineTo(w, base); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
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
  const toggle = () => setOn((cur) => { const v = !cur; localStorage.setItem(KEY, v ? "on" : "off"); return v; });
  // The phone menu in the signed-in system switches the snow from here, since nothing floats over controls there.
  useEffect(() => {
    const flip = () => toggle();
    addEventListener("site99:festive-snow", flip);
    return () => removeEventListener("site99:festive-snow", flip);
  }, []);
  if (!season) return null;
  return (
    <>
      {active && <Snow />}
      <FestiveGifts />
      <button
        onClick={toggle}
        aria-label={on ? "Stop the snow" : "Let it snow"}
        title={on ? "Stop the snow" : "Let it snow"}
        className="festive-toggle fixed left-4 z-[62] flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/80 text-foreground shadow-lg backdrop-blur transition hover:scale-110"
      >
        <Snowflake className={`h-5 w-5 ${on ? "animate-[spin_6s_linear_infinite]" : "opacity-50"}`} />
      </button>
    </>
  );
}
