import { describe, expect, it } from "vitest";
import { contractState, type PhoneContract } from "./phoneContracts";
import { daysLate, dealAdvice, kampalaInput, waNumber } from "./phoneDeals";
import type { Opportunity } from "./sales";

const c = (o = {}): PhoneContract => ({ id: "1", source: "resident", party_name: "A", title: "T", starts_on: "2026-10-15", ends_on: "2027-01-15", value_ugx: 1, approval_state: "approved", status: "active", file_path: null, ...o });
const T = "2026-12-27";

describe("contracts on the phone", () => {
  it("flags a live contract that ends soon and has no signed copy", () => {
    const s = contractState(c(), T);
    expect([s.live, s.ending, s.noCopy, s.tag.text]).toEqual([true, true, true, "Ends in 19 days"]);
    expect(contractState(c(), T, 0, true).ending).toBe(false);
  });
  it("never calls an ended contract active", () => {
    const s = contractState(c({ ends_on: "2026-11-10" }), T, 1000000);
    expect([s.live, s.noCopy, s.tag.text]).toEqual([false, false, "Ended, balance owed"]);
    expect(contractState(c({ ends_on: "2026-11-10" }), T).tag.text).toBe("Finished");
  });
  it("shows what waits on a founder", () => expect(contractState(c({ approval_state: "submitted", status: "draft" }), T).tag.text).toBe("With a founder"));
});

describe("deals on the phone", () => {
  const now = new Date("2026-12-27T08:00:00+03:00");
  it("counts late days in Kampala", () => {
    expect(daysLate("2026-12-26T23:30:00+03:00", now)).toBe(1);
    expect(daysLate("2026-12-27T07:00:00+03:00", now)).toBe(0);
    expect(kampalaInput(new Date("2026-12-27T21:30:00Z"))).toBe("2026-12-28T00:30");
  });
  it("makes WhatsApp numbers", () => {
    expect(waNumber("0700 000 000")).toBe("256700000000");
    expect(waNumber("+256 700 000 000")).toBe("256700000000");
    expect(waNumber("12")).toBeNull();
  });
  it("says what could lose the deal", () => {
    const o = { next_action_at: "2026-09-24T09:00:00+03:00", created_at: "2026-12-26T09:00:00Z", stage: "negotiation", value_ugx: 5, contact_name: "Ann" } as Opportunity;
    expect(dealAdvice(o, [], [], now)).toEqual(["The next step is 94 days late.", "No phone or email is recorded for Ann.", "It is at Negotiation, but no offer has been made."]);
  });
});
