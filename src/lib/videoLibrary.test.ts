import { describe, expect, it } from "vitest";
import { daysLeft, videoState } from "./videoLibrary";
const i = (o: object) => ({ stage: "Handover", posted_at: null, client_review_state: null, client_approves: true, ...o });
describe("the video library", () => {
  it("puts each video where it is", () => {
    const v = { deleted_at: null };
    expect(videoState(v, i({ stage: "Review" }))).toBe("client");
    expect(videoState(v, i({ stage: "Review", client_review_state: "approved" }))).toBe("signoff");
    expect(videoState(v, i({ stage: "Review", client_approves: false }))).toBe("signoff");
    expect(videoState(v, i({}))).toBe("ready");
    expect(videoState(v, i({ stage: "Review", client_review_state: "changes" }))).toBe("changes");
    expect(videoState(v, i({ stage: "Editing" }))).toBe("editing");
    expect(videoState(v, i({ posted_at: "2026-12-01T00:00:00Z" }))).toBe("posted");
    expect(videoState({ deleted_at: "x" }, i({}))).toBe("deleted");
  });
  it("counts the days to deletion", () => {
    expect(daysLeft("2026-12-01T09:00:00Z", new Date("2026-12-27T09:00:00Z"))).toBe(4);
    expect(daysLeft("2026-10-01T09:00:00Z", new Date("2026-12-27T09:00:00Z"))).toBe(0);
    expect(daysLeft(null)).toBeNull();
  });
});
