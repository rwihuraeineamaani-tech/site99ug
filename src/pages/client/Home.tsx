import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import MoneyScreen from "@/components/portal/MoneyScreen";
import { MoneyInside } from "@/pages/client/Money";
import { useClient } from "@/components/client/ctx";
import { Art, Card, Dark, Page, Soft, Tag, Wait, btn } from "@/components/client/kit";
import { appsOf, dayOf, hour, isVideo, longDay, look, num, results, sortHome, TONE, whenOf, type Post } from "@/lib/clientApp";
import { finalCaption } from "@/lib/postReview";
import { kampalaDay } from "@/lib/portalSchedule";
import { useShootsOf } from "@/components/client/useShoots";

const hello = () => { const h = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Kampala" })); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export default function ClientHome() {
  const { c, posts, base, can } = useClient();
  const today = kampalaDay(new Date()), shoots = useShootsOf(c.id, can("shoots"));
  const [steps, setSteps] = useState<{ status: string }[]>([]);
  useEffect(() => { void supabase.from("resident_onboarding_steps").select("status").eq("resident_id", c.id).then(({ data }) => setSteps((data as { status: string }[]) ?? [])); }, [c.id]);
  const me = c.people.find((p) => p.me)?.name.split(" ")[0], title = me ? `${hello()}, ${me}` : hello();
  if (!posts) return <Page title={title} sub={c.name}><Wait /></Page>;

  const { need, next, live } = sortHome(posts, c, today), first = need[0], rest = next.length ? next.slice(0, 3) : live.slice(0, 3);
  const r = results(posts), shoot = shoots?.find((s) => s.shoot_date && s.shoot_date >= today && s.status !== "cancelled"), ready = shoot?.needs.filter((n) => n.status === "needed").length ?? 0;
  const left = steps.filter((s) => !["done", "complete", "not_needed"].includes(s.status)).length;
  const monday = plus(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7)), busy = (from: string) => posts.some((p) => !p.cancelled_at && (dayOf(p) ?? "") >= from && (dayOf(p) ?? "") <= plus(from, 6));
  const start = new Date(`${today}T12:00:00Z`).getUTCDay() % 6 === 0 && busy(plus(monday, 7)) ? plus(monday, 7) : monday, week = Array.from({ length: 7 }, (_, i) => plus(start, i));
  const open = (p: Post) => `${base}/post/${p.id}`;

  return (
    <Page title={title} sub={c.name}>
      {first ? (
        <Dark label="Needs you" className="!p-4 md:!p-[22px]">
          <div className="flex gap-[14px] md:gap-6">
            <Art p={first} className="h-32 w-24 rounded-[10px] md:h-[314px] md:w-[236px] md:rounded-[11px]" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-[13px] font-bold text-[#ffb9b2] md:text-[15px]">{need.length === 1 ? "This one needs your yes" : `${need.length} posts need your yes`}</span>
              <h2 className="mt-1 line-clamp-4 text-[20px] font-extrabold leading-[1.2] tracking-[-0.02em] md:text-[27px] md:leading-[1.15]">{first.title}</h2>
              <p className="mt-auto text-[13px] text-[#c9cbd4] md:mt-1.5 md:text-[15px]">{dayOf(first) ? `Goes out ${whenOf(first, today).replace(/^To/, "to")}` : "Day to be confirmed"}<span className="max-md:hidden">{appsOf(first) && ` on ${appsOf(first)}`}</span></p>
              <p className="mt-4 line-clamp-4 max-w-[52ch] whitespace-pre-line max-md:hidden">{finalCaption(first)}</p>
              <div className="mt-auto flex gap-2.5 pt-[18px] max-md:hidden"><Link to={open(first)} className={btn.red}>{isVideo(first) ? "Watch and answer" : "Look and answer"}</Link></div>
            </div>
          </div>
          <Link to={open(first)} className={`${btn.red} mt-[14px] w-full md:hidden`}>{isVideo(first) ? "Watch and answer" : "Look and answer"}</Link>
        </Dark>
      ) : (
        <Dark green label="Needs you" className="!p-5"><h2 className="text-[22px] font-extrabold tracking-[-0.02em]">{c.approves ? "Nothing needs you" : next.length ? "Your next posts are planned" : "Nothing needs you"}</h2><p className="mt-1.5">{next.length ? "We will tell you when there is something new." : "We are working on what comes next. You will see it here first."}</p></Dark>
      )}

      {left > 0 && <Card title="Getting started"><p className="mt-1.5">{steps.length - left} of {steps.length} steps are done.</p><div className="mt-3 h-2.5 overflow-hidden rounded-[5px] bg-[#ececf0]"><div className="h-full rounded-[5px] bg-[#c62a20]" style={{ width: `${((steps.length - left) / steps.length) * 100}%` }} /></div></Card>}

      {can("cal") && !!rest.length && (
        <Card label={next.length ? "Going out next" : "Just posted"} title={next.length ? "Going out next" : "Just posted"} side={<Link to={`${base}/calendar`} className={btn.word}>Calendar</Link>} className="md:hidden">
          <ul className="mt-1.5">{rest.map((p) => <li key={p.id} className="border-t border-[#ececf0]"><Link to={open(p)} className="focus-ring flex items-center gap-3 rounded-md py-2.5"><Art p={p} className="h-14 w-11 rounded-[7px]" /><span className="min-w-0 flex-1"><span className="line-clamp-2 font-bold leading-[1.25]">{p.title}</span><span className="mt-0.5 block text-[13px] text-[#5d6070]">{whenOf(p, today)}</span></span><Tag l={look(p, c)} /></Link></li>)}</ul>
        </Card>
      )}
      {can("cal") && (
        <Card label="Week" title={start === monday ? "This week" : "Next week"} side={<span className="text-[#5d6070]">{longDay(week[0], week[0].slice(0, 7) === week[6].slice(0, 7) ? { day: "numeric" } : { day: "numeric", month: "long" })} to {longDay(week[6], { day: "numeric", month: "long" })}</span>} className="max-md:hidden">
          <div className="-mx-1 overflow-x-auto px-1"><div className="mt-3.5 grid min-w-[700px] grid-cols-7 gap-2.5">{week.map((d) => { const mine = posts.filter((p) => dayOf(p) === d && !p.cancelled_at), p = mine[0], l = p && look(p, c); return (
            <div key={d} className="min-w-0"><span className={`mb-1.5 block text-[13px] font-bold ${d === today ? "text-[#b3241b]" : "text-[#5d6070]"}`}>{longDay(d, { weekday: "short", day: "numeric" })}</span>
              {p && l ? <Link to={open(p)} className="focus-ring block rounded-[9px]"><Art p={p} className="h-28 w-full rounded-[9px]" /><b className="mt-[7px] line-clamp-3 text-[13px] leading-[1.3]">{p.title}</b><span className="text-[13px] font-bold" style={{ color: TONE[l.tone].fg }}>{l.text}{mine.length > 1 ? `, ${mine.length - 1} more` : ""}</span></Link> : <div className="h-28 rounded-[9px] bg-[#f3f3f5]" />}</div>); })}</div></div>
        </Card>
      )}

      <div className="contents md:grid md:grid-cols-[repeat(auto-fit,minmax(260px,1fr))] md:gap-[18px]">
        {can("results") && r.any && (
          <Link to={`${base}/results`} className="focus-ring block rounded-[14px] bg-white p-4 md:px-[22px] md:py-5">
            <span className="block text-[13px] text-[#5d6070] md:text-[15px]">Views in {r.name}</span>
            <span className="flex flex-wrap items-baseline gap-x-2.5 md:block"><b className="num text-[34px] font-extrabold leading-[1.15] tracking-[-0.03em] md:block md:text-[42px]">{num(r.views)}</b>{r.change && <b className={r.up ? "text-[#1d6b35]" : "text-[#7a4b00]"}>{r.change}</b>}</span>
            {r.best && <span className="mt-1.5 line-clamp-2">Best was {r.best.title}.</span>}
          </Link>
        )}
        {shoot?.shoot_date && (
          <Link to={`${base}/shoots/${shoot.id}`} className="focus-ring flex items-center gap-[14px] rounded-[14px] bg-white p-4 md:block md:px-[22px] md:py-5">
            <span className="hidden text-[#5d6070] md:block">Next shoot</span><b className="hidden text-[24px] font-extrabold leading-tight tracking-[-0.02em] md:block">{longDay(shoot.shoot_date)}{shoot.call_time ? `, ${hour(shoot.call_time)}` : ""}</b>
            <span className="mt-2.5 hidden md:block">{ready ? `${ready} ${ready === 1 ? "thing" : "things"} to get ready: ${shoot.needs.filter((n) => n.status === "needed").slice(0, 2).map((n) => n.item).join(", ")}.` : shoot.location || "Nothing to get ready."}</span>
            <span className="w-[54px] shrink-0 overflow-hidden rounded-[9px] bg-[#17171b] py-1.5 text-center text-white md:hidden"><span className="block text-[12px] font-bold">{longDay(shoot.shoot_date, { month: "short" })}</span><b className="num text-[22px] leading-[1.1]">{Number(shoot.shoot_date.slice(8))}</b></span>
            <span className="md:hidden"><b className="block text-[16px]">Your next shoot{shoot.call_time ? `, ${hour(shoot.call_time)}` : ""}</b><span className="text-[#5d6070]">{ready ? `${ready} ${ready === 1 ? "thing" : "things"} to get ready` : shoot.location || "Nothing to get ready"}</span></span>
          </Link>
        )}
        {can("money") && <Card className="max-md:hidden"><Soft>Money</Soft><b className="mb-3.5 block text-[24px] font-extrabold leading-tight tracking-[-0.02em]">Closed until you open it</b><MoneyScreen label="Open money" title="Money" note="What you pay and what you get">{() => <MoneyInside />}</MoneyScreen></Card>}
      </div>
    </Page>
  );
}
