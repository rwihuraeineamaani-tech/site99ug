import { describe, expect, it } from "vitest";
import { emojiCount, findItems, foldReactions, listTime, mentionQuery, parts, snippet, splitQuote, together, withQuote, type Linkable } from "./chatText";

const items: Linkable[] = [
  { kind: "client", id: "a", label: "Example Springs", title: "Example Springs", sub: "Client", to: "/a" },
  { kind: "client", id: "b", label: "Example", title: "Example", sub: "Client", to: "/b" },
  { kind: "content", id: "c", label: "Quiz (final) night (IDEA-0005)", title: "Quiz (final) night", sub: "Example Springs", to: "/c" },
];
const msg = (id: string, sender_id: string, body: string, created_at = "2026-12-27T08:00:00Z") => ({ id, sender_id, body, created_at });

describe("mentions", () => {
  it("links the longest name and the post by its code", () => {
    const p = parts("See @Example Springs, and @Quiz (final) night (IDEA-0005).", items);
    expect(p.map((x) => ("item" in x ? x.item.id : "text" in x ? x.text : ""))).toEqual(["See ", "a", ", and ", "c", "."]);
  });
  it("still finds a post after its name changed", () => expect(parts("@Old name (IDEA-0005)", items)[0]).toMatchObject({ item: { id: "c" } }));
  it("leaves emails and unknown names alone", () => expect(parts("me@Example.com @Nobody", items)).toEqual([{ text: "me@Example.com @Nobody" }]));
  it("does not cut a longer word", () => expect(parts("@Examples", items)).toEqual([{ text: "@Examples" }]));
  it("finds web links without the full stop", () => expect(parts("Go to https://site99ug.com/a.", items)[1]).toEqual({ url: "https://site99ug.com/a" }));
  it("knows when a name is being picked", () => {
    expect(mentionQuery("Hi @Exa", items)).toBe("Exa");
    expect(mentionQuery("Hi @", items)).toBe("");
    expect(mentionQuery("Hi @Example Springs and", items)).toBeNull();
    expect(mentionQuery("a@b", items)).toBeNull();
  });
  it("searches names, codes and clients", () => { expect(findItems(items, "0005")[0].id).toBe("c"); expect(findItems(items, "spr", "client").map((i) => i.id)).toEqual(["a"]); });
});
describe("answers and emojis", () => {
  it("keeps the answer first and reads it back", () => {
    const b = withQuote("Yes", { name: "Ann: X", text: "Can we\nmove it?" });
    expect(b.startsWith("Yes")).toBe(true);
    expect(splitQuote(b)).toEqual({ text: "Yes", quote: { name: "Ann  X", text: "Can we move it?" } });
    expect(snippet(b)).toBe("Yes");
  });
  it("counts emojis", () => { expect(emojiCount("👍")).toBe(1); expect(emojiCount("👍🏾 ❤️")).toBe(2); expect(emojiCount("ok 👍")).toBe(0); expect(emojiCount("12")).toBe(0); expect(emojiCount("🇺🇬")).toBe(1); });
  it("puts a one emoji answer on its message, and only there", () => {
    const r = foldReactions([msg("1", "x", "Done"), msg("2", "me", withQuote("👍", { name: "Ann", text: "Done" })), msg("3", "me", withQuote("👍", { name: "Ann", text: "Gone" }))], "me");
    expect(r.shown.map((m) => m.id)).toEqual(["1", "3"]);
    expect(r.on.get("1")).toEqual([{ emoji: "👍", ids: ["2"], mine: "2" }]);
  });
});
describe("times", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  it("reads like a phone", () => { expect(listTime("2026-12-27T07:10:00Z", now)).toBe("10:10"); expect(listTime("2026-12-26T07:10:00Z", now)).toBe("Yesterday"); expect(listTime("2026-12-23T07:10:00Z", now)).toBe("Wednesday"); expect(listTime("2026-12-01T07:10:00Z", now)).toBe("1 Dec"); });
  it("groups close messages", () => { expect(together(msg("1", "a", ""), msg("2", "a", "", "2026-12-27T08:04:00Z"))).toBe(true); expect(together(msg("1", "a", ""), msg("2", "a", "", "2026-12-27T08:06:00Z"))).toBe(false); });
});
