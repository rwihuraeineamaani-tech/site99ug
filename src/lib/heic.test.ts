import { describe, expect, it } from "vitest";
import { isHeic, readable } from "./heic";
import { checkPicture } from "./contentVideos";
describe("iPhone photos", () => {
  it("knows one by its name or its type", () => { expect(isHeic({ name: "IMG_01.HEIC" })).toBe(true); expect(isHeic({ name: "a.heif" })).toBe(true); expect(isHeic({ name: "photo", type: "image/heic" })).toBe(true); expect(isHeic({ name: "a.jpg", type: "image/jpeg" })).toBe(false); });
  it("leaves every other file alone", async () => { const f = new File(["x"], "a.png", { type: "image/png" }); expect(await readable(f)).toBe(f); });
  it("stores one as a JPG", () => expect(checkPicture({ name: "IMG_01.HEIC", size: 5 })).toEqual({ type: "image/jpeg" }));
});
