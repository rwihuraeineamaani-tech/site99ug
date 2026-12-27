import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useShellTitle } from "./shellTitle";

export function PageHeader({
  eyebrow,
  title,
  lede,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
  className?: string;
}) {
  const named = useShellTitle(title);
  return (
    <header className={cn("page-head rise mb-4 flex flex-col items-stretch gap-3 sm:mb-7 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <div className={cn("eyebrow eyebrow-dot mb-1.5 text-signal", named && "max-md:hidden")}>{eyebrow}</div>}
        <h1 className={cn("display break-words text-[1.7rem] md:text-[42px] md:leading-[1.05]", named && "max-md:hidden")}>{title}</h1>
        {lede && <p className="page-lede mt-2 max-w-2xl text-sm text-ink-soft md:text-[15px]">{lede}</p>}
      </div>
      {actions && <div className="page-acts no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto pb-1 sm:shrink-0 sm:pb-0">{actions}</div>}
    </header>
  );
}

export function SectionHeading({
  title,
  hint,
  className,
}: {
  /** Kept so older pages compile; the design has no running numbers. */
  index?: string;
  title: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-0.5", className)}>
      <h2 className="display text-lg md:text-xl">{title}</h2>
      {hint && <span className="text-[13px] text-ink-soft sm:ml-auto">{hint}</span>}
    </div>
  );
}

export function Metric({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "signal";
}) {
  return (
    <div className={cn("surface stat rise min-w-0 rounded-xl p-4 md:p-5", tone === "signal" && "!border-signal/50")}>
      <div className="text-sm font-semibold text-ink-soft">{label}</div>
      <div
        className={cn(
          "display num mt-1.5 break-words text-xl md:text-[28px]",
          String(value).length > 9 && "stat-long",
          tone === "signal" && "text-signal"
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-ink-soft">{hint}</div>}
    </div>
  );
}

export default PageHeader;
