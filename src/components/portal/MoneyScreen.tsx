import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * A client's money stays shut until they press the button. Then it fills the screen.
 * What is inside is not even loaded before that, and it is gone again when they close it.
 */
export default function MoneyScreen({ label, title, note, children, quiet = false, full = false }: { label: string; title: string; note: string; children: () => ReactNode; quiet?: boolean; /** The button fills its card on a phone. */ full?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("focus-ring inline-flex min-h-[50px] items-center justify-center rounded-[10px] px-5 text-[16px] font-extrabold", quiet ? "bg-[#ececf0] text-[#17171b]" : "bg-[#c62a20] text-white", full && "max-md:w-full")}>{label}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[100dvh] max-h-[100dvh] !w-screen !max-w-none flex-col gap-0 overflow-hidden !rounded-none !border-0 !bg-[#f3f3f5] !p-0 !shadow-none sm:!max-w-none [&>button:last-child]:hidden">
          <header className="flex shrink-0 items-center gap-3 px-[18px] pb-3 pt-[calc(18px+env(safe-area-inset-top))] md:px-9 md:pt-8">
            <div className="min-w-0 flex-1"><DialogTitle className="text-[20px] font-extrabold leading-[1.15] tracking-[-0.02em] md:text-[32px]">{title}</DialogTitle><DialogDescription className="mt-0.5 truncate text-[13px] text-[#5d6070] md:text-[15px]">{note}</DialogDescription></div>
            <DialogClose aria-label="Close" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-white"><X className="h-6 w-6" strokeWidth={2.5} aria-hidden /></DialogClose>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-1 text-[15px] leading-[1.4] md:px-9"><div className="mx-auto max-w-[1100px]">{open && children()}</div></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
