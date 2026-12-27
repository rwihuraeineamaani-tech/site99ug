import { describe, expect, it } from "vitest";
import { contentKind } from "./contentFlow";
import { isMaker, POST_TYPES, typeShort, wayOf } from "./making";
import { driveFolder, editorsOf, may, nextMove, statusOf, stepsFor, type Around, type Me, type Piece } from "./studio";
import { checkPicture, isStill, slidesOf } from "./contentVideos";
import { readType, typeWord } from "./contentSheet";

const piece = (o: Partial<Piece> = {}): Piece => ({ id: "a", ref_no: 1, title: "Menu", content_type: "Poster", stage: "Editing", resident_id: "r", project_id: null, planned_at: null, shoot_at: null, posted_at: null, metrics_due_at: null, edit_file_url: null, sent_direct: false, ...o });
const around = (o: Partial<Around> = {}): Around => ({ crew: [{ role: "Designer", user_id: "de" }], handler: "ha", clientApproves: false, hasVideo: false, openNotes: 0, today: "2026-12-28", ...o });
const me = (o: Partial<Me> = {}): Me => ({ id: "x", founder: false, content: false, admin: false, handler: false, ...o });
const keys = (p: Piece) => stepsFor(p).map((s) => s.key);

describe("how each type is made", () => {
  it("a poster has no shoot, a video and photos do", () => {
    expect(keys(piece())).toEqual(["plan", "edit", "review", "post", "live"]);
    expect(stepsFor(piece())[1].label).toBe("Design");
    expect(keys(piece({ content_type: "Photo set" }))).toContain("shoot"); expect(keys(piece({ content_type: "Long-form video" }))).toContain("shoot");
  });
  it("a poster already on a shoot day keeps its shoot", () => { expect(keys(piece({ shoot_at: "2026-12-20" }))).toContain("shoot"); expect(keys(piece({ stage: "Scheduled" }))).toContain("shoot"); });
  it("gives a design to the designer, and still accepts an editor", () => {
    expect(nextMove(piece(), around()).who).toEqual(["de"]); expect(nextMove(piece(), around({ crew: [] })).what).toBe("Choose a designer");
    expect(editorsOf([{ role: "Editor", user_id: "ed" }], "Poster")).toEqual(["ed"]); expect(isMaker("Designer", "Long-form video")).toBe(false);
  });
  it("uses the right words", () => { expect(statusOf(piece(), around()).text).toBe("Being designed"); expect(nextMove(piece({ stage: "Review" }), around()).what).toBe("Look at the design and decide"); expect(nextMove(piece({ stage: "Crewed" }), around()).what).toBe("Start the design"); });
  it("only a founder or the handler starts it, and only before it is being made", () => { expect(may("startMaking", piece({ stage: "Approved" }), me({ handler: true }), [])).toBe(true); expect(may("startMaking", piece({ stage: "Approved" }), me({ content: true }), [])).toBe(false); expect(may("startMaking", piece(), me({ founder: true, content: true }), [])).toBe(false); });
  it("counts every type where the monthly numbers expect it", () => { const want: Record<string, string> = { film: "video", motion: "video", photos: "photo", design: "photo" }; POST_TYPES.forEach((t) => { const db = /(video|reel|vlog)/i.test(t.type) || !/(photo|poster|carousel|still|graphic|image|slide)/i.test(t.type) ? "video" : "photo"; expect(contentKind(t.type)).toBe(db); expect(want[wayOf(t.type).key]).toBe(db); expect(readType(typeWord(t.type))).toBe(t.type); expect(typeShort(t.type)).toBe(t.short); }); });
});
describe("pictures", () => {
  it("knows a picture from a video", () => { expect(isStill("a/b.PNG")).toBe(true); expect(isStill("a/b.mp4")).toBe(false); expect("problem" in checkPicture({ name: "a.mp4", size: 5 })).toBe(true); expect(checkPicture({ name: "a.JPG", size: 5 })).toEqual({ type: "image/jpeg" }); });
  it("keeps slides in order", () => expect(slidesOf({ path: "1", pages: ["2", "3"] })).toEqual(["1", "2", "3"]));
  it("shows a Drive folder", () => { expect(driveFolder("https://drive.google.com/drive/folders/1AbCdEfGhIjK?usp=sharing")).toBe("https://drive.google.com/embeddedfolderview?id=1AbCdEfGhIjK#grid"); expect(driveFolder("https://drive.google.com/file/d/1AbCdEfGhIjK/view")).toBeNull(); });
});
