import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { canOpenPage, routeForEntity } from "./approvals";

type Ev = { notification: { close: () => void; data: { path: string } }; waitUntil: (p: Promise<unknown>) => void };
/* Runs the real alert file with a pretend phone around it. */
async function press(o: { open: boolean; hears?: boolean; canMove?: boolean }) {
  const on: Record<string, (e: Ev) => void> = {}, did: string[] = [];
  const page = { url: "https://site99ug.com/app", focus: async () => { did.push("focus"); }, navigate: async (u: string) => { if (!o.canMove) throw new TypeError("not the active worker"); did.push(`navigate ${u}`); }, postMessage: (m: { path: string }, [port]: MessagePort[]) => { if (o.hears) { did.push(`go ${m.path}`); port.postMessage("ok"); } } };
  const self = { location: { origin: "https://site99ug.com", href: "https://site99ug.com/firebase-messaging-sw.js?a=1", toString: () => "https://site99ug.com/firebase-messaging-sw.js?a=1" }, addEventListener: (n: string, f: (e: Ev) => void) => { on[n] = f; }, skipWaiting: () => undefined, clients: { claim: async () => undefined, matchAll: async () => (o.open ? [page] : []), openWindow: async (u: string) => { did.push(`window ${u}`); } } };
  const firebase = { initializeApp: () => undefined, messaging: () => ({ onBackgroundMessage: () => undefined }) };
  new Function("self", "importScripts", "firebase", "MessageChannel", readFileSync("public/firebase-messaging-sw.js", "utf8"))(self, () => undefined, firebase, MessageChannel);
  let done: Promise<unknown> = Promise.resolve();
  on.notificationclick({ notification: { close: vi.fn(), data: { path: "/app/content/202?x=1" } }, waitUntil: (p) => { done = p; } });
  await done; return did;
}
describe("pressing a phone alert", () => {
  it("moves the open app to the right page", async () => expect(await press({ open: true, hears: true })).toEqual(["focus", "go /app/content/202?x=1"]));
  it("still gets there when an older copy of the app is open", async () => { expect(await press({ open: true, canMove: true })).toEqual(["focus", "navigate https://site99ug.com/app/content/202?x=1"]); expect(await press({ open: true })).toEqual(["focus", "window https://site99ug.com/app/content/202?x=1"]); }, 8000);
  it("opens the app when it is closed", async () => expect(await press({ open: false })).toEqual(["window https://site99ug.com/app/content/202?x=1"]));
});
describe("Open buttons", () => {
  it("go to the post itself", () => { expect(routeForEntity("content_item", "abc")).toBe("/app/content/abc"); expect(routeForEntity("loan")).toBe("/app/finance/loans"); });
  it("hide when the page is not for this person", () => { const no = { finance: false, legal: false, sales: false }; expect(["/app/finance/loans", "/app/legal/contracts", "/app/sales"].some((t) => canOpenPage(t, no))).toBe(false); expect(["/app/finance/requests", "/app/content/1", "/app/strategy/approvals"].every((t) => canOpenPage(t, no))).toBe(true); });
});
