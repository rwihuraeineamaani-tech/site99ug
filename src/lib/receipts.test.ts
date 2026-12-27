import { describe, expect, it } from "vitest";
import { missingReceipts } from "./receipts";
import { SCAN } from "./scanner";

const line = (id: string, o = {}) => ({ id, direction: "out", category: "general", attachment_path: null, transaction_id: null, reverses_id: null, ...o });

describe("missing receipts", () => {
  it("lists only money out that has no receipt anywhere", () => {
    const rows = [
      line("missing"),
      line("has", { attachment_path: "a.pdf" }),
      line("board", { transaction_id: "t1" }),
      line("boardNone", { transaction_id: "t2" }),
      line("in", { direction: "in" }),
      line("transfer", { category: "transfer" }),
      line("charge", { charge_for_id: "missing" }),
      line("mistake"),
      line("undo", { reverses_id: "mistake", direction: "in" }),
    ];
    expect([...missingReceipts(rows, { t1: { invoice_path: "x.pdf" }, t2: { invoice_path: null } })]).toEqual(["missing", "boardNone"]);
  });
});

describe("scanner", () => {
  it("writes one PDF page per scanned page", () => {
    const jpg = new Uint8Array([255, 216, 255, 217]);
    const text = new TextDecoder("latin1").decode(SCAN.pdf([{ w: 100, h: 141, jpg }, { w: 141, h: 100, jpg }]));
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 2");
    expect(text).toContain("[0 0 595.28 841.89]");
    expect(text).toContain("[0 0 841.89 595.28]");
  });
  it("refuses crossed corners and makes safe file names", () => {
    expect(SCAN.good([[0, 0], [1, 0], [1, 1], [0, 1]])).toBe(true);
    expect(SCAN.good([[0, 0], [1, 1], [1, 0], [0, 1]])).toBe(false);
    expect(SCAN.slug("Contract: Salama / 2026")).toBe("contract-salama-2026");
  });
});
