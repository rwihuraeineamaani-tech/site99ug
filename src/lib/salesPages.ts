import type { Opportunity, SalesFollowup } from "@/lib/sales";

/** The Sales pages, in menu order. The side menu, the phone and the page itself all read this list. */
export const SALES_PAGES = [
  { key: "overview", label: "Sales today" },
  { key: "leads", label: "Leads" },
  { key: "opportunities", label: "Deals" },
  { key: "pipeline", label: "Pipeline board" },
  { key: "followups", label: "Follow-ups" },
  { key: "offers", label: "Offers" },
  { key: "renewals", label: "Renewals" },
  { key: "partnerships", label: "Partnerships" },
  { key: "reports", label: "Sales reports" },
] as const;
export type SalesPageKey = (typeof SALES_PAGES)[number]["key"];

export type Lead = { id: string; name: string; brand: string; email: string; territory: string; brief: string; created_at: string };
const norm = (t: string | null | undefined) => (t ?? "").trim().toLowerCase();

/** The deal a website lead already became, matched by email first, then by company name. */
export const dealForLead = (l: Lead, deals: Opportunity[]) =>
  deals.find((o) => norm(o.contact_email) && norm(o.contact_email) === norm(l.email)) ?? deals.find((o) => norm(o.organisation_name) === norm(l.brand));

export type FollowItem = { key: string; dealId: string; who: string; what: string; at: string; ownerId: string; followup?: SalesFollowup };

/** Everything to chase: each open deal's next step, and the follow-ups added on top. Oldest first. */
export function followList(deals: Opportunity[], followups: SalesFollowup[]): FollowItem[] {
  const open = deals.filter((o) => o.status === "open");
  const name = new Map(deals.map((o) => [o.id, o.organisation_name]));
  return [
    ...open.map((o) => ({ key: `d-${o.id}`, dealId: o.id, who: o.organisation_name, what: o.next_action, at: o.next_action_at, ownerId: o.owner_user_id })),
    ...followups.filter((f) => f.status === "open").map((f) => ({ key: `f-${f.id}`, dealId: f.opportunity_id, who: name.get(f.opportunity_id) ?? "Deal", what: f.title, at: f.due_at, ownerId: f.assigned_user_id, followup: f })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

const kday = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" });
export function whenGroup(at: string, now = new Date()): "Late" | "Today" | "Coming up" {
  const d = kday(new Date(at)), t = kday(now);
  return d < t ? "Late" : d === t ? "Today" : "Coming up";
}

export type RenewalRow = { id: string; resident_id: string; title: string; ends_on: string | null; status: string; monthly_retainer_ugx: number | null; value_ugx: number | null; renewed_from_id: string | null };

/** Contracts ending in the next 60 days, or ended in the last 60, with no renewal started. */
export function renewalList(rows: RenewalRow[], today: string) {
  const renewed = new Set(rows.filter((r) => r.renewed_from_id && r.status !== "cancelled").map((r) => r.renewed_from_id));
  return rows
    .filter((r) => r.ends_on && !["draft", "cancelled", "archived", "renewed"].includes(r.status) && !renewed.has(r.id))
    .map((r) => ({ ...r, left: Math.round((Date.parse(r.ends_on as string) - Date.parse(today)) / 864e5) }))
    .filter((r) => r.left >= -60 && r.left <= 60)
    .sort((a, b) => a.left - b.left);
}

/** Nine in the morning, Kampala time, on the next working day. */
export function nextMorning(now = new Date()) {
  const d = new Date(`${kday(now)}T09:00:00+03:00`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while ([0, 6].includes(d.getUTCDay()));
  return d.toISOString();
}
