import { File, FileSpreadsheet, FileText, Film, Image as Picture, Music } from "lucide-react";
import { kindName, kindOf } from "@/lib/files";
import { cn } from "@/lib/utils";

const LOOK = { pdf: ["bg-signal", FileText], word: ["bg-blue-700", FileText], sheet: ["bg-emerald-700", FileSpreadsheet], image: ["bg-ink-soft", Picture], video: ["bg-ink-soft", Film], audio: ["bg-ink-soft", Music], text: ["bg-ink-soft", FileText], other: ["bg-ink-soft", File] } as const;
/** A small coloured square that says what a file is at a glance. */
export default function FileMark({ name, type, className }: { name: string; type?: string; className?: string }) {
  const word = kindName(name, type), [bg, Icon] = LOOK[word === "Word" ? "word" : kindOf(name, type)];
  return <span aria-hidden className={cn("grid h-11 w-10 shrink-0 place-items-center rounded-md text-white", bg, className)}><Icon className="h-5 w-5" /></span>;
}
