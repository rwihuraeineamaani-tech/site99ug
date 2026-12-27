import { beforeEach, describe, expect, it, vi } from "vitest";

/* A tiny stand-in for the database, with the same step rule and the same automatic draft shoot day. */
const db = vi.hoisted(() => ({ stage: "Approved", direct: false, days: [] as { id: string; resident_id: string; status: string; shoot_date: string | null }[], lines: [] as { id: string; shoot_day_id: string; content_id: string }[], seen: [] as string[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => {
  const w: [string, unknown][] = []; let act = "select", v: { stage?: string } = {}, one = false, head = false;
  const rows = () => (t === "shoot_days" ? db.days : db.lines).filter((r) => w.every(([k, x]) => (r as Record<string, unknown>)[k] === x));
  const run = () => {
    if (t === "content_items") {
      const ok = ["Approved>Crewed", "Crewed>Scheduled", "Scheduled>Editing", ...(db.direct ? ["Approved>Editing"] : [])].includes(`${db.stage}>${v.stage}`);
      if (!ok) return { data: null, error: { message: `You cannot move this item from ${db.stage} to ${v.stage}.` } };
      db.stage = v.stage as string; db.seen.push(db.stage);
      if (db.stage === "Crewed") { if (!db.days.some((d) => d.status === "draft")) db.days.push({ id: "new", resident_id: "r", status: "draft", shoot_date: null }); db.lines.push({ id: "mine", shoot_day_id: db.days.find((d) => d.status === "draft")!.id, content_id: "a" }); }
      return { data: [{ id: "a" }], error: null };
    }
    const hit = rows();
    if (act === "delete") { if (t === "shoot_days") db.days = db.days.filter((d) => !hit.includes(d)); else db.lines = db.lines.filter((l) => !hit.includes(l)); return { data: null, error: null }; }
    return head ? { count: hit.length, error: null } : { data: one ? hit[0] ?? null : hit, error: null };
  };
  const q: Record<string, unknown> = { select: (_: string, o?: { head?: boolean }) => { head = !!o?.head; return q; }, update: (x: { stage: string }) => { act = "update"; v = x; return q; }, delete: () => { act = "delete"; return q; }, eq: (k: string, x: unknown) => { w.push([k, x]); return q; }, is: (k: string, x: unknown) => { w.push([k, x]); return q; }, maybeSingle: () => { one = true; return q; }, then: (ok: (r: unknown) => void) => ok(run()) };
  return q;
} } }));
vi.mock("@/lib/team", () => ({ pushNow: () => undefined })); vi.mock("@/lib/chat", () => ({})); vi.mock("@/lib/chatLive", () => ({}));
import { startMaking } from "./studioMoves";
const post = { id: "a", stage: "Approved", resident_id: "r", project_id: null };

describe("starting a design", () => {
  beforeEach(() => { Object.assign(db, { stage: "Approved", direct: false, days: [], lines: [], seen: [] }); });
  it("reaches the designer today and leaves no empty shoot day behind", async () => { await startMaking(post); expect(db.stage).toBe("Editing"); expect(db.days).toEqual([]); expect(db.lines).toEqual([]); });
  it("leaves a draft shoot day that was already there, and its other posts", async () => {
    db.days = [{ id: "old", resident_id: "r", status: "draft", shoot_date: null }]; db.lines = [{ id: "x", shoot_day_id: "old", content_id: "b" }];
    await startMaking(post); expect(db.days.map((d) => d.id)).toEqual(["old"]); expect(db.lines.map((l) => l.id)).toEqual(["x"]);
  });
  it("goes in one step once the database allows it", async () => { db.direct = true; await startMaking(post); expect(db.seen).toEqual(["Editing"]); });
  it("never touches a confirmed shoot day", async () => { db.stage = "Crewed"; db.days = [{ id: "real", resident_id: "r", status: "confirmed", shoot_date: "2027-01-05" }]; db.lines = [{ id: "mine", shoot_day_id: "real", content_id: "a" }]; await startMaking({ ...post, stage: "Crewed" }); expect(db.days).toHaveLength(1); expect(db.lines).toHaveLength(1); });
});
