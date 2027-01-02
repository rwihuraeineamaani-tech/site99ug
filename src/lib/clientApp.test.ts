import { describe, expect, it } from "vitest";
import { ideaParts, look, results, sortHome, waits, whenOf, type ClientInfo, type Post } from "./clientApp";

const c = { approves: true, me: null } as unknown as ClientInfo;
const post = (o: Partial<Post>): Post => ({ id: "1", title: "A", stage: "Review", content_type: "Vertical short-form video", platforms: ["Instagram"], posted_at: null, posted_links: null, cancelled_at: null, cancelled_reason: null, shoot_at: null, source: null, metrics: null, client_reviewed_at: null, created_at: "2027-01-01", file: null, votes: [], i_voted: false, makers: [], caption_suggestions: null, ...o }) as Post;

describe("the client app", () => {
  it("asks only people who may answer", () => {
    expect(waits(post({}), c)).toBe(true);
    expect(waits(post({}), { approves: false, me: null })).toBe(false);
    expect(waits(post({}), { approves: true, me: { approve: false } as never })).toBe(false);
    expect(waits(post({ i_voted: true }), c)).toBe(false);
  });
  it("says where a post is in plain words", () => {
    expect(look(post({}), c).text).toBe("Needs you");
    expect(look(post({ stage: "Handover" }), c).text).toBe("Ready");
    expect(look(post({ stage: "Editing", client_review_state: "changes" }), c).text).toBe("Changing");
    expect(look(post({ stage: "Review" }), { approves: false, me: null }).text).toBe("Being checked");
    expect(look(post({ posted_at: "2027-01-01T10:00:00Z", stage: "Posted" }), c).text).toBe("Live");
  });
  it("names the day the way people do", () => {
    expect(whenOf(post({ scheduled_post_at: "2027-01-05T15:00:00Z" }), "2027-01-02")).toBe("Tuesday at 18:00");
    expect(whenOf(post({ scheduled_post_at: "2027-01-03T15:00:00Z" }), "2027-01-02")).toBe("Tomorrow at 18:00");
    expect(whenOf(post({}), "2027-01-02")).toBe("Day to be confirmed");
  });
  it("leaves out what was cancelled and what has passed", () => {
    const s = sortHome([post({ id: "a", scheduled_post_at: "2027-01-09T09:00:00Z", stage: "Handover" }), post({ id: "b", scheduled_post_at: "2027-01-05T09:00:00Z", stage: "Handover" }), post({ id: "x", scheduled_post_at: "2027-01-06T09:00:00Z", cancelled_at: "2027-01-01" }), post({ id: "o", scheduled_post_at: "2026-12-06T09:00:00Z", stage: "Handover" })], c, "2027-01-02");
    expect(s.next.map((p) => p.id)).toEqual(["b", "a"]);
  });
  it("talks about the last month that has numbers", () => {
    const r = results([post({ posted_at: "2026-12-10T09:00:00Z", metrics: { views: "300" } }), post({ posted_at: "2026-11-10T09:00:00Z", metrics: { views: "100" } })], new Date("2027-01-02T09:00:00Z"));
    expect(r.any && [r.name, r.views, r.change]).toEqual(["December", 300, "200 more than November"]);
  });
  it("finds the link and a title in an idea", () => expect(ideaParts("Film the breakfast table. Morning light please https://x.co/a")).toEqual({ title: "Film the breakfast table", body: "Film the breakfast table. Morning light please", link: "https://x.co/a" }));
});
