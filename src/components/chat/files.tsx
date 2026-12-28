import { useEffect, useState } from "react";
import { ChevronRight, Paperclip, ScanLine, ScrollText, X } from "lucide-react";
import { toast } from "sonner";
import FileMark from "@/components/files/FileMark";
import { StatusChip } from "@/components/system/StatusChip";
import type { ChatPerson } from "@/lib/chat";
import { CHAT_BUCKET, chatDoc, loadPapers, type ChatFile, type Paper } from "@/lib/chatFiles";
import { kindName, kindOf, showFile, sizeName, storedFile } from "@/lib/files";
import { isHeic } from "@/lib/heic";
import { cn } from "@/lib/utils";

/* A photo is fetched once and kept while the app is open, so scrolling never loads it again. */
const seen = new Map<string, Promise<string>>();
const picture = (f: ChatFile) => { let p = seen.get(f.path); if (!p) { p = storedFile(CHAT_BUCKET, f.path).then((b) => URL.createObjectURL(b)); p.catch(() => seen.delete(f.path)); seen.set(f.path, p); } return p; };

function Photo({ f, local }: { f: ChatFile; local?: File }) {
  const [src, setSrc] = useState<string | null>(null), [bad, setBad] = useState(false);
  useEffect(() => { let off = false; if (local) { const u = URL.createObjectURL(local); setSrc(u); return () => URL.revokeObjectURL(u); } picture(f).then((u) => !off && setSrc(u)).catch(() => !off && setBad(true)); return () => { off = true; }; }, [f.path, local]); // eslint-disable-line react-hooks/exhaustive-deps
  if (bad) return <FileRow f={f} />;
  return <button type="button" aria-label={`Open ${f.name}`} onClick={() => showFile(local ? { title: f.name, filename: f.name, load: async () => local } : chatDoc(f))} className="focus-ring block h-52 w-60 max-w-full overflow-hidden rounded-xl bg-paper-sunken">{src && <img src={src} alt={f.name} onError={() => setBad(true)} className="h-full w-full object-cover" />}</button>;
}
export function FileRow({ f, local }: { f: ChatFile; local?: File }) {
  return <button type="button" onClick={() => showFile(local ? { title: f.name, filename: f.name, load: async () => local } : chatDoc(f))} className="pane focus-ring flex min-h-[62px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left"><FileMark name={f.name} type={f.type} /><span className="min-w-0 flex-1"><span className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-ink [overflow-wrap:anywhere]">{f.name}</span><span className="block text-sm text-ink-soft">{kindName(f.name, f.type)}, {sizeName(f.size)}</span></span><ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden /></button>;
}
/** The files on a message. Photos show themselves; everything else is a card that opens the viewer. */
export function MessageFiles({ files, local, mine }: { files: ChatFile[]; local?: File[]; mine: boolean }) {
  return <div className={cn("grid w-[17.5rem] max-w-[82vw] gap-1.5", mine && "justify-items-end")}>{files.map((f, i) => (kindOf(f.name, f.type) === "image" && !isHeic(f) ? <Photo key={f.path} f={f} local={local?.[i]} /> : <FileRow key={f.path} f={f} local={local?.[i]} />))}</div>;
}

/** Files waiting to be sent, above the message box. */
export function Tray({ files, onDrop, busy }: { files: File[]; onDrop: (i: number) => void; busy: boolean }) {
  if (!files.length && !busy) return null;
  return <ul aria-label="Files to send" className="no-scrollbar flex gap-2 overflow-x-auto border-t border-rule px-3 py-2">
    {files.map((f, i) => <li key={`${f.name}-${i}`} className="flex w-60 shrink-0 items-center gap-2 rounded-lg border border-rule bg-paper-raised py-1.5 pl-1.5"><button type="button" aria-label={`Look at ${f.name}`} onClick={() => showFile({ title: f.name, filename: f.name, load: async () => f })} className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-md text-left"><FileMark name={f.name} type={f.type} className="h-10 w-9" /><span className="min-w-0"><span className="block truncate text-sm font-bold text-ink">{f.name}</span><span className="block text-[13px] text-ink-soft">{kindName(f.name, f.type)}, {sizeName(f.size)}</span></span></button><button type="button" aria-label={`Take ${f.name} off`} onClick={() => onDrop(i)} className="focus-ring grid h-11 w-10 shrink-0 place-items-center rounded-md text-ink-soft"><X className="h-4 w-4" aria-hidden /></button></li>)}
    {busy && <li role="status" className="grid min-h-[52px] place-items-center px-3 text-sm font-semibold text-ink-soft">Getting it ready</li>}
  </ul>;
}

const row = "focus-ring flex min-h-[56px] w-full items-center gap-3.5 rounded-md px-1 text-left text-base font-semibold text-ink";
export function AddMenu({ onFile, onScan, onPaper }: { onFile: () => void; onScan: () => void; onPaper?: () => void }) {
  return <div className="divide-y divide-rule"><button type="button" className={row} onClick={onFile}><Paperclip className="h-5 w-5" aria-hidden />Photo or file</button><button type="button" className={row} onClick={onScan}><ScanLine className="h-5 w-5" aria-hidden />Scan a paper</button>{onPaper && <button type="button" className={row} onClick={onPaper}><ScrollText className="h-5 w-5" aria-hidden />Contract or company paper</button>}</div>;
}
export function PaperList({ person, onPick }: { person: ChatPerson; onPick: (f: File) => void }) {
  const [list, setList] = useState<Paper[] | null>(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [busy, setBusy] = useState("");
  useEffect(() => { let off = false; loadPapers(person).then((l) => !off && setList(l)).catch(() => !off && setErr("The contracts could not load. Check your internet.")); return () => { off = true; }; }, [person.user_id]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = (list ?? []).filter((p) => `${p.title} ${p.sub}`.toLowerCase().includes(q.trim().toLowerCase())), first = person.display_name.split(" ")[0];
  return <>
    <p className="mb-3 text-[15px]">{person.person_kind === "client" ? `Only ${person.display_name}'s own contracts are here.` : `${first} gets a copy, even without access to Legal.`}</p>
    <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contracts" aria-label="Search contracts" className="field min-h-12 w-full text-base" />
    <ul className="mt-2 h-[min(24rem,46vh)] divide-y divide-rule overflow-y-auto overscroll-contain">
      {found.map((p) => <li key={p.id}><button type="button" disabled={!!busy} onClick={async () => { setBusy(p.id); try { onPick(await p.file()); } catch (e) { toast.error((e as Error).message); setBusy(""); } }} className="focus-ring flex min-h-[64px] w-full items-center gap-3 rounded-md py-2 text-left disabled:opacity-60"><span className="min-w-0 flex-1"><span className="block text-[15px] font-bold leading-snug text-ink">{p.title}</span><span className="block text-sm text-ink-soft">{busy === p.id ? "Getting it ready" : p.sub}</span></span>{p.status && <StatusChip value={p.status} />}</button></li>)}
      {!found.length && <li className="py-8 text-center text-[15px] text-ink-soft">{err || (!list ? "Loading" : q ? "Nothing with that name." : "There are no contracts to share here yet.")}</li>}
    </ul>
  </>;
}
