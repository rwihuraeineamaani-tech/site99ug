import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useClient } from "@/components/client/ctx";
import { Art, Card, Dark, Page, Soft, Wait, btn } from "@/components/client/kit";
import { loadSayings, num, numbersLine, results, sortHome, viewsOf, whenOf, type Saying } from "@/lib/clientApp";
import { downloadMonthPdf, loadMonthMetrics, monthLabel, monthStart, openStorageFile, prevMonth, TARGET_LABEL, type MonthMetrics } from "@/lib/clientMonth";
import { monthDays } from "@/lib/clientViews";

type Report = { id: string; month: string; summary: string | null; file_path: string | null; file_name: string | null };
const Bar = ({ name, now, of }: { name: string; now: number; of: number }) => <div className="mt-3"><div className="flex justify-between gap-3"><span>{name}</span><b className="num">{num(now)} of {num(of)}</b></div><div className="mt-1.5 h-2.5 overflow-hidden rounded-[5px] bg-[#ececf0]"><div className="h-full rounded-[5px] bg-[#c62a20]" style={{ width: `${of ? Math.min(100, (now / of) * 100) : 0}%` }} /></div></div>;

export default function ClientResults() {
  const { c, posts, base, can } = useClient(), [says, setSays] = useState<Saying[]>([]), [reports, setReports] = useState<Report[]>([]), [m, setM] = useState<MonthMetrics | null>(null), [all, setAll] = useState(false);
  const saying = can("saying");
  useEffect(() => { if (saying) loadSayings(c.id).then(setSays).catch(() => undefined); else setSays([]); }, [c.id, saying]);
  useEffect(() => {
    void supabase.from("client_reports" as never).select("id, month, summary, file_path, file_name").eq("resident_id" as never, c.id as never).eq("published" as never, true as never).order("month" as never, { ascending: false }).then(({ data }) => setReports((data as unknown as Report[]) ?? []));
    loadMonthMetrics(c.id, monthStart(new Date())).then(setM).catch(() => undefined);
  }, [c.id]);
  if (!posts) return <Page title="Results" sub="Are people watching?"><Wait /></Page>;
  const r = results(posts), top = Math.max(1, ...r.bars.map((b) => b.views)), { live } = sortHome(posts, c), learned = reports.find((x) => x.summary?.trim()), days = monthDays(), targets = (m?.targets ?? []).filter((t) => t.target);
  const pdf = async (month: string, s: string | null) => { try { const [now, was] = await Promise.all([loadMonthMetrics(c.id, month), loadMonthMetrics(c.id, prevMonth(month)).catch(() => null)]); downloadMonthPdf(c.name, month, now, was, s); } catch (e) { toast.error((e as Error).message); } };
  return (
    <Page title="Results" sub="Are people watching?">
      <div className="flex flex-col gap-[14px] md:grid md:grid-cols-2 md:items-start md:gap-[18px]">
        <div className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
          <Dark label="Views">
            {r.any ? <><p className="font-semibold text-[#c9cbd4]">Views in {r.name}</p><b className="num block text-[46px] font-extrabold leading-[1.1] tracking-[-0.04em]">{num(r.views)}</b>{r.change && <p className={`mt-0.5 font-bold ${r.up ? "text-[#8fdca6]" : "text-[#ffd08a]"}`}>{r.change}</p>}
              <div className="mt-4 flex h-[110px] items-end gap-2.5" role="img" aria-label={r.bars.map((b) => `${b.label} ${num(b.views)}`).join(", ")}>{r.bars.map((b) => <div key={b.month} className="flex h-full flex-1 flex-col justify-end gap-1.5 text-center"><div className="rounded-t-[5px]" style={{ height: `${Math.max(4, Math.round((b.views / top) * 84))}px`, background: b.month === r.month ? "#e5483c" : "#5b5e6b" }} /><span className="text-[13px] font-bold">{b.label}</span></div>)}</div></>
              : <><h2 className="text-[22px] font-extrabold tracking-[-0.02em]">No views counted yet</h2><p className="mt-1.5 text-[#c9cbd4]">Your team fills them in about ten days after each post goes out.</p></>}
          </Dark>
          {learned && <Card title="What we learned"><p className="mt-1.5 whitespace-pre-line">{learned.summary}</p></Card>}
          {r.any && r.best && <Link to={`${base}/post/${r.best.id}`} className="focus-ring flex gap-[14px] rounded-[14px] bg-white p-4 md:px-[22px] md:py-5"><Art p={r.best} className="h-24 w-[72px] rounded-[9px]" /><span><span className="text-[13px] text-[#5d6070]">Your best post</span><b className="block text-[17px] leading-[1.25]">{r.best.title}</b><span className="mt-1.5 block">{numbersLine(r.best)}</span></span></Link>}
          {!!says.length && <Card title="What people are saying">{says.slice(0, 6).map((s, i) => <div key={s.id} className={`py-3 ${i ? "border-t border-[#ececf0]" : ""}`}><p>"{s.body}"</p>{s.done ? <p className="mt-1 text-[13px] font-bold text-[#1d6b35]">We have seen to it</p> : s.kind === "question" || s.kind === "lead" ? <Link to={`${base}/chat`} className="focus-ring mt-2 inline-flex min-h-11 items-center rounded-[10px] bg-[#fbe6c0] px-3.5 font-bold text-[#6b4200]">Tell us what to answer</Link> : <p className="mt-1 text-[13px] text-[#5d6070]">On {s.title}</p>}</div>)}</Card>}
        </div>
        <div className="flex min-w-0 flex-col gap-[14px] md:gap-[18px]">
          <Card title="This month">{targets.map((t) => <Bar key={t.metric} name={TARGET_LABEL[t.metric] ?? t.metric} now={t.actual ?? 0} of={Number(t.target)} />)}<Bar name="Days gone" now={days.gone} of={days.total} />{!targets.length && <Soft className="mt-3">Your targets show here once you agree them with your team.</Soft>}</Card>
          {!!live.length && <Card title="Every post" side={<span className="num text-[#5d6070]">{live.length}</span>}><ul className="mt-1.5">{(all ? live : live.slice(0, 5)).map((p) => <li key={p.id} className="border-t border-[#ececf0]"><Link to={`${base}/post/${p.id}`} className="focus-ring flex items-center gap-3 rounded-md py-2.5"><Art p={p} className="h-14 w-11 rounded-[7px]" /><span className="min-w-0 flex-1"><b className="line-clamp-2 leading-[1.25]">{p.title}</b><span className="text-[13px] text-[#5d6070]">{whenOf(p)}</span></span><span className="text-right"><b className="num block">{viewsOf(p) != null ? num(viewsOf(p) as number) : "Not yet"}</b><span className="text-[13px] text-[#5d6070]">views</span></span></Link></li>)}</ul>{live.length > 5 && <button type="button" onClick={() => setAll(!all)} className={`${btn.grey} mt-2 w-full`}>{all ? "Show fewer" : `See all ${live.length}`}</button>}</Card>}
          <Card title="Reports to keep"><ul className="mt-1.5">{[...new Set([prevMonth(monthStart(new Date())), ...reports.map((x) => x.month)])].sort().reverse().slice(0, 6).map((mo) => { const f = reports.find((x) => x.month === mo); return <li key={mo} className="flex min-h-[56px] items-center justify-between gap-3 border-t border-[#ececf0]"><b>{monthLabel(mo)}</b><button type="button" className={btn.grey} onClick={() => (f?.file_path ? void openStorageFile(f.file_path, f.file_name ?? undefined) : void pdf(mo, f?.summary ?? null))}>{f?.file_path ? "Open" : "Save PDF"}</button></li>; })}</ul></Card>
        </div>
      </div>
    </Page>
  );
}
