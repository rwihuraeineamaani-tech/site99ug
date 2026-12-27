import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { calStatus, type CalItem } from "@/lib/clientCalendar";
import { TARGET_LABEL } from "@/lib/clientMonth";
import { monthDays, viewsByMonth, type ViewItem } from "@/lib/clientViews";
import { kampalaDay } from "@/lib/portalSchedule";

type Item = CalItem & ViewItem & { id: string; title: string; stage: string; cancelled_at?: string | null };
type Target = { metric: string; target: number; actual: number | null };
const n = (v: number) => v.toLocaleString("en-GB");

function Bar({ label, now, of }: { label: string; now: number; of: number }) {
  const pct = of ? Math.min(100, Math.round((now / of) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[15px]"><span className="text-ink">{label}</span><span className="num font-bold text-ink">{n(now)} of {n(of)}</span></div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded bg-paper-sunken" role="img" aria-label={`${pct} percent`}><div className="btn-red h-full rounded bg-signal" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/** What a client sees first: their views, how the month is going, and what is waiting for them. */
export default function ClientHomeTop({ clientId, targets }: { clientId: string; targets: Target[] | null }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [gate, setGate] = useState(false);
  const [ends, setEnds] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    (async () => {
      const [c, r, k] = await Promise.all([
        supabase.from("content_items").select("*").eq("resident_id", clientId),
        supabase.from("residents").select("client_approves_content").eq("id", clientId).maybeSingle(),
        supabase.from("resident_contracts").select("ends_on, status").eq("resident_id", clientId).in("status", ["active", "renewal_due", "signed"]).order("ends_on", { ascending: false }).limit(1),
      ]);
      if (off) return;
      setItems((c.data as unknown as Item[]) ?? []);
      setGate(!!(r.data as { client_approves_content?: boolean } | null)?.client_approves_content);
      setEnds(((k.data as { ends_on: string | null }[] | null) ?? [])[0]?.ends_on ?? null);
    })();
    return () => { off = true; };
  }, [clientId]);
  if (!items) return <div className="surface mb-4 h-64 animate-pulse" aria-busy="true" />;

  const today = kampalaDay(new Date());
  const months = viewsByMonth(items), now = months[months.length - 1], top = Math.max(1, ...months.map((m) => m.views)), any = months.some((m) => m.counted);
  const waiting = items.filter((i) => calStatus(i, gate, today) === "awaiting_client");
  const making = items.filter((i) => ["Approved", "Crewed", "Scheduled", "Shooting", "Editing", "Review"].includes(i.stage) && !i.cancelled_at).length;
  const left = ends ? Math.round((Date.parse(ends) - Date.parse(today)) / 864e5) : null;
  const days = monthDays();
  const monthName = new Date().toLocaleDateString("en-GB", { month: "long", timeZone: "Africa/Kampala" });
  const figures = [
    { label: "Waiting for you", value: String(waiting.length), late: waiting.length > 0, to: "/portal/calendar" },
    { label: "Being made", value: String(making), to: "/portal/work" },
    { label: `Posted in ${monthName}`, value: String(now.posts), to: "/portal/reports" },
    ...(left !== null && left >= 0 ? [{ label: "Until your contract ends", value: `${left} ${left === 1 ? "day" : "days"}`, late: left <= 14, to: "/portal/documents" }] : []),
  ];

  return (
    <div className="mb-4 grid gap-3.5 lg:grid-cols-2">
      <section className="hero-ink p-5 md:p-7" aria-label="Your views">
        <h2 className="text-sm font-semibold md:text-base">Views on videos posted in {monthName}</h2>
        <p className="display num mt-1 text-5xl md:text-6xl">{n(now.views)}</p>
        {any ? (
          <div className="mt-6 grid grid-cols-6 items-end gap-2" role="img" aria-label={months.map((m) => `${m.label} ${n(m.views)}`).join(", ")}>
            {months.map((m) => (
              <div key={m.month} className="text-center">
                <div className="flex h-24 items-end"><div className={`w-full rounded-t ${m === now ? "bg-gradient-to-r from-[#f27a70] via-[#e03c30] to-[#b42a20]" : "bg-gradient-to-r from-[#7b8090] to-[#3d424f]"}`} style={{ height: `${Math.max(4, (m.views / top) * 100)}%` }} /></div>
                <div className="mt-2 text-[13px] font-semibold">{m.label}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 max-w-md text-sm">No views are recorded yet. Your team fills them in about ten days after each video goes out.</p>
        )}
      </section>
      <section className="surface p-5 md:p-7">
        <h2 className="text-lg font-extrabold tracking-tight text-ink">Your month</h2>
        <div className="mt-4 space-y-4">
          {(targets ?? []).slice(0, 3).map((t) => <Bar key={t.metric} label={TARGET_LABEL[t.metric] ?? t.metric} now={t.actual ?? 0} of={Number(t.target)} />)}
          <Bar label="Days gone" now={days.gone} of={days.total} />
        </div>
        {targets && !targets.length && <p className="mt-4 text-sm text-ink-soft">Your targets show here once you agree them with your team.</p>}
      </section>
      {waiting.length > 0 && (
        <section className="lg:col-span-2">
          <div className="mb-2 mt-2 flex items-baseline justify-between"><h2 className="text-lg font-extrabold tracking-tight text-ink">Needs you</h2><span className="text-sm font-bold text-signal">{waiting.length} {waiting.length === 1 ? "thing" : "things"}</span></div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.slice(0, 3).map((i, k) => (
              <li key={i.id} className={`${k ? "surface" : "hero-red"} flex flex-col p-5`}>
                <p className="text-sm">{gate ? "Your approval" : "Please check"}</p>
                <h3 className="mt-0.5 flex-1 text-lg font-bold leading-snug">{i.title}</h3>
                <Link to={`/portal/calendar?post=${i.id}`} className={`focus-ring mt-4 inline-flex min-h-11 w-fit items-center rounded-lg px-5 text-sm font-bold ${k ? "bg-paper-sunken text-ink" : "hero-btn"}`}>Take a look</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid grid-cols-2 gap-2.5 lg:col-span-2 lg:grid-cols-4">
        {figures.map((f) => (
          <Link key={f.label} to={f.to} className="surface stat card-lift focus-ring block p-4">
            <span className={`display num block text-2xl md:text-3xl ${f.late ? "text-signal" : "text-ink"}`}>{f.value}</span>
            <span className="mt-1 block text-sm text-ink-soft">{f.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
