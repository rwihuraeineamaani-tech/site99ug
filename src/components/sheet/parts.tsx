import { useEffect, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const Btn = ({ icon: I, label, run, off, on }: { icon: LucideIcon; label: string; run: () => void; off?: boolean; on?: boolean }) => (
  <button type="button" onClick={run} disabled={off} aria-pressed={on} className={cn("focus-ring flex min-w-16 flex-col items-center gap-1 rounded-md px-2.5 py-2 text-xs font-semibold text-ink hover:bg-paper-sunken disabled:opacity-40", on && "bg-paper-sunken text-signal")}><I className="h-4 w-4" aria-hidden />{label}</button>
);
export const Group = ({ name: n, children }: { name: string; children: ReactNode }) => <div className="border-r border-rule px-2 pb-1 pt-1.5"><div className="flex">{children}</div><div className="text-center text-[11px] text-ink-soft">{n}</div></div>;

/** The sheet covers the app, and the browser hides its own bars where it can. Esc or the back button leaves it. */
export function useFullScreen(full: boolean, onFull: (v: boolean) => void) {
  useEffect(() => {
    if (!full) return;
    const root = document.documentElement, was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.requestFullscreen?.().catch(() => undefined);
    const busy = () => !!document.querySelector(`[role="dialog"], [data-cell-editor]`);
    let typing = 0; // Esc in a cell closes the cell, not the sheet, even when the browser drops its own full screen.
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key !== "Escape") return; if (busy()) typing = Date.now(); else onFull(false); };
    let entered = false;
    const change = () => { if (document.fullscreenElement) entered = true; else if (entered) { entered = false; if (!busy() && Date.now() - typing > 800) onFull(false); } };
    const back = () => onFull(false);
    history.pushState({ ...history.state, full: true }, "");
    addEventListener("keydown", esc, true); addEventListener("popstate", back); document.addEventListener("fullscreenchange", change);
    return () => {
      document.body.style.overflow = was;
      removeEventListener("keydown", esc, true); removeEventListener("popstate", back); document.removeEventListener("fullscreenchange", change);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, [full, onFull]);
}
