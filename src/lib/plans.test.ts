import { describe, expect, it } from "vitest";
import { bucketOf, filmingMonths, monthsIn, period, periodName, progress, readIdeas, spread, timing, type Plan } from "@/lib/plans";
import { holidayOn } from "@/lib/planner";

const T = "2027-01-02", plan = (c: Partial<Plan> = {}): Plan => ({ id: "a", resident_id: "r", kind: "plan", title: "x", starts_on: "2027-02-01", ends_on: "2027-07-31", parent_id: null, targets: {}, version: 1, status: "draft", status_note: null, status_at: null, approved_version: null, approved_at: null, archived_at: null, created_by: null, created_at: "", ...c });
describe("plans and boards", () => {
  it("names periods", () => {
    expect(period(T, 1, 1)).toEqual(["2027-02-01", "2027-02-28"]); expect(period("2027-01-31", 1, 6)).toEqual(["2027-02-01", "2027-07-31"]);
    expect(periodName("2027-02-01", "2027-02-28")).toBe("February 2027"); expect(periodName("2027-02-01", "2027-07-31")).toBe("Feb to Jul 2027"); expect(periodName("2026-11-01", "2027-01-31")).toBe("Nov 2026 to Jan 2027"); expect(periodName("2027-02-10", "2027-03-09")).toBe("10 Feb to 9 Mar 2027");
    expect(monthsIn("2027-02-01", "2027-07-31")).toBe(6); expect(monthsIn("2026-11-01", "2027-01-31")).toBe(3);
    expect(timing(plan(), T)).toEqual({ key: "next", text: "Starts in 30 days" }); expect(timing(plan({ starts_on: "2026-12-01", ends_on: T }), T).text).toBe("Last day"); expect(timing(plan({ starts_on: "2026-12-01", ends_on: "2027-01-01" }), T).key).toBe("past");
  });
  it("reads pasted ideas", () => {
    const r = readIdeas("1. 5 Feb, Reel: Morning prep\n\n- Poster: Weekend offer\n• Fri 12th March - Carousel - Five tips\nMeet the team: part 2\n2027-04-03 Story: Poll\nFeb 30 thing\nMarch madness offer\n7/2 Photos: Menu\nVideo 3: Behind the scenes\n10 ways to clean shoes", "Long-form video", "2027-02-01", "2027-07-31");
    expect(r.map((x) => [x.date, x.type.split(" ")[0], x.title])).toEqual([["2027-02-05", "Vertical", "Morning prep"], ["", "Poster", "Weekend offer"], ["2027-03-12", "Carousel", "Five tips"], ["", "Long-form", "Meet the team: part 2"], ["2027-04-03", "Story", "Poll"], ["", "Long-form", "Feb 30 thing"], ["", "Long-form", "March madness offer"], ["2027-02-07", "Photo", "Menu"], ["", "Vertical", "Behind the scenes"], ["", "Long-form", "10 ways to clean shoes"]]);
  });
  it("counts what was made from a plan and its boards", () => {
    const b = plan({ id: "b", kind: "board", parent_id: "a" }), i = (plan_id: string | null, content_type: string, stage = "Approved") => ({ plan_id, content_type, stage });
    const l = progress(plan({ targets: { videos: 2, shoots: 2 } }), [plan(), b], [i("a", "Vertical short-form video"), i("b", "Long-form video"), i("b", "Poster"), i("b", "Story graphic"), i("b", "Poster", "Rejected"), i(null, "Poster")], [{ plan_id: "b", status: "draft" }, { plan_id: "a", status: "cancelled" }]);
    expect(l.map((x) => [x.key, x.have, x.want])).toEqual([["videos", 2, 12], ["posts", 1, 0], ["stories", 1, 0], ["shoots", 1, 12]]); expect(bucketOf("Motion graphic video")).toBe("videos");
  });
  it("films a month ahead and keeps off taken days", () => {
    expect(filmingMonths(plan(), T)).toEqual(["2027-01-01", "2027-02-01", "2027-03-01", "2027-04-01", "2027-05-01", "2027-06-01"]); expect(filmingMonths(plan({ starts_on: "2027-01-01", ends_on: "2027-01-31" }), T)).toEqual(["2027-01-01"]); expect(filmingMonths(plan({ starts_on: "2026-10-01", ends_on: "2026-12-31" }), T)).toEqual(["2027-01-01"]);
    const school = (d: string) => [2, 3].includes(new Date(`${d}T12:00:00Z`).getUTCDay()) || !!holidayOn(d), l = spread(filmingMonths(plan(), T), 2, school, T);
    expect(l).toHaveLength(12); expect(l.some(school)).toBe(false); expect(l.every((d) => d > T)).toBe(true); expect(new Set(l).size).toBe(12); expect(spread(["2027-01-01"], 2, () => false, "2027-01-31")).toEqual([]);
  });
});
