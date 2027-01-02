import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Download } from "lucide-react";
import ShootRating from "@/components/clientspace/ShootRating";
import MoneyScreen from "@/components/portal/MoneyScreen";
import { useAct, useClient } from "@/components/client/ctx";
import { useShootsOf } from "@/components/client/useShoots";
import { Card, Dark, Page, PersonRow, Soft, Wait, btn } from "@/components/client/kit";
import { hour, longDay, tell } from "@/lib/clientApp";
import { kampalaDay } from "@/lib/portalSchedule";
import { clientCost, downloadShootBrief, loadShootBrief, ugx, type ShootBrief } from "@/lib/shootBriefPdf";
import { cn } from "@/lib/utils";

type Brief = ShootBrief & { crew_count?: number };
function Day({ id }: { id: string }) {
  const { c, can } = useClient(), act = useAct(), [b, setB] = useState<Brief | null>(null), [err, setErr] = useState("");
  useEffect(() => { setB(null); setErr(""); loadShootBrief(id).then((x) => setB(x as Brief)).catch((e) => setErr((e as Error).message)); }, [id]);
  if (err) return <Card><p>{err}</p></Card>;
  if (!b) return <Wait />;
  const needs = b.needs.filter((n) => n.visible_to_client && n.status !== "provided" && n.payer === "client").concat(b.needs.filter((n) => n.visible_to_client && n.status === "provided" && n.payer === "client")), cost = clientCost(b), past = (b.shoot_date ?? "9") < kampalaDay(new Date()), crew = can("crew") ? b.crew : [], n = b.crew_count ?? b.crew.length;
  const tick = async (x: string, on: boolean) => { if (await act(() => tell("client_need_ready", { _id: x, _on: on }))) setB({ ...b, needs: b.needs.map((k) => (k.id === x ? { ...k, status: on ? "ready" : "needed" } : k)) }); };
  return (
    <>
      <Dark><p className="text-[#c9cbd4]">{b.shoot_date ? longDay(b.shoot_date) : "Day to be confirmed"}</p><b className="block text-[28px] font-extrabold leading-tight tracking-[-0.02em]">{b.status === "cancelled" ? "This shoot was cancelled" : past ? "This one is done" : b.call_time ? `We arrive at ${hour(b.call_time)}` : "Time to be confirmed"}</b><p className="mt-1">{b.location || "Place to be confirmed"}</p></Dark>
      <div className="grid gap-[14px] md:grid-cols-2 md:items-start md:gap-[18px]">
        {!past && <Card title="Please get ready">{!needs.length ? <Soft className="mt-1.5">Nothing. We bring everything.</Soft> : needs.map((x) => { const on = x.status !== "needed"; return <button key={x.id} type="button" role="checkbox" aria-checked={on} disabled={x.status === "provided" || !c.ready} onClick={() => tick(x.id, !on)} className="focus-ring flex min-h-[52px] w-full items-center gap-3 border-b border-[#ececf0] py-2 text-left last:border-0"><span className={cn("grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] border-2", on ? "border-[#1d6b35] bg-[#1d6b35]" : "border-[#8b8d99] bg-white")}>{on && <Check className="h-4 w-4 text-white" strokeWidth={4} aria-hidden />}</span><span>{x.item}{x.qty > 1 ? `, ${x.qty}` : ""}{x.note && <span className="block text-[13px] text-[#5d6070]">{x.note}</span>}</span></button>; })}
          {cost > 0 && can("money") && <div className="mt-3"><MoneyScreen quiet label="See your costs" title="Your costs for this shoot" note={b.shoot_date ? longDay(b.shoot_date) : ""}>{() => <Card className="mx-auto max-w-[640px]">{needs.filter((x) => x.unit_price_ugx > 0).map((x) => <p key={x.id} className="flex justify-between gap-4 border-b border-[#ececf0] py-3"><span>{x.item}, {x.qty}</span><span className="num">{ugx(x.qty * x.unit_price_ugx)}</span></p>)}<p className="flex justify-between gap-4 pt-3 font-extrabold"><span>Total</span><span className="num">{ugx(cost)}</span></p></Card>}</MoneyScreen></div>}</Card>}
        <Card title={past ? "What we filmed" : "What we will film"}>{!b.items.length ? <Soft className="mt-1.5">To be confirmed.</Soft> : <ul className="mt-1">{b.items.map((i) => <li key={i.ref_no} className="border-b border-[#ececf0] py-2.5 font-bold last:border-0">{i.title}</li>)}</ul>}</Card>
        {!past && <Card title="Who is coming">{crew.length ? [...new Map(crew.map((x) => [x.name, x])).values()].map((x) => <PersonRow key={x.name} name={x.name} job={crew.filter((y) => y.name === x.name).map((y) => y.role).filter((v, k, a) => a.indexOf(v) === k).join(", ")} />) : <p className="mt-1.5">{n ? `${n} ${n === 1 ? "person" : "people"} from Site 99.` : "We will confirm the team."}</p>}</Card>}
        {past && b.status === "done" && <Card title="How did it go?"><div className="mt-2"><ShootRating dayId={id} residentId={c.id} status={b.status} /></div></Card>}
      </div>
      <button type="button" onClick={() => void downloadShootBrief({ ...b, crew }, "client")} className={`${btn.line} w-full md:w-fit`}><Download className="h-4 w-4" aria-hidden /> Save the plan for the day</button>
    </>
  );
}
export default function ClientShoots() {
  const { id } = useParams(), { c, base } = useClient(), list = useShootsOf(c.id), today = kampalaDay(new Date());
  const live = (list ?? []).filter((s) => s.status !== "cancelled"), next = live.find((s) => (s.shoot_date as string) >= today), show = id ?? next?.id, rest = [...live.filter((s) => s.id !== show && (s.shoot_date as string) >= today), ...live.filter((s) => s.id !== show && (s.shoot_date as string) < today).reverse()].slice(0, 12);
  return (
    <Page title={id && id !== next?.id ? "Shoot day" : "Next shoot"} sub="So nobody is surprised" back={`${base}/more`}>
      {!list ? <Wait /> : show ? <Day id={show} /> : <Dark><b className="block text-[22px] font-extrabold">No shoot booked yet</b><p className="mt-1.5">We will tell you as soon as there is a day.</p></Dark>}
      {!!rest.length && <Card title="Other shoots"><ul className="mt-1">{rest.map((s) => <li key={s.id} className="border-b border-[#ececf0] last:border-0"><Link to={`${base}/shoots/${s.id}`} className="focus-ring flex min-h-[56px] items-center justify-between gap-3 rounded-md"><b>{longDay(s.shoot_date as string, { weekday: "short", day: "numeric", month: "long", ...((s.shoot_date as string).slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) })}</b><span className="truncate text-[#5d6070]">{(s.shoot_date as string) < today ? "Done" : s.location || "Coming"}</span></Link></li>)}</ul></Card>}
    </Page>
  );
}
