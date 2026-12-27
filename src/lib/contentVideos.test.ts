import { afterEach, describe, expect, it, vi } from "vitest";
import { checkVideo, clock, deleteDay, sizeLabel } from "./contentVideos";
import { PIECE, uploadPieces } from "./videoUpload";
import { supabase } from "@/integrations/supabase/client";

describe("video rules", () => {
  it("writes times and sizes people can read", () => {
    expect([clock(0), clock(75.9), clock(3661), clock(NaN)]).toEqual(["0:00", "1:15", "1:01:01", "0:00"]);
    expect([sizeLabel(4e7), sizeLabel(1.5e9)]).toEqual(["40 MB", "1.5 GB"]);
  });
  it("accepts phone and camera videos and refuses the rest", () => {
    expect(checkVideo({ name: "Final.MOV", size: 5 })).toEqual({ type: "video/quicktime" });
    expect(checkVideo({ name: "a.pdf", size: 5 })).toHaveProperty("problem");
    expect(checkVideo({ name: "a.mp4", size: 3 * 1024 ** 3 })).toHaveProperty("problem");
  });
  it("deletes 30 days after posting, never before", () => {
    expect(deleteDay("2026-12-01T10:00:00Z")?.toISOString()).toBe("2026-12-31T10:00:00.000Z");
    expect(deleteDay(null)).toBeNull();
  });
});

describe("upload in pieces", () => {
  afterEach(() => vi.restoreAllMocks());
  const start = (opts: { failAt?: number; lost?: boolean; status?: number } = {}) => {
    vi.spyOn(supabase.auth, "getSession").mockResolvedValue({ data: { session: { access_token: "t" } }, error: null } as never);
    let have = 0, n = 0;
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (_u: string, i: RequestInit) => {
      calls.push(i.method as string);
      if (i.method === "POST") return new Response(null, { status: opts.status ?? 201, headers: { location: "/storage/v1/upload/resumable/abc" } });
      if (i.method === "HEAD") return new Response(null, { status: 200, headers: { "upload-offset": String(have) } });
      n++;
      if (Number((i.headers as Record<string, string>)["upload-offset"]) !== have) return new Response(null, { status: 409 });
      if (n === opts.failAt) {
        if (opts.lost) have += (i.body as Blob).size;
        throw new TypeError("Failed to fetch");
      }
      have += (i.body as Blob).size;
      return new Response(null, { status: 204, headers: { "upload-offset": String(have) } });
    });
    return { calls, got: () => have };
  };
  const file = new File([new Uint8Array(PIECE * 2 + 10)], "a.mp4");
  const run = () => uploadPieces({ file, bucket: "b", path: "p", type: "video/mp4", retry: [0, 0, 0] });
  it("sends every byte", async () => {
    const s = start();
    await run();
    expect(s.got()).toBe(file.size);
    expect(s.calls).toEqual(["POST", "PATCH", "PATCH", "PATCH"]);
  });
  it("carries on after the internet drops, whether or not the last piece arrived", async () => {
    for (const lost of [false, true]) {
      const s = start({ failAt: 2, lost });
      await run();
      expect(s.got()).toBe(file.size);
      expect(s.calls).toContain("HEAD");
    }
  });
  it("stops at once when the storage says no", async () => {
    const s = start({ status: 413 });
    await expect(run()).rejects.toThrow(/this big/);
    expect(s.calls).toEqual(["POST"]);
  });
});
