import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAct, useClient } from "@/components/client/ctx";
import { Card, Page, Soft, Toggle, btn, field } from "@/components/client/kit";
import { tell, type Person } from "@/lib/clientApp";
import { cn } from "@/lib/utils";

export default function ClientPeople() {
  const { c, base, can, refresh, preview } = useClient(), act = useAct(), lead = preview || !!c.me?.owner, [adding, setAdding] = useState(false), [who, setWho] = useState(""), [mail, setMail] = useState(""), [sent, setSent] = useState(false);
  if (!c.ready) return <Navigate to={base} replace />;
  const set = async (p: Person, k: Partial<Person>) => { const n = { ...p, ...k }; if (await act(() => tell("client_person_set", { _id: p.id, _posts: n.posts, _approve: n.approve, _money: n.money }))) refresh(); };
  const rule = async (r: "any" | "all") => { if (r !== c.approval && await act(() => tell("client_rule_set", { _rule: r }))) refresh(); };
  const ask = async () => { if (await act(() => tell("client_ask", { _kind: "person", _text: `${who.trim()}, ${mail.trim()}` }))) { setSent(true); setAdding(false); setWho(""); setMail(""); } };
  return (
    <Page title="People and access" sub="Your side" back={`${base}/more`}>
      <p>{lead ? "You decide who on your side can do what." : `${c.people.find((p) => p.owner)?.name ?? "The person who leads your account"} decides who can do what.`}</p>
      <div className="grid gap-[14px] md:grid-cols-2 md:items-start md:gap-[18px]">
        {c.people.map((p) => { const fixed = !lead || p.owner; return <Card key={p.id}><b className="text-[17px]">{p.name}</b><span className="mb-3 block text-[#5d6070]">{[p.owner ? "Leads your account" : p.joined ? "On your team" : "Invited, not signed in yet", p.me ? "that is you" : ""].filter(Boolean).join(", ")}</span>
          <Toggle name="See posts and results" on={p.posts} disabled={fixed} set={(v) => set(p, { posts: v, approve: v && p.approve })} /><Toggle name="Say yes to posts" on={p.approve} disabled={fixed} set={(v) => set(p, { approve: v, posts: v || p.posts })} />{can("money") && <Toggle name="See money" on={p.money} disabled={fixed} set={(v) => set(p, { money: v })} />}</Card>; })}
        {c.approves && <Card><b>Who must say yes to a post?</b><div className="mt-2.5 grid grid-cols-2 gap-2">{([["any", "Any one of us"], ["all", "All of us"]] as const).map(([k, t]) => <button key={k} type="button" disabled={!lead} aria-pressed={c.approval === k} onClick={() => rule(k)} className={cn("focus-ring min-h-12 rounded-[10px] border border-[#c9cad2] px-2 font-bold", c.approval === k ? "bg-[#17171b] text-white" : "bg-white")}>{t}</button>)}</div></Card>}
        {adding && <Card title="Who should we add?"><Soft className="mt-1">We set up their login and send it to them.</Soft><label className="mt-3 block font-bold">Name<input value={who} onChange={(e) => setWho(e.target.value)} autoComplete="off" className={`${field} mt-1.5`} /></label><label className="mt-3 block font-bold">Email<input type="email" value={mail} onChange={(e) => setMail(e.target.value)} autoComplete="off" className={`${field} mt-1.5`} /></label><button type="button" disabled={!who.trim() || !/\S+@\S+\.\S+/.test(mail)} onClick={ask} className={`${btn.red} mt-3.5 w-full`}>Ask for their login</button></Card>}
      </div>
      {!adding && lead && <button type="button" onClick={() => { setSent(false); setAdding(true); }} className={`${btn.ink} w-full md:w-fit`}>{sent ? "Asked. Add another" : "Add someone"}</button>}
    </Page>
  );
}
