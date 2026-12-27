import type { ReactNode } from "react";
import Scene from "@/components/phone/Scene";
import { Avatar } from "@/components/system/MyAvatar";
import type { Person } from "@/hooks/useStudio";
import { typeShort } from "@/lib/making";
import { cn } from "@/lib/utils";

const PICTURE = /\.(jpe?g|png|webp)(\?|$)/i;
/** The picture itself, the first frame of the video, or a drawn cover until there is one. */
export const Cover = ({ id, src, className }: { id: string; src?: string; className?: string }) => src && PICTURE.test(src) ? <img src={src} alt="" loading="lazy" className={cn("shrink-0 rounded-lg bg-paper-sunken object-cover", className)} /> : src && !/\.pdf(\?|$)/i.test(src)
  ? <video src={`${src}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden className={cn("shrink-0 rounded-lg bg-black object-cover", className)} />
  : <Scene seed={id} className={cn("rounded-lg", className)} />;

/** The team as small faces, each person once. */
export function Faces({ people, max = 3, size = "h-7 w-7 text-[11px]" }: { people: (Person | null)[]; max?: number; size?: string }) {
  const list = [...new Map(people.filter((p): p is Person => !!p).map((p) => [p.id, p])).values()];
  if (!list.length) return null;
  return <span role="img" aria-label={`Team: ${list.map((p) => p.name).join(", ")}`} className="flex shrink-0 -space-x-1.5">{list.slice(0, max).map((p) => <Avatar key={p.id} name={p.name} photo={p.photo} className={cn("ring-2 ring-paper-raised", size)} />)}{list.length > max && <span className={cn("round grid place-items-center rounded-full bg-paper-sunken font-bold text-ink-soft ring-2 ring-paper-raised", size)}>+{list.length - max}</span>}</span>;
}
export const kindWord = typeShort;

export const Box = ({ title, hint, children, className, id }: { title: string; hint?: ReactNode; children: ReactNode; className?: string; id?: string }) => (
  <section id={id} className={cn("surface p-4 md:p-5", className)}><div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="text-lg font-extrabold tracking-tight">{title}</h2>{hint && <span className="text-right text-sm text-ink-soft">{hint}</span>}</div>{children}</section>
);
export const Label = ({ text, children, hint, className }: { text: string; children: ReactNode; hint?: string; className?: string }) => <label className={cn("block text-sm font-semibold text-ink-soft", className)}>{text}{children}{hint && <span className="mt-1 block font-normal">{hint}</span>}</label>;
export const big = "focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-base font-bold disabled:opacity-45";
export const red = cn(big, "btn-red bg-signal !text-white"), ink = cn(big, "hero-ink"), soft = cn(big, "ctl");
