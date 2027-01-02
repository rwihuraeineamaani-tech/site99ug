import { describe, expect, it } from "vitest";
import type { CalendarEntry } from "./calendarFeed";
import { COLORS, colorsFor, holidayOn, holidays, keptFree, marks, monthFrom, shortName, squares } from "./planner";

const e = (x: Partial<CalendarEntry>): CalendarEntry => ({ id: Math.random().toString(), date: "2027-01-07", kind: "shoot", title: "Example Springs", note: "", ...x });
describe("the planning calendar", () => {
  it("knows every holiday on the 2027 plan", () => {
    const plan = { "2027-01-26": "Liberation Day", "2027-02-16": "Janani Luwum", "2027-03-08": "Women's Day", "2027-03-09": "Eid (expected)", "2027-03-26": "Good Friday", "2027-03-29": "Easter Monday", "2027-05-01": "Labour Day", "2027-05-16": "Eid (expected)", "2027-06-03": "Martyrs Day", "2027-06-09": "Heroes Day" };
    expect([...holidays(2027)].filter(([d]) => d > "2027-01-01" && d < "2027-07-01").sort()).toEqual(Object.entries(plan)); expect(holidayOn("2027-01-07")).toBeNull();
    expect(holidayOn("2028-04-17")).toBe("Easter Monday");
  });
  it("starts each month on the right weekday", () => { const jan = squares("2027-01-01"); expect(jan.slice(0, 5)).toEqual([null, null, null, null, "2027-01-01"]); expect(jan).toHaveLength(35); expect(squares("2027-02-01")).toHaveLength(28); expect(monthFrom("2027-01-15", -1)).toBe("2026-12-01"); expect(monthFrom("2027-08-01", 6)).toBe("2028-02-01"); });
  it("gives each client one colour that a newer client never changes", () => { expect(colorsFor(["a", "b"]).get("b")).toBe(colorsFor(["a", "b", "c"]).get("b")); expect(new Set(COLORS).size).toBe(COLORS.length); });
  it("shortens names people still recognise", () => { expect(["The Rolex Guy Uganda", "Salama Springs", "Sir Kong", "M N Bunz", "RR"].map(shortName)).toEqual(["Rolex", "Salama", "Kong", "M N", "RR"]); });
  it("puts shoots first, joins the same client and counts posts", () => {
    const l = [e({ kind: "post", residentId: "r1", client: "Example Springs" }), e({ kind: "event", title: "Quiz night" }), e({ residentId: "r1" }), e({ residentId: "r1" }), e({ residentId: "r2", title: "Sample Cafe" })], m = marks(l, "all");
    expect(m.pills.map((p) => [p.text, p.n])).toEqual([["Example", 2], ["Sample", 1], ["Quiz night", 1]]); expect(m.posts).toBe(1); expect(marks(l, "post").pills.some((p) => p.kind === "post")).toBe(true);
  });
  it("only darkens days the whole day is closed to planning", () => { const b = { kind: "busy" as const, userId: "u", allDay: true, strictness: "hard" as const }; expect(keptFree([e(b)])).toHaveLength(1); expect(keptFree([e({ ...b, strictness: "warn" }), e({ ...b, allDay: false }), e({ ...b, userId: null })])).toHaveLength(0); });
});
