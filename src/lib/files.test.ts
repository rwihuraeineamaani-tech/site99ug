import { describe, expect, it } from "vitest";
import { utils, write } from "@e965/xlsx";
import { checkFiles, fileLine, filesOf, onlyFiles, plan } from "./chatFiles";
import { cleanName, fileProblem, givenName, kindName, kindOf, sizeName } from "./files";
import { colName, MAX_ROWS, readSheets } from "./readSheet";

describe("what a file is", () => {
  it("goes by the name, then the type", () => {
    expect(["a.PDF", "b.docx", "c.xls", "d.csv", "e.HEIC", "f.doc", "g.pptx", "h.mov"].map((n) => kindOf(n))).toEqual(["pdf", "word", "sheet", "sheet", "image", "other", "other", "video"]);
    expect(kindOf("contract", "application/pdf")).toBe("pdf"); expect(kindOf("trick.zip", "image/png")).toBe("other"); expect(kindOf("x", "image/svg+xml")).toBe("other");
    expect(kindName("old.doc")).toBe("Word"); expect(kindName("x.pptx")).toBe("PowerPoint"); expect(sizeName(2_400_000)).toBe("2.4 MB"); expect(sizeName(10)).toBe("1 KB");
  });
  it("keeps names readable and safe to store", () => { expect(cleanName("Site 99 / Übersicht (final).pdf")).toBe("Site-99-U-bersicht-final-.pdf"); expect(cleanName("../../x.pdf")).toBe("x.pdf"); expect(givenName("abc/0f8fad5b-d9cb-469f-a165-70867728950e-Contract.pdf")).toBe("Contract.pdf"); expect(givenName("abc/0f8fad5b-d9cb-469f-a165-70867728950e.pdf")).toBe("file.pdf"); });
  it("refuses programs, empty files and very big ones", () => { expect(fileProblem({ name: "a.exe", size: 5 })).toMatch(/program/); expect(fileProblem({ name: "a.pdf", size: 0 })).toMatch(/empty/); expect(fileProblem({ name: "a.pdf", size: 3e7 })).toMatch(/25 MB/); expect(fileProblem({ name: "a.pdf", size: 5 })).toBeNull(); });
});
describe("files on a message", () => {
  const f = (n: string) => new File(["x"], n, { type: "application/pdf" });
  it("says what came when there are no words", () => { const l = [f("A.pdf"), f("B.docx")]; expect(fileLine(l)).toBe("📎 A.pdf, B.docx"); expect(onlyFiles("📎 A.pdf, B.docx", l)).toBe(true); expect(onlyFiles("Please sign", l)).toBe(false); expect(onlyFiles("📎", [])).toBe(false); });
  it("only opens files from the same chat", () => { const p = plan("t1", f("A.pdf")); expect(p.path.startsWith("t1/")).toBe(true); expect(filesOf({ thread_id: "t1", files: [p, { ...p, path: "t2/x.pdf" }, null, 4] })).toEqual([p]); expect(filesOf({ thread_id: "t1" })).toEqual([]); });
  it("stops at the limit and says why", () => { const r = checkFiles([f("1.pdf"), f("2.pdf"), f("3.pdf")], 8, 10); expect(r.ok).toHaveLength(2); expect(r.problem).toMatch(/10/); });
});
describe("reading a sheet", () => {
  const book = (rows: unknown[][], more?: (ws: ReturnType<typeof utils.aoa_to_sheet>) => void) => { const b = utils.book_new(), ws = utils.aoa_to_sheet(rows); more?.(ws); utils.book_append_sheet(b, ws, "Budget"); utils.book_append_sheet(b, utils.aoa_to_sheet([["hid"]]), "Secret"); b.Workbook = { Sheets: [{ Hidden: 0 }, { Hidden: 1 }] } as never; return write(b, { type: "array", bookType: "xlsx" }) as ArrayBuffer; };
  it("shows numbers the way Excel does, joins cells and leaves hidden sheets out", () => {
    const p = readSheets(book([["Budget", null], ["Rent", 1250000]], (ws) => { ws["!merges"] = [utils.decode_range("A1:B1")]; ws.B2.z = "#,##0"; }));
    expect(p.map((x) => x.name)).toEqual(["Budget"]); expect(p[0].rows[0][0]).toMatchObject({ text: "Budget", across: 2, down: 1 }); expect(p[0].rows[0][1]).toBeNull(); expect(p[0].rows[1][1]).toMatchObject({ text: "1,250,000", num: true });
  });
  it("shows the first thousand rows and says how many are left", () => { const p = readSheets(book(Array.from({ length: 1200 }, (_, i) => [i])))[0]; expect(p.rows).toHaveLength(MAX_ROWS); expect(p.moreRows).toBe(200); });
  it("reads CSV with accents and keeps a leading zero", () => { const p = readSheets(new TextEncoder().encode("Name,Phone\nJoëlle,0700").buffer as ArrayBuffer, "a.csv")[0]; expect(p.rows[1].map((c) => c?.text)).toEqual(["Joëlle", "0700"]); expect(colName(27)).toBe("AB"); });
});
