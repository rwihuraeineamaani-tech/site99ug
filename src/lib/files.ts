import { supabase } from "@/integrations/supabase/client";

export type FileKind = "pdf" | "word" | "sheet" | "image" | "video" | "audio" | "text" | "other";
const END: [FileKind, RegExp][] = [["pdf", /\.pdf$/i], ["word", /\.docx$/i], ["sheet", /\.(xlsx|xlsm|xlsb|xls|ods|csv|tsv)$/i], ["image", /\.(jpe?g|png|webp|gif|avif|bmp|hei[cf])$/i], ["video", /\.(mp4|mov|webm|m4v)$/i], ["audio", /\.(mp3|m4a|wav|ogg|aac)$/i], ["text", /\.(txt|md|srt|vtt|json|log)$/i]];
const TYPE: [FileKind, RegExp][] = [["pdf", /pdf/], ["word", /wordprocessingml\.document/], ["sheet", /spreadsheet|ms-excel|text\/csv/], ["image", /^image\/(?!svg)/], ["video", /^video\//], ["audio", /^audio\//], ["text", /^text\/plain/]];
/** What a file is. Its name decides; the type it came with is only asked when the name says nothing. */
export function kindOf(name: string, type = ""): FileKind {
  return END.find(([, r]) => r.test(name))?.[0] ?? (/\.[a-z0-9]{2,5}$/i.test(name) ? "other" : TYPE.find(([, r]) => r.test(type))?.[0] ?? "other");
}
const WORDS: Record<FileKind, string> = { pdf: "PDF", word: "Word", sheet: "Excel", image: "Photo", video: "Video", audio: "Sound", text: "Text", other: "File" };
export const kindName = (name: string, type = "") => (/\.docx?$/i.test(name) ? "Word" : /\.pptx?$/i.test(name) ? "PowerPoint" : /\.(csv|tsv)$/i.test(name) ? "CSV" : /\.zip$/i.test(name) ? "Zip" : WORDS[kindOf(name, type)]);
export const sizeName = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`);

export const MAX_FILE = 25 * 1024 * 1024, MAX_FILES = 10;
const RISKY = /\.(exe|msi|bat|cmd|com|scr|ps1|vbs|js|mjs|jar|apk|dmg|pkg|sh|html?|svg|xhtml|lnk|reg)$/i;
/** Why a file cannot be shared, or null when it can. */
export const fileProblem = (f: { name: string; size: number }, max = MAX_FILE): string | null => (!f.size ? `${f.name} is empty.` : RISKY.test(f.name) ? `${f.name} is a program or web file, so it cannot be shared here.` : f.size > max ? `${f.name} is ${sizeName(f.size)}. The most is ${Math.round(max / 1048576)} MB.` : null);
export const cleanName = (n: string) => n.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+/, "").slice(-90) || "file";

export type ViewDoc = { title: string; filename: string; load: () => Promise<Blob> };
/** Reads a private file the way the signed-in person is allowed to. */
export async function storedFile(bucket: string, path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) throw new Error("This file could not be opened. It may have been removed, or you may not have access to it.");
  return data;
}
/** The name a person gave a file, without the code the system puts in front. */
export const givenName = (path: string) => (path.split("/").pop() ?? "file").replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[-_]?(?=.)/i, "").replace(/^\.(?=[^.]+$)/, "file.");

let host: ((d: ViewDoc) => void) | null = null;
export const onShowFile = (fn: ((d: ViewDoc) => void) | null) => { host = fn; };
/** Opens a file in the viewer from anywhere in the app. */
export const showFile = (d: ViewDoc) => host?.(d);
export const showStored = (bucket: string, path: string, title?: string) => { const filename = givenName(path); showFile({ title: title || filename, filename, load: () => storedFile(bucket, path) }); };

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
