import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAct, useClient } from "@/components/client/ctx";
import { Card, Page, Soft, btn, field } from "@/components/client/kit";
import { ideaParts, longDay, tell } from "@/lib/clientApp";

type Idea = { id: string; title: string; stage: string; declined_note: string | null; created_at: string };
const SAY: Record<string, [string, string]> = { Idea: ["We have it", "#5d6070"], Approved: ["Yes, we are making it", "#1d6b35"], Crewed: ["Yes, we are making it", "#1d6b35"], Scheduled: ["We have a day to film it", "#1d6b35"], Shooting: ["We are filming it", "#1d6b35"], Editing: ["We are editing it", "#1d6b35"], Review: ["Almost ready", "#1d6b35"], Handover: ["Ready to go out", "#1d6b35"], Posted: ["It is live", "#1d6b35"], Archived: ["Not this time", "#98201a"], Rejected: ["Not this time", "#98201a"] };

export default function ClientIdeas() {
  const { c, base, preview } = useClient(), act = useAct(), [q] = useSearchParams(), day = q.get("day"), [text, setText] = useState(""), [list, setList] = useState<Idea[] | null>(null), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const load = useCallback(async () => {
    const { data } = preview ? await supabase.from("content_items").select("id, title, stage, declined_note, created_at").eq("resident_id", c.id).eq("source" as never, "client" as never).order("created_at", { ascending: false }) : await supabase.rpc("my_client_ideas" as never);
    setList((data as unknown as Idea[]) ?? []);
  }, [c.id, preview]);
  useEffect(() => { void load(); }, [load]);
  const send = async () => { const p = ideaParts(text); if (!p.title) return; setBusy(true); if (await act(() => tell("client_suggest_idea", { _title: p.title, _description: [p.body, day ? `For ${longDay(day)}` : ""].filter(Boolean).join("\n") || null, _ref: p.link, _month: day ? `${day.slice(0, 7)}-01` : null }))) { setText(""); setSent(true); void load(); } setBusy(false); };
  return (
    <Page title="Send an idea" sub="We read every one" back={`${base}/more`}>
      <div className="grid gap-[14px] md:grid-cols-2 md:items-start md:gap-[18px]">
        <Card><label className="block text-[17px] font-extrabold">What should we make?{day && <span className="block text-[13px] font-medium text-[#5d6070]">For {longDay(day)}</span>}<textarea rows={5} value={text} onChange={(e) => { setText(e.target.value); setSent(false); }} placeholder="A sentence is enough. You can paste a link you like." className={`${field} mt-2.5 resize-none font-medium`} /></label><button type="button" disabled={busy || (!text.trim() && !sent)} onClick={() => text.trim() && void send()} className={`${btn.red} mt-3 w-full`}>{sent && !text ? "Sent. Thank you" : "Send it"}</button></Card>
        <Card title="Ideas you sent">{list === null ? <Soft className="mt-2">Opening</Soft> : !list.length ? <Soft className="mt-2">None yet. The first one is often the best.</Soft> : <ul>{list.map((i) => { const [w, k] = SAY[i.stage] ?? ["We have it", "#5d6070"]; return <li key={i.id} className="border-b border-[#ececf0] py-2.5 last:border-0"><b className="block">{i.title}</b><span className="block font-bold" style={{ color: k }}>{w}</span>{i.declined_note && <span className="block text-[#5d6070]">{i.declined_note}</span>}</li>; })}</ul>}</Card>
      </div>
    </Page>
  );
}
