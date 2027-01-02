import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { VIEW_CHANNEL } from "@/components/client/ClientLayout";
import { START_HIDDEN, loadClient, type Part } from "@/lib/clientApp";
import { cn } from "@/lib/utils";

type Row = [Part | "approve", string, string];
const GROUPS: [string, Row[]][] = [
  ["Their posts", [["cal", "Calendar", "What goes out and when"], ["approve", "They say yes to posts", "Off means we sign posts off"], ["caption", "They can change captions", "Off means they comment instead"]]],
  ["Results", [["results", "Views and growth", "Their month, next to last month"], ["saying", "What people are saying", "Comments we picked out"]]],
  ["Working together", [["plans", "Plans and vision boards", "Only what you marked as sent"], ["shoots", "Shoot days", "The time and what to prepare"], ["ideas", "Send ideas", "They land in your ideas list"]]],
  ["Our team and our work", [["names", "Team names on posts", "Who filmed it and who edited it"], ["crew", "Team names on shoots", "Off means they see only how many are coming"], ["history", "History of each post", "Uploaded, sent, approved, posted"]]],
  ["Business", [["money", "Invoices and payments", "Also set per person, by the client"], ["files", "Files and downloads", "Finished videos, logo, contract"]]],
];
const SETS: [string, Part[]][] = [["Everything", []], ["Posts and results", ["money", "plans", "ideas", "files", "names", "history"]], ["Results only", ["cal", "caption", "plans", "shoots", "ideas", "money", "files", "names", "crew", "history"]]];
const VIEWS: [string, string][] = [["/", "Home"], ["/calendar", "Calendar"], ["/results", "Results"], ["/more", "More"]];
const same = (a: Part[], b: Part[]) => a.length === b.length && a.every((x) => b.includes(x));

