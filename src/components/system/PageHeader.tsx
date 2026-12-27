import { ReactNode } from "react";
import { cn } from "@/lib/utils";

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
  return (
    <header className={cn("rise mb-5 flex flex-col items-stretch gap-4 sm:mb-7 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow eyebrow-dot mb-1.5 text-signal">{eyebrow}</div>}
        <h1 className="display break-words text-[1.7rem] md:text-[42px] md:leading-[1.05]">{title}</h1>
        {lede && <p className="mt-2 max-w-2xl text-sm text-ink-soft md:text-[15px]">{lede}</p>}
      </div>
      {actions && <div className="no-scrollbar flex max-w-full items-center gap-2 overflow-x-auto pb-1 sm:shrink-0 sm:pb-0">{actions}</div>}
    </header>
  );
}

export function SectionHeading({
  index,
  title,
  hint,
  className,
}: {
  index?: string;
  title: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-baseline gap-3", className)}>
      {index && <span className="num text-xs font-semibold text-ink-faint">{index}</span>}
      <h2 className="display text-lg md:text-xl">{title}</h2>
      {hint && <span className="ml-auto text-xs text-ink-soft">{hint}</span>}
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
    <div className="surface rise rounded-xl p-4 md:p-5">
      <div className="eyebrow text-ink-soft">{label}</div>
      <div
        className={cn(
          "display text-2xl md:text-3xl mt-2 num",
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
