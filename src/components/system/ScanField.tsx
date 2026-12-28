import { readable } from "@/lib/heic";
import { useRef } from "react";
import { FileText, ScanLine, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAX_MB = 20;
const btn =
  "press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold focus-ring disabled:opacity-50";

/** Opens the scanner. It is only downloaded the first time someone uses it. */
export async function scanFile(o: { title: string; kind: "paper" | "receipt"; name?: string; done: (f: File) => void }) {
  try {
    const { SCAN } = await import("@/lib/scanner");
    SCAN.open(o);
  } catch {
    toast.error("The scanner did not load. Check your internet and try again.");
  }
}

/** True when the file is one we accept; says why when it is not. */
export function fileOk(f: File, word: boolean) {
  const ok = word ? /\.(pdf|jpe?g|png|webp|hei[cf]|docx?)$/i : /\.(pdf|jpe?g|png|webp|hei[cf])$/i;
  if (!ok.test(f.name)) {
    toast.error(word ? "Use a PDF, a photo or a Word file." : "Use a PDF or a photo.");
    return false;
  }
  if (f.size > MAX_MB * 1e6) {
    toast.error(`That file is over ${MAX_MB} MB. Scan it instead.`);
    return false;
  }
  return true;
}

/** Scan a page into a PDF, or choose a file already on the device. */
export default function ScanField({
  label,
  kind,
  name,
  file,
  onChange,
  labelClass,
  className,
}: {
  label: string;
  kind: "paper" | "receipt";
  name?: string;
  file: File | null;
  onChange: (f: File | null) => void;
  labelClass?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const word = kind === "paper";
  return (
    <div role="group" aria-label={label} className={className}>
      <span className={labelClass}>{label}</span>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          className={cn(btn, "border-signal bg-signal text-paper")}
          onClick={() => scanFile({ title: kind === "receipt" ? "Scan the receipt" : "Scan the contract", kind, name, done: onChange })}
        >
          <ScanLine className="h-4 w-4" aria-hidden /> Scan it
        </button>
        <button type="button" className={cn(btn, "border-rule bg-paper-raised text-ink")} onClick={() => input.current?.click()}>
          Choose a file
        </button>
      </div>
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label={`Choose a file: ${label}`}
        accept={word ? ".pdf,image/*,.heic,.heif,.doc,.docx" : ".pdf,image/*,.heic,.heif"}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f && fileOk(f, word)) void readable(f).then(onChange, (x: Error) => toast.error(x.message));
        }}
      />
      {file && (
        <div role="status" className="mt-2 flex items-center gap-2 rounded-lg border border-rule bg-paper-sunken py-1 pl-3 pr-1 text-sm text-ink">
          <FileText className="h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            {file.name}, {file.size < 1e6 ? `${Math.max(1, Math.round(file.size / 1e3))} KB` : `${(file.size / 1e6).toFixed(1)} MB`}
          </span>
          <button type="button" aria-label="Remove this file" className="press grid h-11 w-11 shrink-0 place-items-center rounded-lg focus-ring" onClick={() => onChange(null)}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
