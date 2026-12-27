import { describe, expect, it } from "vitest";
import type { TodoItem } from "@/lib/todo";
import { DEFAULT_FILTERS, applyFilters, buildRows, bucketFor, countWith, groupRows, optionsFor, type PersonalTodo } from "@/lib/todoList";

const today = "2027-01-04";
const item = (id: string, kind: TodoItem["kind"], due: string | null, client: string | null): TodoItem => ({ id, kind, move: `Do ${id}`, title: id, client, detail: null, due, to: "/app" });
const todo = (id: string, due: string | null, done = false): PersonalTodo => ({
  id, owner_user_id: "u", title: `Mine ${id}`, note: null, due_date: due, due_time: null, timezone: "Africa/Kampala", remind_minutes: null,
  repeat: "none", repeat_dom: null, snoozed_until: null, done_at: done ? "2027-01-03T10:00:00Z" : null, source_ref: null, created_at: "", updated_at: "",
});

const rows = buildRows(
  [
    item("a", "content", "2027-01-02", "Salama"), // late
    item("b", "content", "2027-01-04", "Salama"), // today
    item("c", "shoots", "2027-01-09", "Kweeza"), // coming up
    item("d", "finance", null, null), // no date
    item("e", "sales", "2027-01-03T22:30:00Z", "Kweeza"), // 01:30 on the 4th in Kampala, so today
  ],
  [todo("m1", "2027-01-01"), todo("m2", "2027-01-04"), todo("m3", null), todo("m4", "2027-01-02", true)],
  today,
);

describe("joint to-do list", () => {
  it("buckets by Kampala day", () => {
    expect(bucketFor("2027-01-03", today)).toBe("late");
    expect(bucketFor("2027-01-04", today)).toBe("today");
    expect(bucketFor("2027-01-05", today)).toBe("soon");
    expect(bucketFor(null, today)).toBe("none");
    expect(rows.find((r) => r.key === "site:e")?.bucket).toBe("today");
  });
  it("sorts by urgency and groups with counts", () => {
    const groups = groupRows(applyFilters(rows, DEFAULT_FILTERS));
    expect(groups.map((g) => [g.label, g.rows.length])).toEqual([["Late", 2], ["Today", 3], ["Coming up", 1], ["No date", 2]]);
    expect(groups[0].rows[0].key).toBe("mine:m1");
  });
  it("leaves done to-dos out unless asked for", () => {
    expect(applyFilters(rows, DEFAULT_FILTERS)).toHaveLength(8);
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, when: "done" }).map((r) => r.key)).toEqual(["mine:m4"]);
  });
});

describe("filter counts", () => {
  it("counts each source with the other filters applied", () => {
    expect(countWith(rows, DEFAULT_FILTERS, "source", "all")).toBe(8);
    expect(countWith(rows, DEFAULT_FILTERS, "source", "site")).toBe(5);
    expect(countWith(rows, DEFAULT_FILTERS, "source", "mine")).toBe(3);
    const lateOnly = { ...DEFAULT_FILTERS, when: "late" as const };
    expect(countWith(rows, lateOnly, "source", "site")).toBe(1);
    expect(countWith(rows, lateOnly, "source", "mine")).toBe(1);
  });
  it("counts each When option within the chosen source and client", () => {
    const f = { ...DEFAULT_FILTERS, source: "site" as const, client: "Salama" };
    expect(countWith(rows, f, "when", "open")).toBe(2);
    expect(countWith(rows, f, "when", "late")).toBe(1);
    expect(countWith(rows, f, "when", "today")).toBe(1);
    expect(countWith(rows, f, "when", "soon")).toBe(0);
    expect(countWith(rows, f, "when", "done")).toBe(0);
  });
  it("counts kinds and clients against the other filters, and combines them", () => {
    const f = { ...DEFAULT_FILTERS, when: "today" as const };
    expect(countWith(rows, f, "kind", "content")).toBe(1);
    expect(countWith(rows, f, "kind", "personal")).toBe(1);
    expect(countWith(rows, f, "client", "Kweeza")).toBe(1);
    expect(applyFilters(rows, { source: "site", when: "today", kind: "sales", client: "Kweeza" }).map((r) => r.key)).toEqual(["site:e"]);
    expect(applyFilters(rows, { source: "mine", when: "today", kind: "sales", client: "all" })).toHaveLength(0);
  });
  it("offers only the kinds and clients present, in plain order", () => {
    expect(optionsFor(rows, DEFAULT_FILTERS)).toEqual({ kinds: ["content", "shoots", "finance", "sales", "personal"], clients: ["Kweeza", "Salama"] });
    expect(optionsFor(rows, { ...DEFAULT_FILTERS, source: "mine" }).kinds).toEqual(["personal"]);
  });
});
