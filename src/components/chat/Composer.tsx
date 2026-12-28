import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ArrowUp, AtSign, Paperclip, Smile, X } from "lucide-react";
import { toast } from "sonner";
import { AddMenu, PaperList, Tray } from "@/components/chat/files";
import { EmojiPanel, MentionList, Panel } from "@/components/chat/pieces";
import { findItems, mentionQuery, type Linkable, type Quote } from "@/lib/chatText";
import { scanFile } from "@/components/system/ScanField";
import type { ChatPerson } from "@/lib/chat";
import { checkFiles } from "@/lib/chatFiles";
import { MAX_FILES } from "@/lib/files";
import { readable } from "@/lib/heic";
import { cn } from "@/lib/utils";

const draftKey = (id: string) => `site99:chat-draft:${id}`;
const readDraft = (id: string) => { try { return sessionStorage.getItem(draftKey(id)) ?? ""; } catch { return ""; } };
export type ComposerHandle = { focus: () => void; fill: (t: string) => void; add: (f: File[]) => void };

/** The message box: grows with the words, picks things with @, keeps an unsent message until it is sent. */
export default forwardRef<ComposerHandle, { threadId: string; phone: boolean; items: Linkable[]; note?: string; quote: Quote | null; editing: boolean; person: ChatPerson; canFile: boolean; canPaper: boolean; onCancel: () => void; onSend: (text: string, files: File[]) => void; onTyping: () => void }>(function Composer({ threadId, phone, items, note, quote, editing, person, canFile, canPaper, onCancel, onSend, onTyping }, handle) {
  const [text, setText] = useState(() => readDraft(threadId));
  const [caret, setCaret] = useState(text.length);
  const [panel, setPanel] = useState<"emoji" | null>(null);
  const [shut, setShut] = useState(false);
  const [active, setActive] = useState(0);
  const [files, setFiles] = useState<File[]>([]), [getting, setGetting] = useState(false), [adding, setAdding] = useState<"menu" | "paper" | null>(null);
  const box = useRef<HTMLTextAreaElement>(null), chooser = useRef<HTMLInputElement>(null);
  const add = async (list: File[]) => {
    if (!canFile || editing || !list.length) return;
    setGetting(true);
    try {
      const made: File[] = [];
      for (const f of list) try { made.push(await readable(f)); } catch (e) { toast.error((e as Error).message); }
      const { ok, problem } = checkFiles(made, files.length, MAX_FILES);
      if (problem) toast.error(problem);
      if (ok.length) setFiles((l) => [...l, ...ok].slice(0, MAX_FILES));
    } finally { setGetting(false); }
  };
  const asked = useMemo(() => mentionQuery(text.slice(0, caret), items), [text, caret, items]);
  const picking = !panel && !shut && asked !== null && (asked === "" || findItems(items, asked).length > 0);

  useEffect(() => { try { if (editing) return; if (text) sessionStorage.setItem(draftKey(threadId), text); else sessionStorage.removeItem(draftKey(threadId)); } catch { /* only a convenience */ } }, [text, threadId, editing]);
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "0px"; b.style.height = `${Math.min(b.scrollHeight, 140)}px`; }, [text]);
  useEffect(() => { setActive(0); setShut(false); }, [asked]);
  const place = (t: string, at: number) => { setText(t); setCaret(at); requestAnimationFrame(() => { box.current?.focus(); box.current?.setSelectionRange(at, at); }); };
  useImperativeHandle(handle, () => ({ focus: () => box.current?.focus(), fill: (t) => place(t, t.length), add: (f) => void add(f) }));

  /* The scanner answers much later, so it always gets the newest version of this. */
  const addNow = useRef(add); addNow.current = add;
  const insert = (s: string, keep = false) => { const t = text.slice(0, caret) + s + text.slice(caret); if (keep) { setText(t); setCaret(caret + s.length); } else place(t, caret + s.length); };
  const pick = (i: Linkable) => { const start = caret - (asked?.length ?? 0) - 1, add = `@${i.label} `; place(text.slice(0, start) + add + text.slice(caret).replace(/^ /, ""), start + add.length); };
  const send = () => { const t = text.trim(); if ((!t && !files.length) || getting) return; setText(""); setFiles([]); setCaret(0); setPanel(null); onSend(t, editing ? [] : files); if (!phone) box.current?.focus(); };
  const keys = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (picking) {
      const list = findItems(items, asked ?? "");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setActive((n) => (n + (e.key === "ArrowDown" ? 1 : list.length - 1)) % Math.max(1, list.length)); return; }
      if ((e.key === "Enter" || e.key === "Tab") && list[active]) { e.preventDefault(); pick(list[active]); return; }
      if (e.key === "Escape") { e.preventDefault(); setShut(true); return; }
    }
    if (e.key === "Escape" && (quote || editing)) { onCancel(); if (editing) setText(""); return; }
    if (e.key === "Enter" && !e.shiftKey && !phone) { e.preventDefault(); send(); }
  };
  const small = "focus-ring grid h-11 w-10 shrink-0 place-items-center rounded-lg text-ink-soft hover:text-ink";
  return (
    <div className="chat-bar shrink-0">
      {(quote || editing) && (
        <div className="flex items-center gap-3 border-t border-rule px-4 py-2">
          <span aria-hidden className="h-9 w-[3px] shrink-0 rounded-full bg-signal" />
          <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-signal">{editing ? "Change your message" : `Answer ${quote?.name}`}</span>{!editing && <span className="block truncate text-sm text-ink-soft">{quote?.text}</span>}</span>
          <button type="button" aria-label="Cancel" onClick={() => { onCancel(); if (editing) setText(""); }} className={small}><X className="h-5 w-5" aria-hidden /></button>
        </div>
      )}
      {picking && <MentionList items={items} query={asked ?? ""} active={active} onPick={pick} note={note} />}
      {!editing && <Tray files={files} busy={getting} onDrop={(i) => setFiles((l) => l.filter((_, n) => n !== i))} />}
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-0.5 px-1.5 py-2 md:gap-1 md:px-3">
        {canFile && !editing && <button type="button" aria-label="Add a file" onClick={() => { setPanel(null); setAdding("menu"); }} className={small}><Paperclip className="h-[22px] w-[22px]" aria-hidden /></button>}
        <button type="button" aria-label="Mention a client, post or person" onPointerDown={(e) => e.preventDefault()} onClick={() => { setPanel(null); setShut(false); insert(!text.slice(0, caret) || /\s$/.test(text.slice(0, caret)) ? "@" : " @"); }} className={small}><AtSign className="h-[22px] w-[22px]" aria-hidden /></button>
        <div className="chat-field flex min-w-0 flex-1 items-end">
          <textarea ref={box} rows={1} value={text} placeholder="Message" aria-label="Message" enterKeyHint={phone ? "enter" : "send"}
            onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); onTyping(); }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)} onFocus={() => phone && setPanel(null)} onKeyDown={keys} onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length && canFile && !e.clipboardData.getData("text/plain")) { e.preventDefault(); void add(f); } }}
            className="max-h-[140px] min-h-[44px] w-full min-w-0 resize-none !border-0 !bg-transparent px-3.5 py-[11px] text-base leading-[22px] text-ink !shadow-none outline-none" />
          <button type="button" aria-label="Emojis" aria-expanded={panel === "emoji"} onClick={() => { if (panel) { setPanel(null); box.current?.focus(); } else { box.current?.blur(); setPanel("emoji"); } }} className={cn(small, panel && "text-signal")}><Smile className="h-[22px] w-[22px]" aria-hidden /></button>
        </div>
        <button type="submit" aria-label={editing ? "Save" : "Send"} disabled={getting || (!text.trim() && (editing || !files.length))} onPointerDown={(e) => e.preventDefault()} className="round btn-red focus-ring ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-signal !text-white disabled:opacity-40"><ArrowUp className="h-[22px] w-[22px]" strokeWidth={2.6} aria-hidden /></button>
      </form>
      {panel === "emoji" && <EmojiPanel onPick={(e) => insert(e, true)} />}
      <input ref={chooser} type="file" multiple hidden aria-label="Choose files" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; void add(l); }} />
      <Panel title={adding === "paper" ? "Share a contract" : "Add to your message"} open={!!adding} onClose={() => setAdding(null)}>
        {adding === "menu" && <AddMenu onFile={() => { chooser.current?.click(); setAdding(null); }} onScan={() => { setAdding(null); window.setTimeout(() => void scanFile({ title: "Scan a paper", kind: "paper", name: "scan", done: (f) => void addNow.current([f]) }), 250); }} onPaper={canPaper ? () => setAdding("paper") : undefined} />}
        {adding === "paper" && <PaperList person={person} onPick={(f) => { setAdding(null); void add([f]); }} />}
      </Panel>
    </div>
  );
});
