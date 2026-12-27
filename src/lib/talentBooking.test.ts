import { describe, expect, it } from "vitest";
import { bookingRows, jobOf, openShoots, projectOf, withProject } from "@/lib/talent";
describe("booking into a project", () => {
  it("keeps the project and the job apart", () => { const brief = withProject("Growth ", "Host the intro\nTwo looks"); expect(projectOf({ brief })).toBe("Growth"); expect(jobOf({ brief })).toBe("Host the intro\nTwo looks"); });
  it("works with no job, no project, and older bookings", () => { expect(jobOf({ brief: withProject("Growth", "") })).toBe(""); expect(withProject(null, " ")).toBeNull(); expect(projectOf({ brief: "Pool scene" })).toBeNull(); expect(jobOf({ brief: "Pool scene" })).toBe("Pool scene"); });
  it("makes one booking for each person on each day", () => { const r = bookingRows({ people: [{ id: "a", fee: 5 }, { id: "b", fee: 7 }], days: ["2026-12-30", "2026-12-29", "2026-12-30"], resident: null, shoot: null, campaign: null, project: "Growth", job: "" }); expect(r).toHaveLength(4); expect(r[0]).toMatchObject({ talent_id: "a", booked_on: "2026-12-29", fee_ugx: 5, brief: "Project: Growth" }); });
  it("offers only shoot days still to come, undated ones last", () => { const s = (id: string, shoot_date: string | null, status: string) => ({ id, shoot_date, status, resident_id: null, project_id: null }); expect(openShoots([s("x", null, "draft"), s("old", "2026-12-01", "confirmed"), s("d", "2026-12-28", "done"), s("a", "2026-12-28", "confirmed")], "2026-12-27").map((x) => x.id)).toEqual(["a", "x"]); });
});
