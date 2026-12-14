import { describe, expect, it } from "vitest";
import { hasPdfSignature, validatePdfFile } from "./fileValidation";

describe("validatePdfFile", () => {
  it("accepts a PDF up to 10 MB", () => {
    expect(validatePdfFile({ name: "a.pdf", size: 1000, type: "application/pdf" })).toBeNull();
    expect(validatePdfFile({ name: "A.PDF", size: 10 * 1024 * 1024, type: "" })).toBeNull();
  });

  it("rejects other file types, empty and too large files", () => {
    expect(validatePdfFile({ name: "a.docx", size: 1000, type: "application/msword" })).toMatch(
      /nie jest plik PDF/,
    );
    expect(validatePdfFile({ name: "a.pdf", size: 0, type: "application/pdf" })).toMatch(/pusty/);
    expect(
      validatePdfFile({ name: "a.pdf", size: 10 * 1024 * 1024 + 1, type: "application/pdf" }),
    ).toMatch(/10 MB/);
  });
});

describe("hasPdfSignature", () => {
  it("checks the file content, not only the extension", async () => {
    expect(await hasPdfSignature(new Blob(["%PDF-1.7\n..."]))).toBe(true);
    expect(await hasPdfSignature(new Blob(["<html>to nie PDF</html>"]))).toBe(false);
  });
});
