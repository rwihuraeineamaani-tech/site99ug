import { describe, expect, it } from "vitest";
import { monthDays, viewsByMonth } from "./clientViews";

const now = new Date("2026-12-27T10:00:00+03:00");
describe("client views", () => {
  it("adds every platform, by the month the video went out in Kampala", () => {
    const rows = viewsByMonth([
      { posted_at: "2026-12-05T09:00:00Z", platforms: ["Instagram", "TikTok"], metrics: { by_platform: { Instagram: { views: "1.5k" }, TikTok: { views: "500" } } } },
      { posted_at: "2026-11-30T22:00:00Z", platforms: ["TikTok"], metrics: { views: "100" } },
      { posted_at: "2026-12-20T09:00:00Z", platforms: ["TikTok"], metrics: {} },
      { posted_at: null, platforms: [], metrics: { views: "9" } },
      { posted_at: "2025-01-01T09:00:00Z", platforms: [], metrics: { views: "9" } },
    ], now);
    expect(rows).toHaveLength(6);
    expect(rows[5]).toMatchObject({ label: "Dec", views: 2100, posts: 3, counted: 2 });
    expect(rows[4]).toMatchObject({ label: "Nov", views: 0, posts: 0 });
  });
  it("knows how much of the month is gone", () => {
    expect(monthDays(now)).toEqual({ gone: 27, total: 31 });
    expect(monthDays(new Date("2026-02-28T22:00:00Z"))).toEqual({ gone: 1, total: 31 });
  });
});
