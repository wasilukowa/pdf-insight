import { describe, expect, it } from "vitest";
import { isIsoCurrency, isIsoDate, isIsoLanguage, isRecord } from "./index.js";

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

describe("isRecord", () => {
  it("accepts objects and rejects primitives and null", () => {
    expect(isRecord({ error: "x" })).toBe(true);
    expect(isRecord(new Error("x"))).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord("tekst")).toBe(false);
  });
});
