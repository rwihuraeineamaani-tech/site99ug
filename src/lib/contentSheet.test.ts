import { describe, expect, it } from "vitest";
import type { Item } from "@/hooks/useStudio";
import { reachable, columns, pathTo, planPaste, rate, readDay, readPaste, readStatus, readTime, readType, sheetStatus, shown, toSave, totals, value } from "@/lib/contentSheet";

const post = (v: Partial<Item> = {}) => ({ id: "a", ref_no: 1, title: "Quiz Night", content_type: "Poster", stage: "Approved", resident_id: "r", planned_at: "2026-11-05", scheduled_post_at: "2026-11-05T09:00:00Z", shoot_at: null, posted_at: null, cancelled_at: null, platforms: ["Instagram"], posted_links: [], posted_slots: null, metrics: null, caption_suggestions: null, client_caption: null, notes: null, edit_file_url: null, ...v }) as unknown as Item;
const cols = columns(["Instagram", "TikTok"], false), col = (id: string) => cols.find((c) => c.id === id)!;

describe("content calendar sheet", () => {
  it("reads the dates, windows, types and statuses the Google Sheet uses", () => {
    expect(["Mon, Nov 2", "2 Nov", "2/11/2026", "2026-11-02", "November 2, 2026"].map((t) => readDay(t, "2026-11"))).toEqual(Array(5).fill("2026-11-02"));
    expect(readDay("Fri, Jan 1", "2026-12")).toBe("2027-01-01");
    expect([readDay("31 Feb", "2026-11"), readDay("soon", "2026-11")]).toEqual([null, null]);
    expect(["Evening 7pm-10pm", "work 2pm-4pm", "Lunch 12-2pm", "early morning 5am-8am", "commuter 5pm-7pm", "Latenight 10pm-1am", "Sweet Spot 6pm-9pm", "7:30", "7pm"].map(readTime)).toEqual(["19:00", "14:00", "12:00", "05:00", "17:00", "22:00", "18:00", "07:30", "19:00"]);
    expect(["Short Form Video", "Carousel", "Still Post", "Graphic Poster"].map(readType)).toEqual(["Vertical short-form video", "Carousel", "Poster", "Poster"]);
    expect(["Planned", "Recorded / Editing", "Under Review", "Ready", "Posted", "Cancelled"].map(readStatus)).toEqual(["Planned", "Editing", "Under review", "Ready", "Posted", "Cancelled"]);
  });
  it("keeps line breaks in a copied caption", () => { expect(readPaste('a\t"one\ntwo ""x"""\tb\nc\td\n')).toEqual([["a", 'one\ntwo "x"', "b"], ["c", "d"]]); });
  it("saves a number without losing the other app's", () => {
    const i = post({ stage: "Posted", metrics: { by_platform: { TikTok: { views: "50", saves: "3" } }, note: "Good" } }), v = toSave(i, col("Instagram:views"), "1,204", "2026-11") as { metrics: { by_platform: Record<string, Record<string, string>>; note: string; views: string } };
    expect(v.metrics.by_platform).toEqual({ TikTok: { views: "50", saves: "3" }, Instagram: { views: "1204", impressions: "1204" } }); expect(v.metrics.note).toBe("Good"); expect(v.metrics.views).toBe("1254");
    expect(() => toSave(i, col("Instagram:views"), "many", "2026-11")).toThrow("Type a number.");
  });
  it("moves the date and keeps the hour, and keeps a client's own caption", () => {
    expect(toSave(post(), col("date"), "7 Nov", "2026-11")).toEqual({ planned_at: "2026-11-07", scheduled_post_at: "2026-11-07T12:00:00+03:00" });
    expect(toSave(post({ client_caption: "Theirs" }), col("caption"), "New", "2026-11")).toEqual({ client_caption: "New" });
    expect(toSave(post(), col("link:TikTok"), "https://vt.tiktok.com/x", "2026-11")).toMatchObject({ posted_links: ["TikTok: https://vt.tiktok.com/x"], platforms: ["Instagram", "TikTok"] });
  });
  it("shows our caption when the client's box is empty", () => { expect(value(post({ client_caption: "", caption_suggestions: "Ours" }), col("caption"))).toBe("Ours"); });
  it("goes through every step, and never backwards by surprise", () => {
    expect(pathTo("Approved", "Ready")).toEqual(["Crewed", "Scheduled", "Editing", "Review", "Handover"]);
    expect(pathTo("Shooting", "Editing")).toEqual(["Editing"]); expect(pathTo("Review", "Editing")).toEqual(["Editing"]);
    expect(() => pathTo("Posted", "Planned")).toThrow(); expect(() => pathTo("Handover", "Editing")).toThrow();
    expect(sheetStatus(post({ cancelled_at: "x" }))).toBe("Cancelled");
  });
  it("plans a paste from the Google Sheet, with its extra date column", () => {
    const p = planPaste([["Thu, Nov 5", "", "Planned", "Quiz Night", "Lunch 12-2pm", "Graphic Poster", "Come and win"], ["Fri, Nov 6", "Mon, Nov 2", "Planned", "Pool", "Evening 7pm-10pm", "Short Form Video", "Splash"], ["Sat, Nov 7", "", "Planned", "", "", "", ""]], { row: 0, col: 0 }, [post()], cols, "2026-11", () => null);
    expect(p.cells.map((c) => [c.col.id, c.text])).toEqual([["caption", "Come and win"]]);
    expect(p.rows).toEqual([{ date: "2026-11-06", time: "19:00", title: "Pool", type: "Vertical short-form video", caption: "Splash", drive: "", notes: "", ready: null }]);
    expect(p.left).toHaveLength(1);
  });
  it("adds up the month without cancelled posts", () => {
    const l = [post({ stage: "Posted", metrics: { by_platform: { Instagram: { views: "1000", likes: "40", comments: "10" } } } }), post({ id: "b" }), post({ id: "c", cancelled_at: "x" })];
    expect(totals(l, ["Instagram"])).toEqual({ all: 2, done: 1, share: 50, cancelled: 1, apps: [{ app: "Instagram", views: 1000, rate: 5 }] });
    expect(rate({ likes: "5" })).toBeNull(); expect(shown(l[0], col("Instagram:rate"))).toBe("5.00%"); expect(value(l[1], col("window"))).toBe("12:00");
  });
});

describe("reachable", () => {
  const p = (stage: string, x = {}) => ({ stage, cancelled_at: null, posted_at: null, editor_done_at: null, ...x }) as never;
  it("offers a step back only when the database allows it", () => {
    expect(reachable(p("Editing"), "Planned", false, false)).toBe(false);
    expect(reachable(p("Editing"), "Planned", false, true)).toBe(true);
    expect(reachable(p("Editing", { editor_done_at: "2026-12-01" }), "Planned", false, true)).toBe(false);
    expect(reachable(p("Editing", { editor_done_at: "2026-12-01" }), "Planned", true, true)).toBe(true);
  });
  it("does not cancel what is posted", () => { expect(reachable(p("Posted", { posted_at: "2026-12-01" }), "Cancelled", true, true)).toBe(false); });
});
