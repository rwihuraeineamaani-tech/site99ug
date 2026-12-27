import { ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import mark from "@/assets/site99-mark.png";

/** Count a number up once, on first paint. Respects reduced motion. */
export function useCountUp(target: number, ms = 700) {
  const [n, setN] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setN(target);
      return;
    }
    if (done.current) {
      setN(target);
      return;
    }
    done.current = true;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

/** Kampala time, ticking every 30 seconds. */
export function useKampalaClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Kampala",
  }).format(now);
  const date = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Kampala",
  }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Kampala" }).format(now)
  );
  const greeting = hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return { time, date, greeting };
}

export type HeroFigure = { label: string; value: number | string; to?: string };

/** The one red hero card on the dashboard: greeting, what needs this person, quick actions. */
export function DeckHeader({
  name,
  titles,
  tagline,
  headline,
  actions,
  figures,
}: {
  name: string;
  titles: string[];
  tagline: string;
  /** Optional hand-written greeting; falls back to the plain time-of-day one. */
  headline?: string;
  actions?: ReactNode;
  /** Up to three counts shown inside the hero, each opening its page. */
  figures?: HeroFigure[];
}) {
  const { greeting, date } = useKampalaClock();
  const first = (name || "there").split(/[\s@]/)[0];

  return (
    <header className="hero-red rise mb-5 p-5 md:p-7">
      <img src={mark} alt="" aria-hidden className="hero-mark" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
            <span>{date}</span>
            {titles.map((t) => (
              <span key={t} className="hero-chip px-2 py-0.5">{t}</span>
            ))}
          </div>
          <h1 className="display text-2xl md:text-4xl">{headline || `${greeting}, ${first}.`}</h1>
          <p className="mt-2 max-w-2xl text-sm md:text-[15px]">{tagline}</p>
        </div>
        {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
      </div>
      {!!figures?.length && (
        <div className="relative mt-5 grid grid-cols-3 gap-2 md:max-w-xl">
          {figures.map((f) => {
            const inner = (
              <>
                <span className="num block text-2xl font-extrabold leading-none md:text-3xl">{typeof f.value === "number" ? f.value.toLocaleString() : f.value}</span>
                <span className="mt-1 block text-xs font-semibold leading-tight">{f.label}</span>
              </>
            );
            return f.to ? (
              <Link key={f.label} to={f.to} className="hero-chip focus-ring block min-h-[4.25rem] px-3 py-2.5">{inner}</Link>
            ) : (
              <div key={f.label} className="hero-chip min-h-[4.25rem] px-3 py-2.5">{inner}</div>
            );
          })}
        </div>
      )}
    </header>
  );
}


export function DeckStat({
  label,
  value,
  hint,
  to,
  tone = "default",
  delay = 0,
}: {
  label: string;
  value: number | string;
  hint?: string;
  to?: string;
  tone?: "default" | "signal" | "quiet";
  delay?: number;
}) {
  const numeric = typeof value === "number";
  const counted = useCountUp(numeric ? value : 0);
  const body = (
    <div
      className={cn(
        "surface card-lift rounded-2xl p-4 md:p-5 h-full relative overflow-hidden",
        tone === "signal" && "border-signal/45"
      )}
    >
      {tone === "signal" && (
        <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-signal to-transparent" />
      )}
      <div className="eyebrow text-ink-soft">{label}</div>
      <div
        className={cn(
          "display text-3xl md:text-4xl mt-2 num",
          tone === "signal" && "text-signal",
          tone === "quiet" && "text-ink-soft"
        )}
      >
        {numeric ? counted.toLocaleString() : value}
      </div>
      {hint && <div className="mt-1.5 text-xs text-ink-soft">{hint}</div>}
    </div>
  );
  return (
    <div className="rise" style={{ ["--d" as string]: `${delay}ms` }}>
      {to ? (
        <Link to={to} className="block h-full focus-ring rounded-2xl">
          {body}
        </Link>
      ) : (
        body
      )}
    </div>
  );
}

export function DeckPanel({
  index,
  title,
  hint,
  to,
  toLabel = "Open",
  empty,
  delay = 0,
  className,
  children,
}: {
  index?: string;
  title: string;
  hint?: string;
  to?: string;
  toLabel?: string;
  empty?: string;
  delay?: number;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={cn("rise mt-8", className)} style={{ ["--d" as string]: `${delay}ms` }}>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="display text-lg md:text-xl">{title}</h2>
        {hint && <span className="text-xs text-ink-soft">{hint}</span>}
        {to && (
          <Link to={to} className="ml-auto eyebrow text-signal focus-ring whitespace-nowrap">
            {toLabel} →
          </Link>
        )}
      </div>
      {children ?? <p className="surface rounded-2xl px-5 py-6 text-sm text-ink-soft">{empty ?? "Nothing here."}</p>}
    </section>
  );
}

export function DeckList({ children }: { children: ReactNode }) {
  return <ul className="surface rounded-2xl overflow-hidden divide-y divide-rule">{children}</ul>;
}

export default DeckHeader;

/* ------------------------------------------------------------------ *
 * Board layout: a slim figures strip and clickable work cards.
 * ------------------------------------------------------------------ */

export type StripFigure = {
  label: string;
  value: number | string;
  to?: string;
  tone?: "default" | "signal" | "quiet";
};

/** One line of small figures — replaces the old wall of big count tiles. */
export function DeckStrip({ figures }: { figures: StripFigure[] }) {
  return (
    <div className="rise surface rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-rule grid grid-cols-2 sm:grid-cols-4 overflow-hidden">
      {figures.map((f) => {
        const inner = (
          <div className="px-4 py-3">
            <div className="truncate text-xs font-semibold text-ink-soft">{f.label}</div>
            <div
              className={cn(
                "num text-xl md:text-2xl font-extrabold tracking-tight mt-0.5 tabular-nums",
                f.tone === "signal" && "text-signal",
                f.tone === "quiet" && "text-ink-soft"
              )}
            >
              {typeof f.value === "number" ? f.value.toLocaleString() : f.value}
            </div>
          </div>
        );
        return f.to ? (
          <Link key={f.label} to={f.to} className="focus-ring hover:bg-paper-sunken transition-colors">
            {inner}
          </Link>
        ) : (
          <div key={f.label}>{inner}</div>
        );
      })}
    </div>
  );
}

/** A column on the work board. */
export function DeckColumn({
  title,
  count,
  to,
  toLabel = "Open",
  empty = "Nothing here.",
  delay = 0,
  children,
}: {
  title: string;
  count?: number;
  to?: string;
  toLabel?: string;
  empty?: string;
  delay?: number;
  children?: ReactNode;
}) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section
      className="rise surface card-lift rounded-2xl flex flex-col min-h-[180px]"
      style={{ ["--d" as string]: `${delay}ms` }}
    >
      <div className="flex items-center gap-2 px-4 py-3 rule-b">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        {count !== undefined && count > 0 && (
          <span className="num rounded-md bg-signal/10 text-signal px-1.5 py-0.5 text-xs font-bold tabular-nums">
            {count}
          </span>
        )}
        {to && (
          <Link to={to} className="ml-auto text-xs font-semibold text-signal focus-ring whitespace-nowrap">
            {toLabel} →
          </Link>
        )}
      </div>
      <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-[420px]">
        {has ? children : <p className="px-2 py-6 text-center text-sm text-ink-soft">{empty}</p>}
      </div>
    </section>
  );
}

