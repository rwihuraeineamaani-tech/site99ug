import { describe, expect, it } from "vitest";
import { latest, linksOf, sortRemarks, type Numbers, type Remark } from "@/lib/performance";
const n = (platform: string, on_date: string, c: Partial<Numbers>): Numbers => ({ content_id: "a", platform, on_date, views: null, likes: null, comments: null, shares: null, saves: null, ...c });
describe("client performance", () => {
  it("adds up the apps and says what each gained", () => {
    const r = latest([n("TikTok", "2027-01-02", { likes: 60, saves: 8 }), n("Instagram", "2027-01-03", { likes: 15, comments: 0 }), n("Instagram", "2027-01-02", { likes: 11, comments: 1 })]);
    expect(r.now).toEqual({ likes: 75, saves: 8, comments: 0 }); expect(r.gained).toEqual({ likes: 4, comments: -1 }); expect(r.on).toBe("2027-01-03"); expect(r.apps.map((a) => a.platform)).toEqual(["Instagram", "TikTok"]); expect(latest([]).on).toBeNull();
  });
  it("puts complaints and buyers first, and answered ones last", () => {
    const c = (id: string, kind: Remark["kind"], handled_at: string | null = null) => ({ id, kind, handled_at, found_on: "2027-01-02" }) as Remark;
    expect(sortRemarks([c("p", "praise"), c("done", "complaint", "x"), c("l", "lead"), c("c", "complaint")]).map((x) => x.id)).toEqual(["c", "l", "p", "done"]);
  });
  it("skips links that are not links", () => expect(linksOf({ posted_links: ["Instagram: Dine with us today", "TikTok: https://vt.tiktok.com/x/"] }).map((l) => l.platform)).toEqual(["TikTok"]));
});
