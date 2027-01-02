import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PortalCard({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("surface rounded-2xl p-5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {hint && <div className="text-xs text-ink-faint">{hint}</div>}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function PortalEmpty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-hairline p-6 text-center text-sm text-ink-soft">{children}</div>;
}
