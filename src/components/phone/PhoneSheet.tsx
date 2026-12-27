import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** A form or a choice that slides up from the bottom of the phone. */
export default function PhoneSheet({ title, sub, open, onClose, children }: { title: string; sub?: string; open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-xl border-0 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] [&>button]:hidden">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <SheetTitle className="text-xl font-extrabold tracking-tight text-ink">{title}</SheetTitle>
            <SheetDescription className="text-sm text-ink-soft">{sub ?? ""}</SheetDescription>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="round focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-paper-sunken">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}
