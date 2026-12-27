import { describe, expect, it } from "vitest";
import { changed, dayOf, saveRole, timeOf, toIso, toJob, whoIsTold } from "@/lib/team";
const j = (id: string, role: string, user_id: string | null, due_at: string | null = null) => toJob({ id, role, user_id, due_at });
describe("changing a team", () => {
  it("keeps deadlines in Kampala time", () => { expect(dayOf("2026-12-30T22:30:00Z")).toBe("2026-12-31"); expect(timeOf("2026-12-30T22:30:00Z")).toBe("01:30"); expect(new Date(toIso("2026-12-31", "01:30") as string).toISOString()).toBe("2026-12-30T22:30:00.000Z"); expect(toIso("", "18:00")).toBeNull(); });
  it("tells the new editor and the old one, not the person making the change", () => { const a = [j("1", "Editor", "old"), j("2", "Shooter", "me")]; expect(whoIsTold(a, [{ ...a[0], user_id: "new" }, { ...a[1], role: "Lead" }], "me").sort()).toEqual(["new", "old"]); });
  it("tells someone about a new role or deadline, and nobody when nothing changed", () => { const a = [j("1", "Editor", "x")]; expect(whoIsTold(a, [{ ...a[0], day: "2026-12-30" }], "me")).toEqual(["x"]); expect(whoIsTold(a, [{ ...a[0], role: "Designer" }], "me")).toEqual(["x"]); expect(whoIsTold(a, [...a], "me")).toEqual([]); expect(changed(a, [...a])).toBe(false); expect(changed(a, [{ ...a[0], time: "09:00" }])).toBe(false); });
  it("names a job that is not on the list", () => { expect(saveRole("Driver")).toBe("Other: Driver"); expect(saveRole("Editor")).toBe("Editor"); });
});
