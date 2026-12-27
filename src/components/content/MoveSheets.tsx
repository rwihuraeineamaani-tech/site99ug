import { useEffect, useState } from "react";
import { HardDrive, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/chat/pieces";
import TellSomeone from "@/components/content/TellSomeone";
import { DayTime, PlatformPicker } from "@/components/content/PostingBox";
import { Label, red } from "@/components/content/bits";
import type { Item, Person } from "@/hooks/useStudio";
import { useCanAddPictures } from "@/hooks/useCanAddPictures";
import { wayOf } from "@/lib/making";
import { postDay, postTime, webLink, writeNotes, readNotes } from "@/lib/studio";
import { change, mention, planFields, tell } from "@/lib/studioMoves";
import { cn } from "@/lib/utils";

type Base = { item: Item; me: string; people: Person[]; open: boolean; onClose: () => void; onDone: () => void };
/** Runs a move, then the chat message. A message that fails never undoes the move. */
async function go(move: () => Promise<void>, to: string, me: string, words: string, done: string) {
  await move();
  if (to && words.trim()) { try { await tell(to, me, words.trim()); } catch { toast.error("Moved, but the chat message did not send."); return; } }
  toast.success(done);
}
const useTell = (open: boolean, first: string | undefined, words: string) => {
  const [to, setTo] = useState(""), [text, setText] = useState(words);
  useEffect(() => { if (open) { setTo(first ?? ""); setText(words); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return { to, setTo, text, setText };
};
const LAST = "site99:last-reviewer";

/** Editing to Review. Three honest ways to send a cut: in the system, by link, or already sent somewhere else. */
export function HandInSheet({ item, me, people, reviewers, hasVideo, uploading, openNotes, client, open, onClose, onDone }: Base & { reviewers: string[]; hasVideo: boolean; uploading: boolean; openNotes: number; client: string | null }) {
  const w = wayOf(item.content_type), photo = w.still, pics = useCanAddPictures();
  const [way, setWay] = useState<"video" | "link" | "direct">("video"), [url, setUrl] = useState(""), [where, setWhere] = useState("WhatsApp"), [busy, setBusy] = useState(false);
  const last = (() => { try { return localStorage.getItem(LAST); } catch { return null; } })();
  const t = useTell(open, reviewers.find((r) => r === last) ?? reviewers.find((r) => r !== me), `The ${w.noun} for ${mention(item)} ${w.key === "photos" ? "are" : "is"} ready for you to ${w.still ? "look at" : "watch"}.`);
  useEffect(() => { if (open) { setWay(photo && !hasVideo && !uploading ? "link" : hasVideo || uploading ? "video" : item.edit_file_url ? "link" : "video"); setUrl(item.edit_file_url ?? ""); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const link = webLink(url), ready = way === "video" ? hasVideo : way === "link" ? !!link : true;
  const send = async () => {
    setBusy(true);
    try {
      const sent = way === "direct" ? { edit_remarks: writeNotes([...readNotes(item.edit_remarks), { at: null, body: `Sent on ${where.trim() || "chat"}`, by: people.find((p) => p.id === me)?.name ?? "", done: true }]) } : {};
      await go(() => change(item.id, { stage: "Review", edit_file_url: way === "link" ? link : item.edit_file_url, sent_direct: way === "direct", ...(item.client_review_state === "changes" ? { client_review_state: "pending" } : {}), ...sent }), t.to, me, way === "direct" ? t.text.replace(/\.$/, `. I sent it on ${where.trim() || "chat"}.`) : t.text, "Sent for review.");
      try { if (t.to) localStorage.setItem(LAST, t.to); } catch { /* only a convenience */ }
      onClose(); onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const ways = [["video", "Uploaded here", photo ? "Best. The client sees it here too." : "Best. Comments land on the exact second.", Upload], ["link", "Google Drive link", "Opens here when anyone with the link can view it.", HardDrive], ["direct", "I sent it directly", "On WhatsApp or by hand. Comments still go here.", Send]] as const;
  return (
    <Panel title={`Send the ${w.noun} for review`} sub={item.title} open={open} onClose={onClose}>
      <div className="grid gap-4">
        {openNotes > 0 && <p className="rounded-lg bg-signal/10 px-3.5 py-3 text-[15px] font-semibold text-signal">{openNotes} {openNotes === 1 ? "comment is" : "comments are"} not ticked yet. Tick what you fixed first, so the reviewer knows.</p>}
        <div role="radiogroup" aria-label="How it is sent" className="grid gap-2">{ways.filter(([k]) => !photo || pics || hasVideo || k !== "video").map(([k, l, d, I]) => <button key={k} type="button" role="radio" aria-checked={way === k} onClick={() => setWay(k)} className={cn("focus-ring flex min-h-[64px] items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-left", way === k ? "hero-ink" : "bg-paper-sunken text-ink")}><I className="h-[22px] w-[22px] shrink-0" aria-hidden /><span><span className="block text-base font-bold">{l}</span><span className="block text-sm leading-snug">{d}</span></span></button>)}</div>
        {way === "video" && !hasVideo && <p className="text-[15px] text-ink-soft">{uploading ? "It is still going up. You can send it once it is done." : "Nothing is uploaded yet. Close this and press Upload."}</p>}
        {way === "link" && <Label text={`Link to the ${w.noun}`} hint={url && !link ? "That is not a web link yet." : "In Drive, set it to: anyone with the link can view."}><input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://drive.google.com/" className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" /></Label>}
        {way === "direct" && <Label text="Where did you send it?"><input value={where} onChange={(e) => setWhere(e.target.value)} maxLength={60} className="field mt-1.5 min-h-12 w-full text-base font-normal text-ink" /></Label>}
        {client && <p className="text-[15px] text-ink-soft">{client} approves their own posts, so they are told about it too.{way === "direct" ? " They cannot see it here, so send it to them as well." : ""}</p>}
        <TellSomeone people={people} first={reviewers} value={t.to} onChange={t.setTo} words={t.text} onWords={t.setText} />
        <button type="button" disabled={busy || !ready} onClick={() => void send()} className={red}>{busy ? "Sending" : "Send for review"}</button>
      </div>
    </Panel>
  );
}

/** Review back to Editing. It needs at least one comment, so the editor always knows what to do. */
export function ChangesSheet({ item, me, people, editors, openNotes, open, onClose, onDone, onNote }: Base & { editors: string[]; openNotes: number; onNote: (body: string) => Promise<void> }) {
  const [body, setBody] = useState(""), [busy, setBusy] = useState(false);
  const t = useTell(open, editors.find((e) => e !== me), `${mention(item)} needs changes. The comments are on the post.`);
  const send = async () => {
    setBusy(true);
    try { await go(async () => { if (body.trim()) await onNote(body.trim()); await change(item.id, { stage: "Editing" }); }, t.to, me, t.text, `Sent back to the ${wayOf(item.content_type).maker}.`); setBody(""); onClose(); onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Panel title="Ask for changes" sub={item.title} open={open} onClose={onClose}>
      <div className="grid gap-4">
        <p className="text-[15px] text-ink-soft">{openNotes ? `${openNotes} ${openNotes === 1 ? "comment goes" : "comments go"} back with it. Add anything else here.` : "Say what should change. Each comment is ticked off when it is fixed."}</p>
        <Label text={openNotes ? "One more comment, if you want" : "What should change?"}><textarea rows={3} value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label>
        <TellSomeone people={people} first={editors} value={t.to} onChange={t.setTo} words={t.text} onWords={t.setText} />
        <button type="button" disabled={busy || (!openNotes && !body.trim())} onClick={() => void send()} className={red}>{busy ? "Sending" : `Send it back to the ${wayOf(item.content_type).maker}`}</button>
      </div>
    </Panel>
  );
}

/** Review to Handover: where, when and with what words. */
export function ApproveSheet({ item, me, people, handler, apps, openNotes, open, onClose, onDone, forClient }: Base & { handler: string | null; apps: string[]; openNotes: number; forClient: string | null }) {
  const [plats, setPlats] = useState<string[]>([]), [cap, setCap] = useState(""), [day, setDay] = useState(""), [time, setTime] = useState("18:00"), [busy, setBusy] = useState(false);
  const t = useTell(open, handler && handler !== me ? handler : undefined, `${mention(item)} is approved and ready to post.`);
  useEffect(() => { if (open) { setPlats(item.platforms.length ? item.platforms : apps); setCap(item.caption_suggestions ?? ""); setDay(postDay(item) ?? ""); setTime(postTime(item) ?? "18:00"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async () => {
    setBusy(true);
    try { await go(() => change(item.id, { stage: "Handover", platforms: plats, caption_suggestions: cap.trim() || null, ...(day ? planFields(day, time) : {}) }), t.to, me, t.text, "Approved. It is ready to post."); onClose(); onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Panel title={`Approve the ${wayOf(item.content_type).noun}`} sub={item.title} open={open} onClose={onClose}>
      <div className="grid gap-4">
        {forClient && <p className="rounded-lg bg-signal/10 px-3.5 py-3 text-[15px] font-semibold text-signal">{forClient} has not answered yet. Approving now skips them.</p>}
        {openNotes > 0 && <p className="rounded-lg bg-signal/10 px-3.5 py-3 text-[15px] font-semibold text-signal">{openNotes} {openNotes === 1 ? "comment is" : "comments are"} still open. Approve only if they can stay as they are.</p>}
        <div><p className="mb-1.5 text-sm font-semibold text-ink-soft">Where should it go out?</p><PlatformPicker value={plats} onChange={setPlats} /></div>
        <DayTime day={day} time={time} onDay={setDay} onTime={setTime} />
        <Label text="Caption"><textarea rows={3} value={cap} onChange={(e) => setCap(e.target.value)} className="field mt-1.5 w-full py-3 text-base font-normal text-ink [field-sizing:content]" /></Label>
        <TellSomeone people={people} first={handler ? [handler] : []} value={t.to} onChange={t.setTo} words={t.text} onWords={t.setText} />
        <button type="button" disabled={busy || !plats.length} onClick={() => void send()} className={red}>{busy ? "Approving" : "Approve"}</button>
        {!plats.length && <p className="-mt-2 text-sm text-ink-soft">Choose at least one app first.</p>}
      </div>
    </Panel>
  );
}

/** A move that only needs a yes, with a message to the next person. */
export function SimpleSheet({ item, me, people, title, note, label, to, words, values, done, open, onClose, onDone }: Base & { title: string; note: string; label: string; to: string[]; words: string; values: Record<string, unknown>; done: string }) {
  const [busy, setBusy] = useState(false);
  const t = useTell(open, to.find((x) => x !== me), words);
  return (
    <Panel title={title} sub={item.title} open={open} onClose={onClose}>
      <div className="grid gap-4"><p className="text-[15px] text-ink-soft">{note}</p>
        {words && <TellSomeone people={people} first={to} value={t.to} onChange={t.setTo} words={t.text} onWords={t.setText} />}
        <button type="button" disabled={busy} className={red} onClick={async () => { setBusy(true); try { await go(() => change(item.id, values), t.to, me, t.text, done); onClose(); onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }}>{busy ? "Saving" : label}</button>
      </div>
    </Panel>
  );
}