/** One clickable job on the board, with its own one-press action. */
export function DeckCard({
  to,
  eyebrow,
  title,
  note,
  tone = "default",
  action,
  right,
  below,
}: {
  to?: string;
  eyebrow?: string;
  title: string;
  note?: string;
  tone?: "default" | "signal" | "late";
  action?: { label: string; onClick: () => void; busy?: boolean };
  right?: ReactNode;
  /** Optional strip under the card body, e.g. a progress bar. */
  below?: ReactNode;
}) {
  const body = (
    <div
      className={cn(
        "tile relative overflow-hidden rounded-xl px-3.5 py-3 card-lift",
        tone === "signal" && "tile-signal",
        tone === "late" && "tile-late"
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <div
              className={cn("mb-1 text-xs font-semibold", tone === "late" ? "text-signal" : "text-ink-soft")}
            >
              {eyebrow}
            </div>
          )}
          <div className="text-sm font-semibold leading-snug truncate">{title}</div>
          {note && <div className="mt-0.5 text-xs text-ink-soft truncate">{note}</div>}
        </div>
        {right}
      </div>
      {below}
      {action && (
        <button
          type="button"
          disabled={action.busy}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            action.onClick();
          }}
          className="press mt-2.5 min-h-9 w-full rounded-lg border border-signal bg-signal px-2.5 py-1 text-xs font-semibold text-paper focus-ring disabled:opacity-50"
        >
          {action.label}
        </button>
      )}
    </div>
  );
  return to ? (
    <Link to={to} className="block focus-ring rounded-xl">
      {body}
    </Link>
  ) : (
    body
  );
}
