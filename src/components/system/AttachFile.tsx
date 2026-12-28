import { toast } from "sonner";
import { readable } from "@/lib/heic";
import { useRef, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { fileOk, scanFile } from "@/components/system/ScanField";
import { cn } from "@/lib/utils";

/** One small button for adding a file to something already saved: scan it, or choose a file. */
export default function AttachFile({
  text,
  title,
  kind,
  name,
  onFile,
  className,
}: {
  text: string;
  title: string;
  kind: "paper" | "receipt";
  name?: string;
  onFile: (f: File) => Promise<unknown> | void;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const send = async (f: File) => {
    setBusy(true);
    try {
      await onFile(f);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={busy}
          className={cn(
            "press rounded-full border border-rule bg-paper-raised px-3 py-1.5 text-xs font-semibold focus-ring disabled:opacity-50",
            className,
          )}
        >
          {busy ? "Saving…" : text}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="min-h-11" onSelect={() => setTimeout(() => scanFile({ title, kind, name, done: send }), 0)}>
            Scan it
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11" onSelect={() => input.current?.click()}>
            Choose a file
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label={`${text}: choose a file`}
        accept={kind === "paper" ? ".pdf,image/*,.heic,.heif,.doc,.docx" : ".pdf,image/*,.heic,.heif"}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f && fileOk(f, kind === "paper")) void readable(f).then(send, (x: Error) => toast.error(x.message));
        }}
      />
    </>
  );
}