/** What one client sees in their app, with their app beside it. */
export default function ClientViewControl({ id, name, mayChange, onApproves }: { id: string; name: string; mayChange: boolean; onApproves?: (v: boolean) => void }) {
  const [hidden, setHidden] = useState<Part[]>(START_HIDDEN), [approves, setApproves] = useState(false), [ready, setReady] = useState<boolean | null>(null), [view, setView] = useState("/"), [alive, setAlive] = useState(false), [slow, setSlow] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null), last = useRef({ hidden, approves }); last.current = { hidden, approves };
  const show = useCallback((go?: string) => frame.current?.contentWindow?.postMessage({ type: VIEW_CHANNEL, ...last.current, go }, location.origin), []);
  useEffect(() => { loadClient(id).then((c) => { if (c) { setHidden(c.hidden); setApproves(c.approves); setReady(c.ready); } }).catch((e) => toast.error((e as Error).message)); }, [id]);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 15000), hear = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === `${VIEW_CHANNEL}:ready`) { setAlive(true); show(); } }; addEventListener("message", hear); return () => { clearTimeout(t); removeEventListener("message", hear); }; }, [show]);
  useEffect(() => { show(); }, [hidden, approves, show]);

  const save = async (h: Part[], a: boolean) => {
    if (!mayChange) return toast("Ask a founder or the client's account manager to change this.");
    if (!ready) return toast("This is ready once the database update has been run.");
    const was = { hidden, approves };
    setHidden(h); setApproves(a);
    const { error } = await supabase.rpc("client_view_set" as never, { _resident: id, _hidden: h, _approves: a } as never);
    if (error) { setHidden(was.hidden); setApproves(was.approves); return toast.error(error.message); }
    if (a !== was.approves) onApproves?.(a);
  };
  const n = hidden.length + (approves ? 0 : 1);
  return (
    <div className="flex flex-wrap items-start gap-8">
      <div className="min-w-0 flex-[999_1_480px]">
        <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em]">What {name} sees</h2>
        <p className="mt-1.5 max-w-[60ch] text-ink-soft">Turn something off and it leaves their app. The phone shows the change as you make it.</p>
        {ready === false && <p role="status" className="mt-4 rounded-lg bg-acc-amber-soft px-4 py-3 font-semibold text-acc-amber">The switches work as soon as the database update has been run.</p>}
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Start from">{SETS.map(([t, h]) => { const on = same(h, hidden); return <button key={t} type="button" aria-pressed={on} onClick={() => save(h, t === "Results only" ? false : approves)} className={cn("focus-ring min-h-[46px] rounded-[9px] border px-[18px] font-bold", on ? "border-transparent bg-[#17171b] text-white" : "border-rule-strong bg-paper-raised")}>{t}</button>; })}</div>
        <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,290px),1fr))] items-start gap-4">
          {GROUPS.map(([g, rows]) => <section key={g} className="rounded-xl border border-rule bg-paper-raised px-5 pb-2 pt-4"><h3 className="mb-1.5 text-[17px] font-extrabold">{g}</h3>
            {rows.map(([k, t, note]) => { const on = k === "approve" ? approves : !hidden.includes(k); return <button key={k} type="button" role="switch" aria-checked={on} onClick={() => (k === "approve" ? save(hidden, !approves) : save(on ? [...hidden, k] : hidden.filter((x) => x !== k), approves))} className="focus-ring flex min-h-[62px] w-full items-center justify-between gap-3.5 border-t border-rule py-2 text-left"><span><b className="block font-bold">{t}</b><span className="text-[13px] text-ink-soft">{note}</span></span><span aria-hidden className={cn("round relative h-7 w-[46px] shrink-0 rounded-full transition-colors", on ? "bg-[#1d6b35]" : "bg-[#8b8d99]")}><span className={cn("round absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white transition-[left]", on ? "left-[21px]" : "left-[3px]")} /></span></button>; })}</section>)}
        </div>
        <section className="mt-4 rounded-xl bg-[#17171b] p-5 text-white"><h3 className="text-[17px] font-extrabold">Never shown, and no switch for it</h3><p className="mt-1.5 max-w-[74ch]">Our notes and remarks to each other, staff phone numbers, what we pay crew and talent, videos we have not finished, and anything about another client. These stay out of the history too, even when it is on.</p></section>
      </div>
      <aside aria-label="Their app, live" className="w-[390px] max-w-full shrink-0">
        <div className="mb-3 flex items-baseline justify-between"><b className="text-[17px] font-extrabold">Their app, right now</b><span className="text-ink-soft">{n ? `${n} turned off` : "Everything on"}</span></div>
        <div className="mb-3 flex gap-2" role="group" aria-label="Show this screen">{VIEWS.filter(([k]) => !((k === "/calendar" && hidden.includes("cal")) || (k === "/results" && hidden.includes("results")))).map(([k, t]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setView(k); show(k); }} className={cn("focus-ring min-h-11 flex-1 rounded-[9px] border px-2 font-bold", view === k ? "border-transparent bg-[#17171b] text-white" : "border-rule-strong bg-paper-raised")}>{t}</button>)}</div>
        <div className="relative h-[780px] overflow-hidden rounded-[28px] bg-[#f3f3f5] shadow-[0_0_0_1px_#d5d6dd,0_18px_40px_#17171b24]">
          <iframe ref={frame} src={`/client-view/${id}`} title={`${name}, their app`} className="h-full w-full border-0" />
          {!alive && slow && <div className="absolute inset-0 grid place-content-center gap-3 bg-[#f3f3f5] px-8 text-center text-[#17171b]"><b>It did not open here</b><a href={`/client-view/${id}`} target="_blank" rel="noreferrer" className="font-bold text-[#b3241b]">Open their app in a new tab</a></div>}
        </div>
        <a href={`/client-view/${id}`} target="_blank" rel="noreferrer" className="focus-ring mt-3 inline-flex min-h-11 items-center gap-2 font-bold text-signal">Open it full size <ExternalLink className="h-4 w-4" aria-hidden /></a>
      </aside>
    </div>
  );
}
