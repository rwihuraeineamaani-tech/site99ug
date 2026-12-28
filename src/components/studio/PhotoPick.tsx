import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { savePhoto } from "@/lib/studioPhotos";
import { cn } from "@/lib/utils";

/** Takes or chooses one picture, makes it small, and stores it. */
export default function PhotoPick({ folder, id, has, onDone, className }: { folder: "talent" | "kit"; id: string; has: boolean; onDone: (path: string) => Promise<void> | void; className?: string }) {
  const ref = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false);
  return <>
    <input ref={ref} type="file" accept="image/*,.heic,.heif" className="sr-only" tabIndex={-1} aria-hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setBusy(true); try { await onDone(await savePhoto(folder, id, file)); } catch (x) { toast.error((x as Error).message); } finally { setBusy(false); } }} />
    <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={cn("focus-ring inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-[15px] font-bold", className)}><Camera className="h-5 w-5" aria-hidden />{busy ? "Saving" : has ? "Change photo" : "Add a photo"}</button>
  </>;
}
