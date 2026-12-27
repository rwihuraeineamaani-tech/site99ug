import { Link } from "react-router-dom";
import { Check, Upload as Up, X } from "lucide-react";
import { stopUpload, useUploads } from "@/lib/uploads";

/** Shows a video going up, on whatever page you are. */
export default function UploadPill() {
  const list = useUploads();
  if (!list.length) return null;
  return (
    <div aria-live="polite" className="fixed inset-x-3 bottom-[calc(6.4rem+env(safe-area-inset-bottom))] z-[44] mx-auto grid max-w-sm gap-2 md:bottom-5 md:left-auto md:right-5 md:mx-0">
      {list.map((u) => (
        <div key={u.itemId} className="glass flex items-center gap-3 rounded-xl py-2 pl-3 pr-1.5">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white ${u.state === "failed" ? "bg-signal" : "hero-ink"}`}>{u.state === "done" ? <Check className="h-5 w-5" aria-hidden /> : <Up className="h-5 w-5" aria-hidden />}</span>
          <Link to={`/app/content/${u.itemId}`} className="focus-ring min-w-0 flex-1 rounded-md">
            <span className="block truncate text-[15px] font-bold leading-snug text-ink">{u.title}</span>
            <span className="block text-sm leading-snug text-ink-soft">{u.state === "done" ? "Uploaded" : u.state === "failed" ? u.problem : u.state === "waiting" ? `Waiting for the internet, ${u.pct}%` : `Uploading, ${u.pct}%`}</span>
            {(u.state === "sending" || u.state === "waiting") && <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-paper-sunken"><span className="block h-full rounded-full bg-signal transition-[width]" style={{ width: `${u.pct}%` }} /></span>}
          </Link>
          {u.state !== "done" && <button type="button" aria-label={u.state === "failed" ? "Close" : "Stop the upload"} onClick={() => stopUpload(u.itemId)} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-soft"><X className="h-5 w-5" aria-hidden /></button>}
        </div>
      ))}
    </div>
  );
}
