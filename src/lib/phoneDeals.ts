import type { Opportunity, SalesActivity, SalesOffer } from "@/lib/sales";

const day = (d: string | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" });
const gap = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

/** Whole Kampala days since the date passed; 0 when it is today or still to come. */
export const daysLate = (at: string, now = new Date()) => Math.max(0, gap(day(at), day(now)));

/** The value a date-and-time box needs, in Kampala time. */
export const kampalaInput = (d: Date) => new Date(d.getTime() + 3 * 36e5).toISOString().slice(0, 16);

/** A Ugandan or international number as WhatsApp wants it, or null when it cannot be one. */
export function waNumber(phone: string | null) {
  let n = (phone ?? "").replace(/[^\d]/g, "").replace(/^00/, "");
  if (n.startsWith("0")) n = "256" + n.slice(1);
  else if (n.length === 9) n = "256" + n;
  return n.length >= 11 && n.length <= 15 ? n : null;
}

/** Plain reasons a deal may slip, from what is recorded. */
export function dealAdvice(o: Opportunity, offers: SalesOffer[], acts: SalesActivity[], now = new Date()): string[] {
  const out: string[] = [];
  const late = daysLate(o.next_action_at, now);
  if (late) out.push(`The next step is ${late} ${late === 1 ? "day" : "days"} late.`);
  const last = acts.map((a) => a.occurred_at).sort().pop() ?? o.created_at;
  const quiet = daysLate(last, now);
  if (quiet >= 7) out.push(`Nothing has been recorded for ${quiet} days.`);
  if (!o.contact_phone && !o.contact_email) out.push(`No phone or email is recorded${o.contact_name ? ` for ${o.contact_name}` : ""}.`);
  if (!o.value_ugx && o.stage !== "new_lead") out.push("There is no price yet.");
  if (["proposal", "negotiation"].includes(o.stage) && !offers.length) out.push(`It is at ${o.stage === "proposal" ? "Proposal" : "Negotiation"}, but no offer has been made.`);
  return out;
}
