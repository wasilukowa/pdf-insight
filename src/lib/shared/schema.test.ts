import { describe, expect, it } from "vitest";
import {
  analysisResultSchema,
  analyzeRequestSchema,
  isIsoCurrency,
  isIsoDate,
  isIsoLanguage,
  type AnalysisResult,
} from "./schema.js";

const validResult: AnalysisResult = {
  document: {
    fileName: "umowa.pdf",
    pages: 4,
    language: "pl",
    type: "umowa",
    title: "Umowa serwisowa",
    date: "2026-09-01",
  },
  summary: "Umowa określa zasady serwisu. Obowiązuje 12 miesięcy. Wynagrodzenie jest miesięczne.",
  keyPoints: ["Okres umowy 12 mies.", "Wynagrodzenie 12 500 PLN", "SLA 99,5%"],
  entities: { organizations: ["Przykład sp. z o.o."], people: [] },
  amounts: [{ value: 12500, currency: "PLN", context: "wynagrodzenie" }],
  dates: [{ date: "2026-10-01", context: "termin płatności" }],
  keywords: ["serwis", "SLA"],
  warnings: [],
};

const withChanges = (changes: (result: AnalysisResult) => void): unknown => {
  const copy = structuredClone(validResult);
  changes(copy);
  return copy;
};

describe("validators", () => {
  it("accepts real ISO 8601 dates only", () => {
    expect(isIsoDate("2026-03-12")).toBe(true);
    expect(isIsoDate("2024-02-29")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("12.03.2026")).toBe(false);
    expect(isIsoDate("2026-3-12")).toBe(false);
  });

  it("accepts ISO 4217 currency codes only", () => {
    expect(isIsoCurrency("PLN")).toBe(true);
    expect(isIsoCurrency("EUR")).toBe(true);
    expect(isIsoCurrency("pln")).toBe(false);
    expect(isIsoCurrency("zł")).toBe(false);
    expect(isIsoCurrency("ABC")).toBe(false);
  });

  it("accepts ISO 639-1 language codes only", () => {
    expect(isIsoLanguage("pl")).toBe(true);
    expect(isIsoLanguage("en")).toBe(true);
    expect(isIsoLanguage("pol")).toBe(false);
    expect(isIsoLanguage("PL")).toBe(false);
    expect(isIsoLanguage("xx")).toBe(false);
  });
});

describe("analysisResultSchema", () => {
  it("accepts the example result from the brief", () => {
    expect(analysisResultSchema.safeParse(validResult).success).toBe(true);
  });

  it("accepts null and empty lists when information is missing", () => {
    const result = withChanges((r) => {
      r.document.title = null;
      r.document.date = null;
      r.entities = { organizations: [], people: [] };
      r.amounts = [];
      r.dates = [];
      r.keywords = [];
    });
    expect(analysisResultSchema.safeParse(result).success).toBe(true);
  });

  it("allows extra fields (the brief allows adding fields)", () => {
    const result = { ...validResult, extra: { model: "test" } };
    expect(analysisResultSchema.safeParse(result).success).toBe(true);
  });

  it.each([
    ["unknown document type", (r: AnalysisResult) => Object.assign(r.document, { type: "list" })],
    ["non-ISO document date", (r: AnalysisResult) => (r.document.date = "01.09.2026")],
    ["3-letter language code", (r: AnalysisResult) => (r.document.language = "pol")],
    ["zero pages", (r: AnalysisResult) => (r.document.pages = 0)],
    ["empty summary", (r: AnalysisResult) => (r.summary = "   ")],
    ["fewer than 3 key points", (r: AnalysisResult) => (r.keyPoints = ["a", "b"])],
    ["more than 7 key points", (r: AnalysisResult) => (r.keyPoints = Array(8).fill("x"))],
    [
      "currency symbol instead of code",
      (r: AnalysisResult) => (r.amounts = [{ value: 1, currency: "zł", context: "opłata" }]),
    ],
    [
      "amount as text",
      (r: AnalysisResult) =>
        Object.assign(r, { amounts: [{ value: "12 500,00", currency: "PLN", context: "x" }] }),
    ],
    [
      "date in wrong format",
      (r: AnalysisResult) => (r.dates = [{ date: "2026/10/01", context: "termin" }]),
    ],
    ["missing required field", (r: AnalysisResult) => Reflect.deleteProperty(r, "keywords")],
  ])("rejects %s", (_name, change) => {
    expect(analysisResultSchema.safeParse(withChanges(change)).success).toBe(false);
  });
});

describe("analyzeRequestSchema", () => {
  const request = {
    fileName: "a.pdf",
    pageCount: 1,
    pages: [{ page: 1, text: "Treść" }],
    images: [],
    skippedScannedPages: [],
  };

  it("accepts a text document", () => {
    expect(analyzeRequestSchema.safeParse(request).success).toBe(true);
  });

  it("rejects a document without text or images", () => {
    const empty = { ...request, pages: [{ page: 1, text: "  " }] };
    expect(analyzeRequestSchema.safeParse(empty).success).toBe(false);
  });

  it("rejects too many scanned page images", () => {
    const image = { page: 1, mediaType: "image/jpeg", base64: "QUJD" };
    const tooMany = { ...request, images: Array(5).fill(image) };
    expect(analyzeRequestSchema.safeParse(tooMany).success).toBe(false);
  });

  it("rejects images that are not base64", () => {
    const bad = { ...request, images: [{ page: 1, mediaType: "image/jpeg", base64: "<svg/>" }] };
    expect(analyzeRequestSchema.safeParse(bad).success).toBe(false);
  });
});
