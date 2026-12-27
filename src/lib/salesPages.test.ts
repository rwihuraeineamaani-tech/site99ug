import { describe, expect, it } from "vitest";
import { dealForLead, followList, nextMorning, renewalList, whenGroup, type Lead, type RenewalRow } from "./salesPages";
import type { Opportunity, SalesFollowup } from "./sales";

const deal = (o: Partial<Opportunity>) => ({ id: "d", status: "open", organisation_name: "Acme", contact_email: null, next_action: "Call", next_action_at: "2026-12-26T06:00:00Z", owner_user_id: "u", ...o }) as Opportunity;
const lead = (o = {}) => ({ id: "l", name: "Ann", brand: "Acme ", email: "Ann@acme.com", territory: "", brief: "", created_at: "", ...o }) as Lead;
const now = new Date("2026-12-27T08:00:00+03:00");

describe("sales pages", () => {
  it("knows when a lead already has a deal", () => {
    expect(dealForLead(lead({ brand: "Other" }), [deal({ contact_email: "ann@acme.com" })])?.id).toBe("d");
    expect(dealForLead(lead(), [deal({})])?.id).toBe("d");
    expect(dealForLead(lead({ brand: "Other", email: "x@y.z" }), [deal({})])).toBeUndefined();
  });
  it("lists next steps of open deals and open follow-ups, oldest first", () => {
    const f = [{ id: "f", opportunity_id: "d", assigned_user_id: "u", title: "Send price", due_at: "2026-12-20T06:00:00Z", status: "open" }, { id: "g", opportunity_id: "d", status: "done", due_at: "2026-12-01T06:00:00Z" }] as SalesFollowup[];
    expect(followList([deal({}), deal({ id: "w", status: "won" })], f).map((x) => x.key)).toEqual(["f-f", "d-d"]);
    expect([whenGroup("2026-12-26T20:59:00Z", now), whenGroup("2026-12-26T21:01:00Z", now), whenGroup("2026-12-28T06:00:00Z", now)]).toEqual(["Late", "Today", "Coming up"]);
  });
  it("shows contracts near their end until a renewal starts", () => {
    const r = (id: string, ends_on: string, o = {}) => ({ id, ends_on, status: "active", renewed_from_id: null, ...o }) as RenewalRow;
    expect(renewalList([r("a", "2027-01-15"), r("b", "2026-12-31"), r("c", "2027-06-01"), r("d", "2026-09-30"), r("e", "2027-01-01"), r("n", "2027-12-31", { renewed_from_id: "e" })], "2026-12-27").map((x) => [x.id, x.left])).toEqual([["b", 4], ["a", 19]]);
  });
  it("sets the first reply for the next working morning", () => {
    expect(nextMorning(new Date("2026-12-25T15:00:00+03:00"))).toBe("2026-12-28T06:00:00.000Z");
    expect(nextMorning(new Date("2026-12-28T23:30:00+03:00"))).toBe("2026-12-29T06:00:00.000Z");
  });
});
