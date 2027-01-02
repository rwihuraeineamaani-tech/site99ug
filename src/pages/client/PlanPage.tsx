import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAct, useClient } from "@/components/client/ctx";
import { Card, Dark, Page, Soft, Wait, btn, field } from "@/components/client/kit";
import { loadPlansFor, tell, type SharedPlan } from "@/lib/clientApp";
import { showStored } from "@/lib/files";
import { PLAN_BUCKET, periodName } from "@/lib/plans";
import { goalProgress, loadClientActuals, monthOf, type Goal } from "@/lib/strategy";

const isPic = (f: { name: string; type?: string }) => /^image\//.test(f.type ?? "") || /\.(png|jpe?g|webp)$/i.test(f.name);
function Looks({ p }: { p: SharedPlan }) {
  const pics = p.files.filter(isPic), docs = p.files.filter((f) => !isPic(f)), [urls, setUrls] = useState<Record<string, string>>({}), key = pics.map((f) => f.path).join("|");
  useEffect(() => { if (key) void supabase.storage.from(PLAN_BUCKET).createSignedUrls(key.split("|"), 3600).then(({ data }) => setUrls(Object.fromEntries((data ?? []).filter((x) => x.signedUrl).map((x) => [x.path as string, x.signedUrl])))); }, [key]);
  if (!p.files.length && !p.link) return null;
  return <Card title={p.kind === "board" ? "The look" : "The plan itself"}>{!!pics.length && <div className="mt-2.5 grid grid-cols-4 gap-2">{pics.slice(0, 8).map((f) => <button key={f.path} type="button" aria-label={`Open ${f.name}`} onClick={() => showStored(PLAN_BUCKET, f.path, f.name)} className="focus-ring h-[92px] overflow-hidden rounded-[8px] bg-[#ececf0] md:h-[130px]">{urls[f.path] && <img src={urls[f.path]} alt="" className="h-full w-full object-cover" />}</button>)}</div>}
    {docs.map((f) => <div key={f.path} className="flex min-h-[56px] items-center justify-between gap-3 border-b border-[#ececf0] last:border-0"><b className="min-w-0 truncate">{f.name.replace(/[-_]+/g, " ").replace(/\.\w+$/, "")}</b><button type="button" className={btn.grey} onClick={() => showStored(PLAN_BUCKET, f.path, p.title)}>Open</button></div>)}{p.link && <a href={p.link} target="_blank" rel="noreferrer" className={`${btn.grey} mt-2`}>Open the link</a>}</Card>;
}
export default function ClientPlan() {
  const { c, base, can } = useClient(), act = useAct(), [plans, setPlans] = useState<SharedPlan[] | null>(null), [goals, setGoals] = useState<Goal[]>([]), [now, setNow] = useState<Record<string, number>>({}), [map, setMap] = useState(false), [asking, setAsking] = useState<string | null>(null), [why, setWhy] = useState("");
  const load = useCallback(() => { loadPlansFor(c.id).then(setPlans).catch(() => setPlans([])); }, [c.id]);
  useEffect(load, [load]);
  useEffect(() => {
    void supabase.from("client_goals").select("*").eq("resident_id", c.id).eq("review_state", "approved").order("sort").then(({ data }) => setGoals((data as unknown as Goal[]) ?? []));
    void supabase.from("strategy_maps").select("id").eq("resident_id", c.id).eq("review_state", "approved").limit(1).then(({ data }) => setMap(!!data?.length));
    loadClientActuals(c.id, monthOf(new Date().toISOString())).then(setNow).catch(() => undefined);
  }, [c.id]);
  const say = async (p: SharedPlan, yes: boolean) => { if (await act(() => tell("client_answer_plan", { _id: p.id, _yes: yes, _note: yes ? null : why }))) { setAsking(null); setWhy(""); load(); } }, mayAnswer = c.me?.approve ?? true;
  return (
    <Page title="Your plan" sub="And the vision board" back={`${base}/more`}>
      {!plans ? <Wait /> : (
        <div className="flex flex-col gap-[14px] md:grid md:grid-cols-2 md:items-start md:gap-[18px]">
          {!plans.length && <Dark><h2 className="text-[22px] font-extrabold tracking-[-0.02em]">Your plan is being made</h2><p className="mt-1.5">You will see it here as soon as your team shares it.</p></Dark>}
          {plans.map((p) => <div key={p.id} className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
            <Dark><p className="text-[#c9cbd4]">{[p.kind === "board" ? "Vision board" : "Content plan", periodName(p.starts_on, p.ends_on), p.version ? `version ${p.version}` : ""].filter(Boolean).join(", ")}</p><b className="mt-1 block text-[24px] font-extrabold leading-[1.2] tracking-[-0.02em]">{p.title}</b>
              {p.status === "approved" ? <p className="mt-3.5 grid min-h-[50px] place-items-center rounded-[10px] bg-[#1d6b35] text-[16px] font-extrabold">You said yes to this</p> : p.status === "changes" ? <p className="mt-3.5 rounded-[10px] bg-[#7a4b00] px-4 py-3 font-bold">We are changing it. You will see the new version here.</p>
                : !mayAnswer ? null : asking === p.id ? <><textarea autoFocus rows={3} value={why} onChange={(e) => setWhy(e.target.value)} aria-label="What should change?" placeholder="What should change?" className={`${field} mt-3.5 resize-none`} /><div className="mt-2.5 flex gap-2.5"><button type="button" className={`${btn.line} flex-1`} onClick={() => setAsking(null)}>Go back</button><button type="button" disabled={!why.trim()} className={`${btn.red} flex-1`} onClick={() => say(p, false)}>Send it</button></div></>
                : <div className="mt-3.5 flex flex-wrap gap-2.5"><button type="button" className={`${btn.red} flex-1`} onClick={() => say(p, true)}>Say yes to this plan</button><button type="button" className={`${btn.line} max-md:w-full`} onClick={() => setAsking(p.id)}>Ask for changes</button></div>}</Dark>
            <Looks p={p} />
            {p.note && <Card title={(p.version ?? 1) > 1 ? `What changed in version ${p.version}` : "About this plan"}><p className="mt-1.5 whitespace-pre-line">{p.note}</p></Card>}
          </div>)}
          <div className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
            <Card title="What we are aiming for">{!goals.length ? <Soft className="mt-1.5">Your goals show here once we agree them together.</Soft> : goals.map((g) => { const n = g.metric === "custom" ? null : now[g.metric] ?? null, k = goalProgress(g, n); return <div key={g.id} className="mt-3"><div className="flex justify-between gap-3"><b>{g.title}</b>{n != null && g.target_value != null && <span className="num shrink-0">{n.toLocaleString("en-GB")} of {g.target_value.toLocaleString("en-GB")}</span>}</div>{k != null && <div className="mt-1.5 h-2.5 overflow-hidden rounded-[5px] bg-[#ececf0]"><div className="h-full rounded-[5px]" style={{ width: `${Math.round(k * 100)}%`, background: k >= 1 ? "#1d6b35" : "#c62a20" }} /></div>}</div>; })}</Card>
            {map && <Card title="Your strategy map"><Soft className="mb-3 mt-1">How everything we make fits together.</Soft><Link to={`${base}/strategy`} className={btn.grey}>Open the map</Link></Card>}
            {can("ideas") && <Link to={`${base}/ideas`} className={`${btn.line} w-full`}>Send an idea</Link>}
          </div>
        </div>
      )}
    </Page>
  );
}
