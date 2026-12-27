import { useState } from "react";
import { ListCard, Metric } from "@/components/system";
import { SALES_STAGES, STAGE_LABEL, type Opportunity, type SalesActivity, type SalesFollowup, type SalesOffer, type SalesStage } from "@/lib/sales";
import { daysLate } from "@/lib/phoneDeals";
import { followList, whenGroup } from "@/lib/salesPages";

const money = (v: number) => Math.round(v).toLocaleString("en-GB");
const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kampala" });
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const OPEN = SALES_STAGES.filter((s) => s !== "won" && s !== "lost");

/** What Sales sees first on a computer: what to do now, the dearest late step on top. */
export function SalesToday({ deals, offers, followups, activities, openDeal, goTo }: { deals: Opportunity[]; offers: SalesOffer[]; followups: SalesFollowup[]; activities: SalesActivity[]; openDeal: (id: string) => void; goTo: (tab: string) => void }) {
  const open = deals.filter((o) => o.status === "open"), value = new Map(deals.map((o) => [o.id, o.value_ugx]));
  const steps = followList(deals, followups);
  const now = steps.filter((x) => whenGroup(x.at) !== "Coming up").sort((a, b) => Number(whenGroup(b.at) === "Late") - Number(whenGroup(a.at) === "Late") || (value.get(b.dealId) ?? 0) - (value.get(a.dealId) ?? 0));
  const next = steps.filter((x) => whenGroup(x.at) === "Coming up").slice(0, 8);
  const week = Date.now() - 7 * 864e5;
  const talks = activities.filter((a) => ["call", "meeting", "email", "whatsapp"].includes(a.kind) && Date.parse(a.occurred_at) > week).length;
  const sent = new Set(offers.filter((f) => ["approved", "sent"].includes(f.status) && open.some((o) => o.id === f.opportunity_id)).map((f) => f.opportunity_id)).size;
  const row = (x: (typeof steps)[number]) => {
    const late = whenGroup(x.at) === "Late", v = value.get(x.dealId) ?? 0;
    return { key: x.key, title: x.who, sub: `${x.what}, ${late ? "was due" : "due"} ${day(x.at)}`, tag: late ? `Late ${days(daysLate(x.at))}` : whenGroup(x.at) === "Today" ? "Today" : "Coming up", tone: late ? ("stop" as const) : ("amber" as const), amount: v ? money(v) : undefined, action: <button type="button" className="tab-btn focus-ring" onClick={() => openDeal(x.dealId)}>Open deal</button> };
  };
  return (
    <>
      <div className="mb-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="To do now" value={now.length} tone={now.length ? "signal" : "default"} />
        <Metric label="Open deals, worth" value={money(open.reduce((a, o) => a + o.value_ugx, 0))} hint={`${open.length} open`} />
        <Metric label="Conversations in 7 days" value={talks} tone={talks ? "default" : "signal"} />
        <Metric label="Deals with a price in hand" value={sent} tone={sent || !open.length ? "default" : "signal"} />
      </div>
      <ListCard title="Do these now" rows={now.map(row)} group={(r) => (r.tag?.startsWith("Late") ? "Late" : r.tag)} empty="Nothing is due today. Look at the board and add a next step to a quiet deal." />
      {!!next.length && <ListCard title="Coming up" rows={next.map(row)} group={() => undefined} empty="" />}
      <div className="flex flex-wrap gap-2"><button type="button" className="tab-btn focus-ring" onClick={() => goTo("leads")}>See new leads</button><button type="button" className="tab-btn focus-ring" onClick={() => goTo("renewals")}>See renewals</button></div>
    </>
  );
}

/** Every open deal by stage. Move one with its button, or drag it. */
export function DealsBoard({ deals, openDeal, move }: { deals: Opportunity[]; openDeal: (id: string) => void; move: (o: Opportunity, s: SalesStage) => Promise<boolean> }) {
  const [held, setHeld] = useState(""), [over, setOver] = useState<SalesStage | "">(""), [busy, setBusy] = useState("");
  const open = deals.filter((o) => o.status === "open"), closed = deals.filter((o) => o.status !== "open");
  const go = async (o: Opportunity, s: SalesStage) => { if (busy || o.stage === s) return; setBusy(o.id); await move(o, s); setBusy(""); };
  return (
    <>
      <section className="surface mb-3.5 p-4 md:p-5">
        <h2 className="mb-3 text-lg font-extrabold tracking-tight">Open deals</h2>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {OPEN.map((s, i) => {
            const list = open.filter((o) => o.stage === s), after = OPEN[i + 1];
            return (
              <div key={s} onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver("")} onDrop={(e) => { e.preventDefault(); setOver(""); const o = open.find((x) => x.id === held); if (o) go(o, s); }} className={`flex min-h-80 min-w-36 flex-1 flex-col gap-2 rounded-lg p-2 ${over === s ? "bg-signal/10" : "bg-paper-sunken"}`}>
                <div className="px-1"><div className="flex justify-between text-sm font-bold"><h3>{STAGE_LABEL[s]}</h3><span className="num">{list.length}</span></div><p className="num text-xs text-ink-soft">UGX {money(list.reduce((a, o) => a + o.value_ugx, 0))}</p></div>
                {list.map((o) => {
                  const late = daysLate(o.next_action_at);
                  return (
                    <article key={o.id} draggable onDragStart={() => setHeld(o.id)} onDragEnd={() => setHeld("")} className={`surface cursor-grab overflow-hidden !p-0 ${busy === o.id ? "opacity-50" : ""}`}>
                      <button type="button" onClick={() => openDeal(o.id)} className="focus-ring block w-full p-3 text-left">
                        <span className="block text-sm font-bold leading-snug">{o.organisation_name}</span>
                        <span className="num mt-1 block text-[15px] font-extrabold">{o.value_ugx ? money(o.value_ugx) : "No price yet"}</span>
                        <span className="mt-0.5 block text-xs text-ink-soft">{o.probability}% chance. {o.next_action}</span>
                        <span className={`mt-2 inline-block rounded px-2 py-1 text-xs font-bold ${late ? "bg-signal/10 text-signal" : "bg-paper-sunken text-ink-soft"}`}>{late ? `Late ${days(late)}` : `Due ${day(o.next_action_at)}`}</span>
                      </button>
                      {after && <button type="button" disabled={!!busy} onClick={() => go(o, after)} className="focus-ring block min-h-10 w-full border-t border-rule px-3 text-left text-xs font-bold text-signal">Move to {STAGE_LABEL[after].toLowerCase()}</button>}
                    </article>
                  );
                })}
                {!list.length && <p className="px-1 text-sm text-ink-soft">Nothing here</p>}
              </div>
            );
          })}
        </div>
      </section>
      <ListCard title="Won and lost" empty="No deal has been closed yet." rows={closed.map((o) => ({ key: o.id, title: o.organisation_name, sub: o.status === "won" ? `Won ${o.won_at ? day(o.won_at) : ""}` : o.lost_reason ? `Lost: ${o.lost_reason}` : "Lost, no reason given", tag: STAGE_LABEL[o.stage], tone: o.status === "won" ? "lime" : "stop", amount: o.value_ugx ? money(o.value_ugx) : undefined, action: <button type="button" className="tab-btn focus-ring" onClick={() => openDeal(o.id)}>Open deal</button> }))} />
    </>
  );
}
