import { describe, expect, it } from "vitest";
import { pageOf } from "./people";

const dir = { team: new Map([["u1", {}]]), clients: new Map([["Example Springs", { id: "r1" }]]) };
describe("where a photo or name leads", () => {
  it("opens a teammate's profile", () => expect(pageOf({ user_id: "u1", display_name: "A", person_kind: "staff" }, dir, true)).toBe("/app/people/u1"));
  it("opens a client's record", () => expect(pageOf({ user_id: "x", display_name: "Example Springs", person_kind: "client" }, dir, true)).toBe("/app/residents/r1"));
  it("goes nowhere for someone who has left", () => expect(pageOf({ user_id: "gone", display_name: "B", person_kind: "staff" }, dir, true)).toBeNull());
  it("never sends a client to a staff page", () => expect(pageOf({ user_id: "u1", display_name: "A", person_kind: "staff" }, dir, false)).toBeNull());
});
