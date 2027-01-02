import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import Pictures from "@/components/content/Pictures";
import Player, { type Handle } from "@/components/client/Player";
import { useAct, useClient } from "@/components/client/ctx";
import { Art, Card, Page, PersonRow, Soft, Wait, btn, field } from "@/components/client/kit";
import { answer, appsOf, dayOf, isVideo, loadSteps, look, numbersLine, sortHome, tell, waits, whenOf, type Step } from "@/lib/clientApp";
import { addComment, clock, deleteDay, loadComments, saveFiles, slidesOf, videoLink, type VideoComment } from "@/lib/contentVideos";
import { noteUse } from "@/lib/contentHistory";
import { parsePostLink, cutLabel } from "@/lib/postLinks";
import { finalCaption, profileUrl, tagsOf } from "@/lib/postReview";

const stamp = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

export default function ClientPost() {
  const { id = "" } = useParams(), { c, posts, base, can, refresh, userId } = useClient(), act = useAct(), go = useNavigate();
  const p = posts?.find((x) => x.id === id), file = p?.file ?? null, video = !!p && isVideo(p);
  const [src, setSrc] = useState<string>(), [notes, setNotes] = useState<VideoComment[]>([]), [draft, setDraft] = useState(""), [now, setNow] = useState(0), [slide, setSlide] = useState(1);
  const [cap, setCap] = useState<string | null>(null), [no, setNo] = useState<string[]>([]), [collab, setCollab] = useState(true), [asking, setAsking] = useState(false), [why, setWhy] = useState(""), [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"yes" | "no" | null>(null), [steps, setSteps] = useState<Step[]>([]);
  const player = useRef<Handle>(null);
  useEffect(() => { setCap(null); setDraft(""); setAsking(false); setWhy(""); setDone(null); setNow(0); setSrc(undefined); setNotes([]); setSteps([]); }, [id]);
  useEffect(() => { if (p) { setNo(tagsOf(p).filter((t) => t.status === "rejected").map((t) => t.handle)); setCollab(p.collab_status !== "rejected"); } }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const read = useCallback(() => { if (file) loadComments([file.id]).then((l) => setNotes(l.filter((x) => x.from_client))).catch(() => undefined); }, [file?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { read(); if (file && video) videoLink(file.path).then(setSrc).catch((e) => toast.error((e as Error).message)); }, [file?.id, video, read]); // eslint-disable-line react-hooks/exhaustive-deps
  const history = can("history");
  useEffect(() => { if (history && id) loadSteps(id).then(setSteps).catch(() => undefined); }, [history, id, done]);

  if (!posts) return <Page title="Your post" sub="Opening" back={base}><Wait /></Page>;
  if (!p) return <Navigate to={base} replace />;
  const need = sortHome(posts, c).need, others = need.filter((x) => x.id !== p.id), asks = waits(p, c) && !done, locked = !!p.posted_at || !!p.cancelled_at, mayWrite = can("caption") && !locked && (c.me?.approve ?? true);
  const words = cap ?? finalCaption(p), changed = cap !== null && cap !== finalCaption(p), many = !!file && !video && slidesOf(file).length > 1, tags = tagsOf(p), goes = deleteDay(p.posted_at), l = look(p, c);

  const send = async (decision: "approved" | "changes") => {
    const note = decision === "changes" ? [why.trim(), notes.length ? `${notes.length} ${notes.length === 1 ? "comment" : "comments"} on the ${video ? "video" : "design"}` : ""].filter(Boolean).join(". ") : "";
    if (decision === "changes" && !note) return setAsking(true);
    setBusy(true);
    if (await act(() => answer(p, { caption: changed ? words : null, collab: p.collab_handle ? collab : null, rejected: no, decision, note }))) { setAsking(false); setDone(decision === "approved" ? "yes" : "no"); refresh(); }
    setBusy(false);
  };
  const undo = async () => { if (await act(() => tell("client_undo", { _id: p.id }))) { setDone(null); refresh(); } };
  const keep = async () => { setBusy(true); if (await act(() => answer(p, { caption: words, collab: p.collab_handle ? collab : null, rejected: no, decision: p.client_review_state === "approved" ? "approved" : "pending", note: "" }), "Saved. These are the words we post.")) { setCap(null); refresh(); } setBusy(false); };
  const add = async () => { if (!file || !draft.trim()) return; if (await act(() => addComment(file.id, video ? now : 0, `${many ? `Slide ${slide}: ` : ""}${draft.trim()}`))) { setDraft(""); read(); } };

  const sub = asks && need.length > 1 ? `${need.findIndex((x) => x.id === p.id) + 1} of ${need.length} waiting` : done ? "Answered" : l.text;
  const bar = (asks || done) && (
    <div className="fixed inset-x-0 bottom-0 z-40 md:sticky md:z-10 md:mx-9 md:mb-6 md:overflow-hidden md:rounded-[14px]">
      {done ? (
        <div role="status" className="flex flex-wrap items-center gap-3 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3.5 text-white md:pb-3.5" style={{ background: done === "yes" ? "#1d6b35" : "#7a4b00" }}>
          <span className="min-w-0 flex-1"><b className="block text-[16px]">{done === "yes" ? "Thank you" : "We are on it"}</b>{done === "yes" ? (c.approval === "all" && c.people.filter((x) => x.approve && x.joined).length > 1 ? "We also need a yes from the others on your side." : dayOf(p) ? `It goes out ${whenOf(p).replace(/^To/, "to")}.` : "We will confirm the day.") : "You will see the new one here."}</span>
          {c.ready && <button type="button" onClick={undo} className="focus-ring min-h-11 rounded-[10px] bg-white px-3.5 font-extrabold text-[#17171b]">Undo</button>}
          <button type="button" onClick={() => (others[0] ? go(`${base}/post/${others[0].id}`, { replace: true }) : go(base))} className="focus-ring min-h-11 rounded-[10px] bg-[#17171b] px-3.5 font-extrabold">{others[0] ? "Next one" : "Home"}</button>
        </div>
      ) : (
        <div className="border-t border-[#e2e2e8] bg-white px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 md:border-0 md:pb-3">
          {asking && <label className="mb-3 block font-extrabold">What should change?<textarea autoFocus rows={3} value={why} onChange={(e) => setWhy(e.target.value)} placeholder={notes.length ? "Add anything else. Your comments go too." : "A sentence is enough"} className={`${field} mt-2 resize-none`} /></label>}
          <div className="flex gap-2.5">{asking ? <button type="button" onClick={() => setAsking(false)} className={`${btn.line} flex-1 !px-3`}>Go back</button> : <button type="button" disabled={busy} onClick={() => { player.current?.pause(); setAsking(true); }} className={`${btn.line} flex-1 !px-3 !font-extrabold`}>Ask for changes</button>}
            {asking ? <button type="button" disabled={busy || (!why.trim() && !notes.length)} onClick={() => send("changes")} className={`${btn.ink} flex-1 !px-3`}>Send it</button> : <button type="button" disabled={busy} onClick={() => send("approved")} className={`${btn.green} flex-1 !px-3`}>Yes, post it</button>}</div>
        </div>
      )}
    </div>
  );

  return (
    <Page title={video ? "Your video" : "Your post"} sub={sub} back={base} deep bar={bar || undefined}>
      <div className="flex flex-col gap-[14px] md:grid md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] md:items-start md:gap-6">
        <div className="min-w-0">
          {file ? (video ? <Player ref={player} src={src} title={p.title} marks={notes.map((n) => n.at_seconds)} onTime={setNow} /> : <Pictures paths={slidesOf(file)} title={p.title} onSlide={setSlide} />)
            : <div className="relative"><Art p={p} className="!block h-[300px] w-full rounded-[14px] md:h-[460px]" /><span className="absolute inset-x-3 bottom-3 rounded-[10px] bg-[#17171bcc] px-3.5 py-2.5 text-white">{p.posted_at ? "The file is no longer kept here. The post itself is still up." : "You will see it here when it is finished."}</span></div>}
          {file && <div className="mt-3 flex items-center justify-between gap-3"><Soft className="text-[13px]">{goes ? `Save it before ${goes.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Kampala" })}. We clear it then.` : "Yours to keep. Cleared 30 days after posting."}</Soft><button type="button" className={btn.grey} onClick={() => saveFiles(file, p.title).then(() => noteUse(p.id, "file_saved")).catch((e) => toast.error((e as Error).message))}><Download className="h-4 w-4" aria-hidden /> Save</button></div>}
        </div>
        <div className="flex min-w-0 flex-col gap-[14px]">
          <div><h2 className="text-[21px] font-extrabold leading-[1.2] tracking-[-0.02em] md:text-[27px]">{p.title}</h2><Soft className="mt-1">{[appsOf(p), dayOf(p) ? whenOf(p) : "Day to be confirmed"].filter(Boolean).join(", ")}</Soft>{p.cancelled_at && !p.posted_at && <p className="mt-2 font-bold text-[#98201a]">This post was cancelled{p.cancelled_reason ? `: ${p.cancelled_reason}` : "."}</p>}{!!p.votes.length && !p.posted_at && <p className="mt-2 font-bold text-[#1a5a2e]">{p.votes.join(" and ")} said yes</p>}</div>
          {(!!p.posted_links?.length || (!file && p.edit_file_url)) && <div className="flex flex-wrap gap-2">{(p.posted_links ?? []).map((x) => { const k = parsePostLink(x); return <a key={x} href={k.url} target="_blank" rel="noreferrer" className={btn.ink}>See it on {k.platform} <ExternalLink className="h-4 w-4" aria-hidden /></a>; })}{!p.posted_links?.length && p.edit_file_url && <a href={p.edit_file_url} target="_blank" rel="noreferrer" className={btn.ink}>{cutLabel(p.platforms ?? [])} <ExternalLink className="h-4 w-4" aria-hidden /></a>}</div>}
          {p.posted_at && can("results") && <Card title="How it did"><p className="mt-1.5">{numbersLine(p)}</p></Card>}
          <Card><label className="block font-extrabold">The words under it{mayWrite ? <textarea rows={Math.min(9, Math.max(4, Math.ceil(words.length / 42) + words.split("\n").length - 1))} value={words} onChange={(e) => setCap(e.target.value)} className={`${field} mt-2 resize-none font-medium`} placeholder="We are still writing these." /> : <span className="mt-2 block whitespace-pre-line font-medium">{words || "We are still writing these."}</span>}</label>
            {!locked && <Soft className="mt-1.5 text-[13px]">{mayWrite ? "Change anything. Your words are the ones we post." : "Want different words? Say so in a comment."}</Soft>}{changed && !asks && <button type="button" disabled={busy} onClick={keep} className={`${btn.ink} mt-3 w-full`}>Save my words</button>}</Card>
          {(tags.length > 0 || p.collab_handle) && <Card title={p.posted_at ? "Accounts we tagged" : "Accounts we will tag"}><ul className="mt-1.5">{p.collab_handle && <li className="flex min-h-[52px] items-center justify-between gap-3 border-t border-[#ececf0]"><a href={profileUrl(p.collab_handle, p.collab_url)} target="_blank" rel="noreferrer" className={`font-bold ${collab ? "" : "line-through"}`}>{p.collab_handle}, posting together</a>{!locked && <button type="button" className={btn.word} onClick={() => setCollab(!collab)}>{collab ? "Leave out" : "Put back"}</button>}</li>}{tags.map((t) => { const off = no.includes(t.handle); return <li key={t.handle} className="flex min-h-[52px] items-center justify-between gap-3 border-t border-[#ececf0]"><a href={profileUrl(t.handle, t.url)} target="_blank" rel="noreferrer" className={`font-bold ${off ? "line-through" : ""}`}>{t.handle}</a>{!locked && <button type="button" className={btn.word} onClick={() => setNo(off ? no.filter((x) => x !== t.handle) : [...no, t.handle])}>{off ? "Put back" : "Leave out"}</button>}</li>; })}</ul></Card>}
          {file && (!p.posted_at || !!notes.length) && <Card title="Comments">{notes.map((n) => <div key={n.id} className="flex gap-2.5 pt-2.5">{video && <button type="button" onClick={() => player.current?.jump(n.at_seconds)} aria-label={`Go to ${clock(n.at_seconds)}`} className="focus-ring num h-fit rounded-[6px] bg-[#ececf0] px-[7px] py-1 text-[13px] font-extrabold">{clock(n.at_seconds)}</button>}<span className="min-w-0"><b>{n.author_id === userId ? "You" : "Your side"}</b>{n.done_at && <span className="ml-2 text-[13px] font-bold text-[#1a5a2e]">Done</span>}<span className="block break-words">{n.body}</span></span></div>)}
            {!p.posted_at && <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}><input value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={() => player.current?.pause()} maxLength={1000} aria-label="Write a comment" placeholder={video ? `Comment at ${clock(now)}` : many ? `Comment on slide ${slide}` : "Say what to change"} className={`${field} min-w-0 flex-1`} /><button type="submit" disabled={!draft.trim()} className="focus-ring min-h-[46px] rounded-[10px] bg-[#17171b] px-4 font-bold text-white disabled:opacity-50">Add</button></form>}</Card>}
          {can("names") && !!p.makers.length && <Card title="Who made it">{p.makers.map((m) => <PersonRow key={m.name + m.job} name={m.name} job={m.job} />)}</Card>}
          {!!steps.length && <Card title="What has happened"><ol className="mt-1">{steps.map((s, i) => <li key={i} className="border-t border-[#ececf0] py-2.5"><span className="block"><b>{s.who}</b> {s.what}</span><span className="text-[13px] text-[#5d6070]">{stamp(s.at)}</span></li>)}</ol></Card>}
        </div>
      </div>
    </Page>
  );
}
