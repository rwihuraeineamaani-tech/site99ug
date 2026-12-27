import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Building blocks for the phone screens. They only lay things out; every page keeps its own data and rules. */
export const ugx = (n: number) => Math.round(n).toLocaleString("en-UG");

export function PhoneHero({ label, value, facts, children }: { label: string; value: string; facts?: { label: string; value: string }[]; children?: ReactNode }) {
  return (
    <section className="hero-ink p-5">
      <p className="text-sm">{label}</p>
      <p className="display num mt-1 break-words text-3xl">{value}</p>
      {!!facts?.length && (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-sm opacity-80">{f.label}</dt>
              <dd className="num text-base font-bold">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
    </section>
  );
}

export function PhoneChips<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("focus-ring min-h-11 shrink-0 rounded-lg px-4 text-sm font-bold", value === o.value ? "hero-ink" : "bg-paper-sunken text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PhoneHeading({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-2 mt-6 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-extrabold tracking-tight text-ink">{children}</h2>
      {hint && <span className="text-sm text-ink-soft">{hint}</span>}
    </div>
  );
}

export const PhoneList = ({ children }: { children: ReactNode }) => <ul className="surface divide-y divide-rule px-4">{children}</ul>;

export function PhoneRow({ title, sub, value, tag, late, onClick }: { title: string; sub?: string; value?: string; tag?: ReactNode; late?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="focus-ring flex min-h-16 w-full items-center gap-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-ink">{title}</span>
          {sub && <span className={cn("mt-0.5 block text-sm leading-snug", late ? "text-signal" : "text-ink-soft")}>{sub}</span>}
          {tag && <span className="mt-1.5 block">{tag}</span>}
        </span>
        {value && <span className="num shrink-0 text-base font-bold text-ink">{value}</span>}
        <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden />
      </button>
    </li>
  );
}

const TONE = { late: "bg-signal/10 text-signal", warn: "tag-warn", ok: "tag-ok", quiet: "bg-paper-sunken text-ink-soft" };
export const PhoneTag = ({ tone = "quiet", children }: { tone?: keyof typeof TONE; children: ReactNode }) => (
  <span className={cn("inline-block rounded-md px-2 py-1 text-sm font-semibold leading-none", TONE[tone])}>{children}</span>
);

export function PhoneButton({ look = "plain", className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { look?: "plain" | "ink" | "red" | "soft" }) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 text-base font-bold disabled:opacity-50",
        look === "ink" && "hero-ink",
        look === "red" && "btn-red bg-signal text-paper",
        look === "soft" && "bg-paper-sunken text-ink",
        look === "plain" && "border border-rule-strong bg-paper-raised text-ink",
        className,
      )}
    />
  );
}

export const PhoneEmpty = ({ children }: { children: ReactNode }) => <p className="surface p-6 text-center text-base text-ink-soft">{children}</p>;
