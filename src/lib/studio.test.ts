import { describe, expect, it } from "vitest";
import { drivePreview, isMine, lateDays, may, nextMove, postDay, readNotes, seconds, statusOf, stepOf, STEPS, writeNotes, wrongApp, type Around, type Me, type Piece } from "./studio";

const T = "2026-12-27";
const piece = (o: Partial<Piece> = {}): Piece => ({ id: "a", ref_no: 1, title: "Quiz", content_type: "Vertical short-form video", stage: "Editing", resident_id: "r", project_id: null, planned_at: null, shoot_at: null, posted_at: null, metrics_due_at: null, edit_file_url: null, sent_direct: false, ...o });
const around = (o: Partial<Around> = {}): Around => ({ crew: [{ role: "Editor", user_id: "ed" }, { role: "Shooter", user_id: "sh" }], handler: "ha", clientApproves: false, hasVideo: false, openNotes: 0, today: T, ...o });
const me = (o: Partial<Me> = {}): Me => ({ id: "x", founder: false, content: false, admin: false, handler: false, ...o });

describe("days", () => {
  it("does not take the shoot day for a posting day", () => {
    const p = piece({ planned_at: "2026-12-20", shoot_at: "2026-12-20" });
    expect(postDay(p)).toBeNull(); expect(lateDays(p, T)).toBe(0);
    expect(lateDays(piece({ planned_at: "2026-12-25", shoot_at: "2026-12-20" }), T)).toBe(2);
    expect(postDay(piece({ planned_at: "2026-12-20", shoot_at: "2026-12-20", scheduled_post_at: "2026-12-28T21:30:00Z" }))).toBe("2026-12-29");
  });
  it("is never late once live or cancelled", () => { expect(lateDays(piece({ stage: "Posted", planned_at: "2026-12-01" }), T)).toBe(0); expect(lateDays(piece({ cancelled_at: "x", planned_at: "2026-12-01" }), T)).toBe(0); });
});
describe("whose move", () => {
  it("covers every stage", () => { STEPS.flatMap((s) => s.stages).forEach((stage) => { expect(stepOf(stage)).not.toBeNull(); expect(nextMove(piece({ stage }), around()).what).toBeTruthy(); expect(statusOf(piece({ stage }), around()).text).toBeTruthy(); }); });
  it("gives the edit to the editor and asks for one when there is none", () => {
    expect(isMine(piece(), around(), me({ id: "ed" }))).toBe(true); expect(isMine(piece(), around(), me({ id: "sh" }))).toBe(false);
    const none = around({ crew: [] }); expect(nextMove(piece(), none).what).toBe("Choose an editor"); expect(isMine(piece(), none, me({ id: "ha", handler: true }))).toBe(true);
  });
  it("waits for the client only when the client approves", () => {
    const p = piece({ stage: "Review" });
    expect(nextMove(p, around({ clientApproves: true })).role).toBe("client"); expect(isMine(p, around({ clientApproves: true }), me({ founder: true }))).toBe(false);
    expect(isMine(p, around(), me({ founder: true }))).toBe(true);
  });
  it("numbers are nobody's move before they are due", () => { const p = piece({ stage: "Posted", metrics_due_at: "2026-12-30" }); expect(nextMove(p, around()).role).toBe("nobody"); expect(nextMove({ ...p, metrics_due_at: T }, around()).who).toEqual(["ha"]); });
});
describe("who may do what, as in the database", () => {
  const crew = around().crew;
  it("only founders decide a cut", () => { const p = piece({ stage: "Review" }); expect(may("decideCut", p, me({ founder: true, content: true }), crew)).toBe(true); expect(may("decideCut", p, me({ id: "ed", content: true }), crew)).toBe(false); });
  it("only a founder or the handler posts", () => { const p = piece({ stage: "Handover" }); expect(may("post", p, me({ id: "ha", handler: true }), crew)).toBe(true); expect(may("post", p, me({ id: "ed", content: true }), crew)).toBe(false); });
  it("the team hands in, a stranger does not", () => { expect(may("handIn", piece(), me({ id: "sh" }), crew)).toBe(true); expect(may("handIn", piece(), me({ content: true }), crew)).toBe(false); });
  it("nothing moves on a cancelled post", () => { const p = piece({ cancelled_at: "x" }); expect(may("handIn", p, me({ id: "ed" }), crew)).toBe(false); expect(may("restore", p, me({ content: true }), crew)).toBe(true); });
  it("a founder who may not edit content is not offered moves that would fail", () => expect(may("decideCut", piece({ stage: "Review" }), me({ founder: true }), crew)).toBe(false));
});
describe("comments kept with the post", () => {
  it("reads back what it wrote", () => { const l = [{ at: 12, body: "Trim the intro", by: "Rwihura", done: false }, { at: null, body: "Louder music (chorus)", by: "Ann", done: true }]; expect(readNotes(writeNotes(l))).toEqual(l); });
  it("reads old free text as one comment", () => expect(readNotes("Trim it\nand fix colour")).toEqual([{ at: null, body: "Trim it\nand fix colour", by: "", done: false }]));
  it("reads times", () => { expect(seconds("1:05")).toBe(65); expect(seconds("12")).toBe(12); expect(seconds("1:02:03")).toBe(3723); expect(seconds("a")).toBeNull(); });
});
describe("links", () => {
  it("finds a Drive video", () => { expect(drivePreview("https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing")).toBe("https://drive.google.com/file/d/1AbCdEfGhIjK/preview"); expect(drivePreview("https://drive.google.com/drive/folders/1AbCdEfGhIjK")).toBeNull(); });
  it("spots a link from another app", () => { expect(wrongApp("Instagram", "https://www.tiktok.com/@a/1")).toBe(true); expect(wrongApp("TikTok", "https://vm.tiktok.com/x")).toBe(false); expect(wrongApp("X", "https://netflix.com/a")).toBe(true); expect(wrongApp("Instagram", "")).toBe(false); });
});
