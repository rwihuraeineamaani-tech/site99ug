import { describe, expect, it } from "vitest";
import { agreementTag, bookingTag, clashes, handleLink, nextOf, owedTo, short, waNumber, type Booking } from "@/lib/talent";
const b = (v: Partial<Booking>): Booking => ({ id: "1", talent_id: "t", resident_id: null, campaign_id: null, shoot_day_id: null, booked_on: "2026-12-29", fee_ugx: 100, status: "confirmed", brief: null, ...v });
const T = "2026-12-27", a = (v: object) => agreementTag({ id: "a", talent_id: "t", title: "x", usage_terms: null, territory: null, starts_on: null, ends_on: null, status: "signed", ...v }, T).text;
describe("talent", () => {
  it("shortens followers and fixes phone numbers", () => { expect([short(2102), short(12400), short(245000), short(1250000)]).toEqual(["2,102", "12.4K", "245K", "1.3M"]); expect([waNumber("0700 000 000"), waNumber("+256 700 000000"), waNumber("12"), waNumber(null)]).toEqual(["256700000000", "256700000000", null, null]); });
  it("links to each profile", () => { expect(handleLink({ platform: "tiktok", handle: "@ann", followers: 1 })).toBe("https://www.tiktok.com/@ann"); });
  it("finds clashes, the next booking and what is owed", () => { const l = [b({}), b({ id: "2", status: "cancelled" }), b({ id: "3", booked_on: "2026-12-28", status: "requested" }), b({ id: "4", status: "done", booked_on: "2026-12-01", fee_ugx: 50 })]; expect(clashes(l, "t", "2026-12-29").map((x) => x.id)).toEqual(["1"]); expect(nextOf(l, "t", T)?.id).toBe("3"); expect(owedTo(l)).toBe(150); });
  it("says what each booking and agreement needs", () => { expect([bookingTag(b({ booked_on: "2026-12-20" }), T).text, bookingTag(b({}), T).text]).toEqual(["Did it happen?", "Confirmed"]); expect([a({ ends_on: "2026-12-26" }), a({ ends_on: "2027-01-05" }), a({ ends_on: "2027-12-05" }), a({ status: "draft" }), a({})]).toEqual(["Use has ended", "9 days left", "Signed", "Not signed", "Signed"]); });
});
