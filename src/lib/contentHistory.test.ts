import { describe, expect, it } from "vitest";
import { say, tidy, whoDid, type Line } from "@/lib/contentHistory";
let n = 0;
const l = (what: string, c: Partial<Line> = {}): Line => ({ id: ++n, at: `2027-01-02T09:${String(n).padStart(2, "0")}:00Z`, actor: "a", kind: "staff", what, note: null, detail: {}, old: false, ...c });
const name = (id: string) => ({ a: "Ann", b: "Ben" })[id] ?? "Someone", t = (x: Line) => say(x, name).text;
describe("post history", () => {
  it("says each thing in plain words", () => {
    expect(t(l("uploaded", { detail: { version: 2, size: 5_200_000 } }))).toBe("uploaded version 2, 5.2 MB"); expect(t(l("comment", { detail: { second: 65.4, version: 2 } }))).toBe("commented at 1:05 on version 2"); expect(t(l("comment", { detail: { second: 0 } }))).toBe("commented");
    expect(t(l("stage", { detail: { from: "Review", to: "Handover" } }))).toBe("approved it"); expect(t(l("stage", { detail: { from: "Review", to: "Editing" } }))).toBe("sent it back for changes"); expect(t(l("stage", { detail: { from: "Shooting", to: "Editing" } }))).toBe("sent it to the editor"); expect(t(l("stage", { detail: { from: "Handover", to: "Posted" } }))).toBe("marked it as posted");
    expect(say(l("link_added", { note: "TikTok: https://vt.tiktok.com/x/" }), name)).toMatchObject({ text: "pasted the TikTok link", url: "https://vt.tiktok.com/x/" }); expect(say(l("link_added", { note: "Instagram: Dine with us" }), name).url).toBeNull();
    expect(t(l("crew_changed", { detail: { role: "Editor", was_role: "Editor", user: "b", was_user: "a" } }))).toBe("changed Editor from Ann to Ben"); expect(t(l("crew_on", { detail: { role: "Editor" } }))).toBe("put nobody yet on Editor"); expect(t(l("something new"))).toBe("changed it");
  });
  it("answers who did each job, each person once, and never guesses a name", () => {
    const r = whoDid([l("uploaded"), l("uploaded", { actor: "b" }), l("uploaded"), l("link_added", { actor: null, kind: "unknown" }), l("link_added", { actor: null, kind: "unknown" }), l("client_approved", { actor: "c", kind: "client" })]);
    expect(r.map((x) => [x.label, x.lines.map((y) => y.actor)])).toEqual([["Uploaded by", ["a", "b"]], ["Approved by", ["c"]], ["Pasted the links", [null]]]);
  });
  it("joins the same save made again and again", () => {
    const r = tidy([l("caption", { note: "one", detail: { first: true } }), l("caption", { note: "two" }), l("caption", { note: "three", actor: "b" }), l("comment"), l("comment")]);
    expect(r.map((x) => [x.what, x.note, x.detail.first ?? false])).toEqual([["comment", null, false], ["comment", null, false], ["caption", "three", false], ["caption", "two", true]]);
  });
});
