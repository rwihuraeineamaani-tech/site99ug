import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Metric, SectionHeading, StatusChip, formatUGX } from "@/components/system";
import { supabase } from "@/integrations/supabase/client";
import { PLATFORMS, accuracy, estimateImpact, estimateReturn, learnRates, type Platform } from "@/lib/forecast";
import { num, placeName, type CT, type Campaign, type Forecast, type Res, type Result, type Save, type Talent } from "@/lib/talent";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
const btn = "hero-ink focus-ring inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-[15px] font-bold";
const field = "field min-h-11 text-base mt-1";
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "no date");

export function Campaigns({ talent, campaigns, ct, results, forecasts, residents, canManage, save, tName, rName }: { talent: Talent[]; campaigns: Campaign[]; ct: CT[]; results: Result[]; forecasts: Forecast[]; residents: Res[]; canManage: boolean; save: Save; tName: (id: string | null) => string; rName: (id: string | null) => string }) {
  const blank = { name: "", resident_id: "", objective: "", budget_ugx: "", starts_on: "", ends_on: "", platforms: [] as string[] };
  const [f, setF] = useState(blank);
  const [open, setOpen] = useState<string | null>(null), [making, setMaking] = useState(false);
  const [slot, setSlot] = useState({ talent_id: "", fee_ugx: "", posts: "1" });
  const [res, setRes] = useState({ talent_id: "", platform: "instagram", reach: "", impressions: "", engagements: "", clicks: "", conversions: "", revenue_ugx: "" });
  const add = async () => {
    if (!f.name) return toast.error("Name the campaign");
    if (await save(db.from("campaigns").insert({ ...f, resident_id: f.resident_id || null, budget_ugx: num(f.budget_ugx), starts_on: f.starts_on || null, ends_on: f.ends_on || null }), "Campaign created")) { setF(blank); setMaking(false); }
  };
  return (
    <>
      {canManage && !making && <button type="button" className={`${btn} mb-4 max-md:w-full`} onClick={() => setMaking(true)}>New campaign</button>}
      {canManage && making && (
        <div className="surface rounded-2xl p-5 mb-8 grid gap-3 md:grid-cols-4">
          <label className="text-sm text-ink-soft">Name<input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="text-sm text-ink-soft">Client<select className={field} value={f.resident_id} onChange={(e) => setF({ ...f, resident_id: e.target.value })}><option value="">—</option>{residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="text-sm text-ink-soft">Budget (UGX)<input className={field} inputMode="numeric" value={f.budget_ugx} onChange={(e) => setF({ ...f, budget_ugx: e.target.value })} /></label>
          <label className="text-sm text-ink-soft">Objective<input className={field} placeholder="awareness, sales…" value={f.objective} onChange={(e) => setF({ ...f, objective: e.target.value })} /></label>
          <label className="text-sm text-ink-soft">Starts<input className={field} type="date" value={f.starts_on} onChange={(e) => setF({ ...f, starts_on: e.target.value })} /></label>
          <label className="text-sm text-ink-soft">Ends<input className={field} type="date" value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} /></label>
          <div className="text-sm text-ink-soft">Platforms<div className="mt-2 flex flex-wrap gap-1">{PLATFORMS.map((p) => <button key={p} type="button" onClick={() => setF({ ...f, platforms: f.platforms.includes(p) ? f.platforms.filter((x) => x !== p) : [...f.platforms, p] })} className={`tab-btn focus-ring ${f.platforms.includes(p) ? "hero-ink" : ""}`}>{placeName(p)}</button>)}</div></div>
          <button className={btn} onClick={add}>Create the campaign</button>
        </div>
      )}
      <div className="grid gap-4">
        {campaigns.map((c) => {
          const people = ct.filter((x) => x.campaign_id === c.id);
          const rs = results.filter((r) => r.campaign_id === c.id);
          const tot = (k: keyof Result) => rs.reduce((a, r) => a + (Number(r[k]) || 0), 0);
          const fc = forecasts.find((x) => x.campaign_id === c.id);
          return (
            <section key={c.id} className="surface rounded-2xl p-5">
              <div className="flex flex-wrap items-center gap-3">
                <button className="display text-lg text-left" onClick={() => setOpen(open === c.id ? null : c.id)}>{c.name}</button>
                <StatusChip value={c.status} tone={c.status === "live" ? "teal" : c.status === "done" ? "pending" : "amber"} />
                <span className="text-sm text-ink-soft">{rName(c.resident_id)}, {day(c.starts_on)} to {day(c.ends_on)}, {c.platforms.map(placeName).join(", ")}</span>
                <span className="ml-auto num text-sm">{formatUGX(c.budget_ugx)}</span>
                {canManage && <select className="field text-sm w-auto" value={c.status} onChange={(e) => save(db.from("campaigns").update({ status: e.target.value }).eq("id", c.id), "Updated")}>{["planning", "live", "done", "cancelled"].map((s) => <option key={s}>{s}</option>)}</select>}
              </div>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-6 gap-2 text-sm text-ink-soft">
                <span>reach {tot("reach").toLocaleString()}{fc?.outputs.reach ? ` (forecast ${fc.outputs.reach.toLocaleString()})` : ""}</span>
                <span>engagements {tot("engagements").toLocaleString()}</span>
                <span>clicks {tot("clicks").toLocaleString()}</span>
                <span>sales {tot("conversions").toLocaleString()}</span>
                <span>revenue {formatUGX(tot("revenue_ugx"))}</span>
                <span>{people.length} talent</span>
              </div>
              {open === c.id && (
                <div className="mt-5 grid gap-6 lg:grid-cols-2">
                  <div>
                    <div className="text-ink-soft mb-2">Talent on this campaign</div>
                    <ul className="text-sm space-y-1">{people.map((p) => <li key={p.id}>{tName(p.talent_id)}, {p.posts} posts, {formatUGX(p.fee_ugx)}</li>)}{!people.length && <li className="text-ink-soft">None yet.</li>}</ul>
                    {canManage && (
                      <div className="mt-3 flex flex-wrap gap-2 items-end">
                        <select className="field text-sm w-40" value={slot.talent_id} onChange={(e) => setSlot({ ...slot, talent_id: e.target.value })}><option value="">Talent</option>{talent.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                        <input className="field text-sm w-28" placeholder="Fee" value={slot.fee_ugx} onChange={(e) => setSlot({ ...slot, fee_ugx: e.target.value })} />
                        <input className="field text-sm w-20" placeholder="Posts" value={slot.posts} onChange={(e) => setSlot({ ...slot, posts: e.target.value })} />
                        <button className={btn} onClick={async () => { if (!slot.talent_id) return; if (await save(db.from("campaign_talent").insert({ campaign_id: c.id, talent_id: slot.talent_id, fee_ugx: num(slot.fee_ugx), posts: Math.max(1, num(slot.posts)) }), "Added")) setSlot({ talent_id: "", fee_ugx: "", posts: "1" }); }}>Add</button>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-ink-soft mb-2">Record results</div>
                    {canManage ? (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <select className="field text-sm" value={res.platform} onChange={(e) => setRes({ ...res, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p} value={p}>{placeName(p)}</option>)}</select>
                        <select className="field text-sm" value={res.talent_id} onChange={(e) => setRes({ ...res, talent_id: e.target.value })}><option value="">Whole campaign</option>{people.map((p) => <option key={p.id} value={p.talent_id}>{tName(p.talent_id)}</option>)}</select>
                        {(["reach", "impressions", "engagements", "clicks", "conversions", "revenue_ugx"] as const).map((k) => <input key={k} className="field text-sm" placeholder={k === "revenue_ugx" ? "revenue UGX" : k === "conversions" ? "sales" : k} value={res[k]} onChange={(e) => setRes({ ...res, [k]: e.target.value })} />)}
                        <button className={btn} onClick={async () => { if (await save(db.from("campaign_results").insert({ campaign_id: c.id, talent_id: res.talent_id || null, platform: res.platform, reach: num(res.reach), impressions: num(res.impressions), engagements: num(res.engagements), clicks: num(res.clicks), conversions: num(res.conversions), revenue_ugx: num(res.revenue_ugx) }), "Results saved")) setRes({ ...res, reach: "", impressions: "", engagements: "", clicks: "", conversions: "", revenue_ugx: "" }); }}>Save results</button>
                      </div>
                    ) : <p className="text-sm text-ink-soft">Results are recorded by the Talent Director.</p>}
                  </div>
                </div>
              )}
            </section>
          );
        })}
        {!campaigns.length && <p className="text-sm text-ink-soft">No campaigns yet.</p>}
      </div>
    </>
  );
}

export function Forecasts({ talent, campaigns, ct, results, forecasts, canManage, save, cName }: { talent: Talent[]; campaigns: Campaign[]; ct: CT[]; results: Result[]; forecasts: Forecast[]; canManage: boolean; save: Save; cName: (id: string | null) => string }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [plats, setPlats] = useState<Platform[]>(["instagram"]);
  const [posts, setPosts] = useState("2");
  const [boost, setBoost] = useState("0");
  const [campaignId, setCampaignId] = useState("");
  const [ret, setRet] = useState({ clickRate: "1", conversionRate: "3", orderValue: "50000" });

  const followersByCampaign = useMemo(() => {
    const m: Record<string, number> = {};
    ct.forEach((x) => (m[x.campaign_id] = (m[x.campaign_id] ?? 0) + (talent.find((t) => t.id === x.talent_id)?.followers_total ?? 0)));
    return m;
  }, [ct, talent]);
  const learned = learnRates(results, followersByCampaign);
  const chosen = talent.filter((t) => picked.includes(t.id));
  const impact = estimateImpact({ talent: chosen.map((t) => ({ name: t.name, followers: t.followers_total, fee: t.day_rate_ugx })), platforms: plats, posts: num(posts), extraBudget: num(boost), learned });
  const scen = estimateReturn({ budget: impact.cost, reach: impact.reach, clickRate: num(ret.clickRate) / 100, conversionRate: num(ret.conversionRate) / 100, orderValue: num(ret.orderValue) });

  const compare = talent.filter((t) => t.active).map((t) => {
    const o = estimateImpact({ talent: [{ name: t.name, followers: t.followers_total, fee: t.day_rate_ugx }], platforms: plats, posts: 1, extraBudget: 0, learned });
    const past = results.filter((r) => r.talent_id === t.id);
    return { t, o, pastReach: past.reduce((a, r) => a + r.reach, 0) };
  }).sort((a, b) => (a.o.cpm || Infinity) - (b.o.cpm || Infinity));

  const saveForecast = () => save(db.from("campaign_forecasts").insert({
    campaign_id: campaignId || null,
    name: campaignId ? cName(campaignId) : `Forecast ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`,
    inputs: { talent: picked, platforms: plats, posts: num(posts), boost: num(boost), ...ret },
    outputs: { reach: impact.reach, engagements: impact.engagements, cost: impact.cost, cpm: impact.cpm, cpe: impact.cpe },
  }), "Forecast saved");

  return (
    <div className="grid gap-12">
      <section>
        <SectionHeading index="01" title="Campaign impact estimator" hint={`using ${impact.source}`} />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface rounded-2xl p-5 grid gap-4">
            <div className="text-sm text-ink-soft">Talent<div className="mt-2 flex flex-wrap gap-1">{talent.map((t) => <button key={t.id} onClick={() => setPicked(picked.includes(t.id) ? picked.filter((x) => x !== t.id) : [...picked, t.id])} className={`tab-btn focus-ring ${picked.includes(t.id) ? "hero-ink" : ""}`}>{t.name}</button>)}{!talent.length && <span>Add talent to the roster first.</span>}</div></div>
            <div className="text-sm text-ink-soft">Platforms<div className="mt-2 flex flex-wrap gap-1">{PLATFORMS.map((p) => <button key={p} onClick={() => setPlats(plats.includes(p) ? plats.filter((x) => x !== p) : [...plats, p])} className={`tab-btn focus-ring ${plats.includes(p) ? "hero-ink" : ""}`}>{placeName(p)}</button>)}</div></div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm text-ink-soft">Posts each<input className={field} inputMode="numeric" value={posts} onChange={(e) => setPosts(e.target.value)} /></label>
              <label className="text-sm text-ink-soft">Paid boost (UGX)<input className={field} inputMode="numeric" value={boost} onChange={(e) => setBoost(e.target.value)} /></label>
            </div>
          </div>
          <div className="surface rounded-2xl p-5">
            <div className="grid grid-cols-2 gap-3">
              <Metric label="Expected reach" value={impact.reach.toLocaleString()} />
              <Metric label="Engagements" value={impact.engagements.toLocaleString()} />
              <Metric label="Cost per 1,000 views" value={formatUGX(impact.cpm)} />
              <Metric label="Cost per engagement" value={formatUGX(impact.cpe)} />
            </div>
            <div className="mt-4 text-ink-soft">How this was worked out</div>
            <ul className="mt-2 space-y-1 text-sm text-ink-soft">{impact.working.map((w) => <li key={w}>· {w}</li>)}</ul>
            {canManage && (
              <div className="mt-4 flex flex-wrap gap-2 items-center">
                <select className="field text-sm w-48" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}><option value="">Not linked to a campaign</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <button className={btn} onClick={saveForecast}>Save the forecast</button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section>
        <SectionHeading index="02" title="Return estimator" hint={`budget ${formatUGX(impact.cost)}, reach ${impact.reach.toLocaleString()}`} />
        <div className="surface rounded-2xl p-5">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-sm text-ink-soft">Click rate (% of reach)<input className={field} value={ret.clickRate} onChange={(e) => setRet({ ...ret, clickRate: e.target.value })} /></label>
            <label className="text-sm text-ink-soft">Conversion rate (% of clicks)<input className={field} value={ret.conversionRate} onChange={(e) => setRet({ ...ret, conversionRate: e.target.value })} /></label>
            <label className="text-sm text-ink-soft">Average order value (UGX)<input className={field} value={ret.orderValue} onChange={(e) => setRet({ ...ret, orderValue: e.target.value })} /></label>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {scen.map((s) => (
              <div key={s.label} className="rounded-xl border border-hairline p-4">
                <div className="text-ink-soft">{s.label}</div>
                <div className="mt-2 text-sm">{s.clicks.toLocaleString()} clicks, {s.sales.toLocaleString()} sales</div>
                <div className="display text-xl mt-1">{formatUGX(s.revenue)}</div>
                <div className={`text-sm ${s.roi < 0 ? "text-signal" : "text-ink-soft"}`}>return {(s.roi * 100).toFixed(0)}%</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-soft">Low and high scale the click and conversion rates by 0.6× and 1.4×. Return = (revenue − cost) ÷ cost.</p>
        </div>
      </section>

      <section>
        <SectionHeading index="03" title="Talent comparison" hint="one post each, cheapest reach first" />
        <ul className="surface rounded-2xl divide-y divide-rule">
          {compare.map(({ t, o, pastReach }) => (
            <li key={t.id} className="px-5 py-3 grid grid-cols-2 md:grid-cols-5 gap-2 text-sm">
              <span className="font-medium">{t.name}</span>
              <span className="text-ink-soft">{t.followers_total.toLocaleString()} followers</span>
              <span className="text-ink-soft">≈ {o.reach.toLocaleString()} reach</span>
              <span className="num">{formatUGX(o.cpm)} / 1,000</span>
              <span className="text-sm text-ink-soft">{pastReach ? `past reach ${pastReach.toLocaleString()}` : "no past results"}</span>
            </li>
          ))}
          {!compare.length && <li className="px-5 py-3 text-sm text-ink-soft">No talent to compare yet.</li>}
        </ul>
      </section>

      <section>
        <SectionHeading index="04" title="Forecast vs actual" hint="how close our estimates were" />
        <ul className="surface rounded-2xl divide-y divide-rule">
          {forecasts.filter((f) => f.campaign_id).map((f) => {
            const actual = results.filter((r) => r.campaign_id === f.campaign_id).reduce((a, r) => a + r.reach, 0);
            const acc = accuracy(f.outputs.reach ?? 0, actual);
            return (
              <li key={f.id} className="px-5 py-3 flex flex-wrap gap-3 text-sm">
                <span className="font-medium">{f.name}</span>
                <span className="text-ink-soft">forecast {(f.outputs.reach ?? 0).toLocaleString()}, actual {actual.toLocaleString()}</span>
                <StatusChip value={actual ? `${acc >= 0 ? "+" : ""}${(acc * 100).toFixed(0)}%` : "waiting for results"} tone={!actual ? "pending" : Math.abs(acc) <= 0.2 ? "teal" : "amber"} />
              </li>
            );
          })}
          {!forecasts.some((f) => f.campaign_id) && <li className="px-5 py-3 text-sm text-ink-soft">Save a forecast linked to a campaign, then record results to see how accurate it was.</li>}
        </ul>
        <p className="mt-3 text-sm text-ink-soft">Once two or more campaigns have results, the estimator switches from standard defaults to our own reach and engagement rates.</p>
      </section>
    </div>
  );
}
