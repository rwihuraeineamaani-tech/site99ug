import { describe, expect, it } from "vitest";
import { briefText, checks, crewOfDay, dayStatus, freeOn, gearStatus, mapLink, placeOf, toFilm, type Gear, type GearBooking, type ShootDay } from "@/lib/shoots";

const T = "2026-12-27", day = (v: Partial<ShootDay> = {}): ShootDay => ({ id: "d", resident_id: "r", project_id: null, status: "confirmed", shoot_date: "2026-12-29", call_time: "09:00:00", location: "Bugolobi", notes: null, brief_sent_at: null, budget_ugx: 0, budget_note: null, confirmed_at: null, created_by: null, ...v });
const cam: Gear = { id: "g", name: "Camera", category: "camera", quantity: 1, notes: null, active: true };
const book = (v: Partial<GearBooking> = {}): GearBooking => ({ id: "b", shoot_day_id: "d", equipment_id: "g", qty: 1, ...v });

describe("shoot days", () => {
  it("puts each day where it belongs, and keeps an unwrapped day on top", () => {
    expect([day(), day({ shoot_date: T }), day({ shoot_date: "2026-12-20" }), day({ shoot_date: "2027-01-20" }), day({ status: "draft" }), day({ status: "done" })].map((d) => placeOf(d, T))).toEqual(["week", "now", "now", "later", "plan", "past"]);
    expect(dayStatus(day({ shoot_date: "2026-12-20" }), T).text).toBe("Not wrapped yet");
    expect(dayStatus(day({ status: "draft", shoot_date: null }), T).text).toBe("Needs a date");
  });
  it("says what the call sheet still misses", () => { expect(checks(day({ location: " " }), 2, 1, 1, 0).filter((c) => !c.ok).map((c) => c.key)).toEqual(["place", "crew", "kit", "brief"]); });
  it("lists each person once with every job", () => {
    const c = crewOfDay([{ content_id: "1", role: "Shooter", user_id: "u", note: null }, { content_id: "2", role: "Editor", user_id: "u", note: null }, { content_id: "1", role: "Other: Driver", user_id: null, note: "Musa" }, { content_id: "2", role: "Sound", user_id: null, note: null }, { content_id: "9", role: "Lead", user_id: "x", note: null }], ["1", "2"], () => "Ann");
    expect(c).toEqual({ people: [{ user: "u", name: "Ann", jobs: ["Shooter", "Editor"], shots: 2 }, { user: null, name: "Musa", jobs: ["Driver"], shots: 1 }], open: ["Sound"] });
  });
  it("holds kit only for confirmed days on that date", () => {
    expect(freeOn(cam, "2026-12-29", [book()], [day()])).toBe(0); expect(freeOn(cam, "2026-12-29", [book()], [day()], "d")).toBe(1);
    expect(freeOn(cam, "2026-12-29", [book()], [day({ status: "draft" })])).toBe(1); expect(freeOn(cam, "2026-12-30", [book()], [day()])).toBe(1);
  });
  it("says where a piece of kit is", () => {
    const s = (g: Partial<Gear>, b: GearBooking[], d: ShootDay[]) => gearStatus({ ...cam, ...g }, b, d, T, () => "Salama").text;
    expect([s({}, [], []), s({}, [book()], [day({ shoot_date: T })]), s({}, [book({ out_at: "x" })], [day({ shoot_date: T })]), s({}, [book({ out_at: "x" })], [day({ shoot_date: "2026-12-20", status: "done" })]), s({ active: false }, [], []), s({ condition: "broken" }, [], [])]).toEqual(["In the studio", "On Salama today", "Out with Salama", "Not back from Salama", "Retired", "Broken"]);
  });
  it("writes the brief and the map link", () => {
    expect(briefText(day(), "Salama", [{ ref_no: 7, title: "Pool", content_type: "Carousel", crew: ["Shooter: Ann"] }], ["Camera"])).toContain("1. Pool (IDEA-");
    expect(mapLink("Salama Springs, Bugolobi")).toContain("query=Salama%20Springs%2C%20Bugolobi"); expect(mapLink("https://maps.app.goo.gl/x")).toBe("https://maps.app.goo.gl/x");
  });
  it("finds the posts nobody has planned to film", () => {
    const i = (id: string, stage: string, t = "Photo set", r: string | null = "a") => ({ id, stage, content_type: t, resident_id: r, project_id: null });
    expect(toFilm([i("1", "Approved"), i("2", "Crewed"), i("3", "Approved", "Carousel"), i("4", "Editing"), i("5", "Approved", "Photo set", "b"), i("6", "Approved", "Photo set", "b")], new Set(["6"])).map((x) => [x.owner, x.items.length])).toEqual([["r:a", 2], ["r:b", 1]]);
  });
});
