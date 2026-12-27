import { describe, expect, it } from "vitest";
import { topJobs } from "./topJobs";
import type { Row } from "./todoList";

const row = (o: Partial<Row>): Row => ({ key: Math.random().toString(), source: "site", title: "Sign off this cut", sub: "Video A", kind: "approvals", client: "Acme", dueDay: "2026-12-20", dueTime: null, bucket: "late", ...o }) as Row;

describe("what comes first", () => {
  it("counts the same work as one job, most urgent first", () => {
    const j = topJobs([row({ dueDay: null, bucket: "none", title: "Verify this contract", kind: "legal" }), row({}), row({ dueDay: "2026-12-01", client: "Beta" }), row({ title: "Post this", kind: "content", dueDay: "2026-12-27", bucket: "today" })], "2026-12-27");
    expect(j.map((x) => x.title)).toEqual(["Sign off this cut: 2 waiting", "Post this", "Verify this contract"]);
    expect(j[0].why).toBe("Acme, Beta. The oldest is late since 1 December.");
    expect(j[1].why).toBe("Video A, Acme. Due today.");
  });
  it("leaves out finished work and offers Done on your own", () => {
    expect(topJobs([row({ bucket: "done" })], "2026-12-27")).toEqual([]);
    expect(topJobs([row({ source: "mine", kind: "personal", title: "Call mum", sub: null, client: null, todo: { id: "t" } as never })], "2026-12-27")[0]).toMatchObject({ mineId: "t", title: "Call mum" });
  });
});
