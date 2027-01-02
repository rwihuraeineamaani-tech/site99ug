import { useState, type ReactNode } from "react";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/**
 * A client's money stays shut until they press the button. Then it fills the screen.
 * What is inside is not even loaded before that, and it is gone again when they close it.
 */
export default function MoneyScreen({ label, title, note, children, quiet = false }: { label: string; title: string; note: string; children: () => ReactNode; quiet?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant={quiet ? "outline" : "default"} className="min-h-11 gap-2" onClick={() => setOpen(true)}><Wallet className="h-4 w-4" aria-hidden /> {label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[100dvh] max-h-[100dvh] !w-screen !max-w-none flex-col gap-0 overflow-hidden !rounded-none border-0 !bg-paper !p-0 sm:!max-w-none [&>button]:grid [&>button]:h-11 [&>button]:w-11 [&>button]:place-items-center">
          <header className="shrink-0 border-b border-rule bg-paper-raised px-4 pb-3 pr-14 pt-[calc(0.875rem+env(safe-area-inset-top))] md:px-8">
            <DialogTitle className="text-xl font-extrabold tracking-tight">{title}</DialogTitle>
            <DialogDescription className="text-sm text-ink-soft">{note}</DialogDescription>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 md:px-8">
            <div className="mx-auto max-w-5xl">{open && children()}</div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
