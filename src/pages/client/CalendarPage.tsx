import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAct, useClient } from "@/components/client/ctx";
import { useShootsOf } from "@/components/client/useShoots";
import { Art, Card, Page, Soft, Tag, Wait, btn } from "@/components/client/kit";
import { dayOf, hour, longDay, look, tell, timeOf, TONE, type Post } from "@/lib/clientApp";
import { kampalaDay } from "@/lib/portalSchedule";
import { cn } from "@/lib/utils";

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
export default function ClientCalendarPage() {
  const { c, posts, base, can } = useClient(), act = useAct(), today = kampalaDay(new Date()), shoots = useShootsOf(c.id, can("shoots"));
  const [month, setMonth] = useState(today.slice(0, 7)), [day, setDay] = useState<string | null>(null), [asked, setAsked] = useState<string[]>([]);
  const by = useMemo(() => { const m = new Map<string, Post[]>(); (posts ?? []).forEach((p) => { const d = dayOf(p); if (d) m.set(d, [...(m.get(d) ?? []), p]); }); return m; }, [posts]);
  const title = longDay(`${month}-15`, { month: "long", ...(month.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) }), step = (n: number) => { const [y, m] = month.split("-").map(Number); setMonth(new Date(Date.UTC(y, m - 1 + n, 15)).toISOString().slice(0, 7)); setDay(null); };
  const shot = (d: string) => shoots?.filter((s) => s.shoot_date === d && s.status !== "cancelled") ?? [], days = [...by.keys(), ...(shoots ?? []).map((s) => s.shoot_date as string)].filter((d) => d.startsWith(month)).sort();
  const on = day ?? (month === today.slice(0, 7) ? days.find((d) => d >= today) ?? today : days[0] ?? `${month}-01`), list = by.get(on) ?? [], films = shot(on);
  const lead = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7, count = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  const loose = (posts ?? []).filter((p) => !dayOf(p) && !p.posted_at && !p.cancelled_at), arrow = "focus-ring grid h-11 w-11 place-items-center rounded-[10px]";
  const move = async (p: Post) => { if (await act(() => tell("client_ask", { _kind: "move", _text: `${p.title}, now on ${longDay(on)}`, _path: `/app/post/${p.id}` }))) setAsked((a) => [...a, p.id]); };
  const dot = (d: string) => { const p = (by.get(d) ?? []).filter((x) => !x.cancelled_at), order = ["red", "amber", "green", "blue", "grey"] as const; return [...order.filter((t) => p.some((x) => look(x, c).tone === t)).slice(0, 2).map((t) => TONE[t].dot), ...(shot(d).length ? ["#2c6fd6"] : [])]; };
  return (
    <Page title={title} sub="What goes out and when">
      {!posts ? <Wait /> : (
        <div className="flex flex-col gap-[14px] md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-start md:gap-[18px]">
          <Card className="!p-3 md:!p-5" label="Month">
            <div className="mb-1 flex items-center justify-between"><button type="button" onClick={() => step(-1)} aria-label="Month before" className={arrow}><ChevronLeft className="h-5 w-5" aria-hidden /></button><button type="button" onClick={() => { setMonth(today.slice(0, 7)); setDay(today); }} className="focus-ring min-h-11 rounded-md px-3 font-bold text-[#b3241b]">{month === today.slice(0, 7) ? "Today" : "Back to today"}</button><button type="button" onClick={() => step(1)} aria-label="Month after" className={arrow}><ChevronRight className="h-5 w-5" aria-hidden /></button></div>
            <div className="grid grid-cols-7 gap-[3px]">
              {DOW.map((d, i) => <span key={i} className="py-1 text-center text-[12px] font-bold text-[#5d6070]">{d}</span>)}
              {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
              {Array.from({ length: count }, (_, i) => { const d = `${month}-${String(i + 1).padStart(2, "0")}`, dots = dot(d), n = (by.get(d) ?? []).length + shot(d).length; return <button key={d} type="button" onClick={() => setDay(d)} aria-pressed={d === on} aria-label={`${longDay(d)}, ${n ? `${n} ${n === 1 ? "thing" : "things"}` : "nothing"}`} className={cn("focus-ring flex h-[50px] flex-col items-center justify-center gap-1 rounded-[8px] font-bold md:h-[68px]", d === on ? "bg-[#17171b] text-white" : d === today ? "bg-[#ececf0]" : "hover:bg-[#f3f3f5]")}><span>{i + 1}</span><span className="flex h-[7px] gap-[3px]">{dots.map((x, k) => <i key={k} className="round h-[7px] w-[7px] rounded-full" style={{ background: x }} />)}</span></button>; })}
            </div>
            <p className="mx-1 mb-0.5 mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-[#5d6070]">{[...(c.approves ? [["#e5483c", "Needs you"]] : []), ["#2f8a4b", "Ready or live"], ["#7b8090", "Being made"], ...(can("shoots") ? [["#2c6fd6", "Shoot"]] : [])].map(([x, t]) => <span key={t} className="inline-flex items-center gap-1.5"><i className="round h-2 w-2 rounded-full" style={{ background: x }} />{t}</span>)}</p>
          </Card>
          <div className="flex min-w-0 flex-col gap-[14px]">
            <Card title={longDay(on)}>
              {list.map((p) => <div key={p.id} className="border-t border-[#ececf0] pb-1 pt-3 first-of-type:border-0"><Link to={`${base}/post/${p.id}`} className="focus-ring flex items-center gap-3 rounded-md"><Art p={p} className="h-14 w-11 rounded-[7px]" /><span className="min-w-0 flex-1"><b className={cn("line-clamp-2 leading-[1.25]", p.cancelled_at && !p.posted_at && "line-through")}>{p.title}</b><span className="text-[13px] text-[#5d6070]">{[look(p, c).text, timeOf(p)].filter(Boolean).join(", ")}</span></span></Link>
                {!p.posted_at && !p.cancelled_at && on >= today && c.ready && <button type="button" disabled={asked.includes(p.id)} onClick={() => move(p)} className={`${btn.line} mt-3 !min-h-[46px] w-full !text-[15px]`}>{asked.includes(p.id) ? "Asked. We will confirm the new day" : "Ask to move it to another day"}</button>}</div>)}
              {films.map((s) => <Link key={s.id} to={`${base}/shoots/${s.id}`} className="focus-ring mt-2 block rounded-md"><b>Shoot{s.call_time ? ` at ${hour(s.call_time)}` : ""}</b><span className="block text-[#5d6070]">{s.location || "Place to be confirmed"}</span></Link>)}
              {!list.length && !films.length && <><Soft className="mt-2">Nothing on this day.{can("ideas") && on >= today ? " Want something here?" : ""}</Soft>{can("ideas") && on >= today && <Link to={`${base}/ideas?day=${on}`} className={`${btn.line} mt-3 !min-h-[46px] w-full !text-[15px]`}>Send an idea for this day</Link>}</>}
            </Card>
            {!!loose.length && <Card title="Being made, no day yet" side={<span className="num text-[#5d6070]">{loose.length}</span>}><ul className="mt-1.5">{loose.slice(0, 12).map((p) => <li key={p.id} className="border-t border-[#ececf0]"><Link to={`${base}/post/${p.id}`} className="focus-ring flex items-center gap-3 rounded-md py-2.5"><Art p={p} className="h-14 w-11 rounded-[7px]" /><b className="line-clamp-2 min-w-0 flex-1 leading-[1.25]">{p.title}</b><Tag l={look(p, c)} /></Link></li>)}</ul>{loose.length > 12 && <Soft className="pt-2">And {loose.length - 12} more.</Soft>}</Card>}
          </div>
        </div>
      )}
    </Page>
  );
}
