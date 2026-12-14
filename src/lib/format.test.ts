import { describe, expect, it } from "vitest";
import { formatAmount, formatDate } from "./format";

// Intl wstawia twardą spację (U+00A0 / U+202F) – na potrzeby testu zamieniamy ją na zwykłą.
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

describe("formatAmount", () => {
  it("groups thousands also for 4-digit amounts", () => {
    expect(plain(formatAmount(8600, "EUR"))).toBe("8 600,00 €");
    expect(plain(formatAmount(184500, "PLN"))).toBe("184 500,00 zł");
  });

  it("falls back to plain text for an unknown currency", () => {
    expect(formatAmount(5, "XYZ1")).toBe("5 XYZ1");
  });
});

describe("formatDate", () => {
  it("formats ISO dates in Polish", () => {
    expect(formatDate("2026-03-12")).toBe("12 marca 2026");
  });
});
