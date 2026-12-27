import { Link } from "react-router-dom";
import { StatusChip, type StateTone } from "@/components/system/StatusChip";
import { Numbers } from "@/components/phone/PhoneHome";
import { ugx } from "@/components/phone/kit";

type Booking = { id: string; booked_on: string; fee_ugx: number; status: string; brief: string | null; campaign_id: string | null };
const TAG: Record<string, [string, StateTone]> = { requested: ["Needs your answer", "amber"], confirmed: ["Booked", "lime"], done: ["Done, pay is coming", "blue"], paid: ["Paid", "lime"], cancelled: ["Cancelled", "stop"] };
const part = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

/** A talent's phone home: the next booking large, what they are owed, then every date. */
export default function PhoneTalent({ upcoming: list, owed, signed, campaign }: { upcoming: Booking[]; owed: number; signed: number; campaign: (id: string | null) => string | undefined }) {
  const upcoming = [...list].sort((a, b) => a.booked_on.localeCompare(b.booked_on));
  const next = upcoming[0];
  const name = (b: Booking) => campaign(b.campaign_id) ?? b.brief?.split(/[.\n]/)[0].slice(0, 60) ?? "Booking";
  return (
    <div>
      {next ? (
        <section aria-label="Your next booking" className="hero-red p-5">
          <p className="text-[15px] font-semibold">Your next booking</p>
          <div className="mt-1 flex items-end gap-4"><span className="num text-[80px] font-black leading-[0.95] tracking-[-0.05em]">{part(next.booked_on, { day: "numeric" })}</span><span className="pb-2.5 text-lg font-bold leading-tight">{part(next.booked_on, { weekday: "long" })}<br />{part(next.booked_on, { month: "long" })}</span></div>
          <h2 className="mt-2 text-[22px] font-extrabold leading-tight">{name(next)}</h2>
          <p className="num text-base">UGX {ugx(next.fee_ugx)}</p>
          <Link to="/talent-portal/bookings" className="hero-btn focus-ring mt-5 flex min-h-[50px] items-center justify-center text-base font-bold">{next.status === "requested" ? "See this booking" : "See the details"}</Link>
        </section>
      ) : <section className="hero-ink p-5"><h2 className="text-xl font-extrabold">No bookings coming up</h2><p className="mt-1 text-[15px]">Your next one shows here the moment you are booked.</p></section>}
      <Numbers list={[{ value: ugx(owed), label: "Owed to you, UGX", to: "/talent-portal/earnings" }, { value: String(signed), label: signed === 1 ? "Signed agreement" : "Signed agreements", to: "/talent-portal/contracts" }]} />
      <h2 className="mb-2 mt-5 text-lg font-extrabold tracking-tight">All bookings</h2>
      {upcoming.length ? <ul className="pane divide-y divide-rule rounded-xl px-3.5">{upcoming.map((b) => { const [t, tone] = TAG[b.status] ?? [b.status, "neutral" as StateTone]; return (
        <li key={b.id} className="flex items-start gap-3.5 py-3.5"><span className="hero-ink grid h-14 w-14 shrink-0 place-content-center text-center"><span className="block text-[13px] font-semibold">{part(b.booked_on, { weekday: "short" })}</span><span className="num block text-lg font-extrabold leading-tight">{part(b.booked_on, { day: "numeric" })}</span></span><span className="min-w-0"><span className="block text-base font-bold text-ink">{name(b)}</span><span className="num block text-sm text-ink-soft">{part(b.booked_on, { month: "long" })}, UGX {ugx(b.fee_ugx)}</span><span className="mt-1.5 inline-block"><StatusChip value={t} tone={tone} /></span></span></li>); })}</ul> : <p className="pane rounded-xl p-4 text-[15px] text-ink-soft">Nothing booked yet.</p>}
    </div>
  );
}
