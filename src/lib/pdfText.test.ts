import { describe, expect, it } from "vitest";
import { joinTextItems, type PositionedText } from "./pdfText";

const item = (str: string, x: number, y = 700, width = str.length * 5): PositionedText => ({
  str,
  transform: [10, 0, 0, 10, x, y],
  width,
  height: 10,
  hasEOL: false,
});

describe("joinTextItems", () => {
  it("does not insert spaces inside words split into fragments (Polish letters)", () => {
    // „płatności” zwrócone przez pdf.js jako „p” + „ł” + „atno” + „ś” + „ci”, bez przerw
    const items = [item("p", 0), item("ł", 5), item("atno", 10), item("ś", 30), item("ci", 35)];
    expect(joinTextItems(items)).toBe("płatności");
  });

  it("inserts a space where there is a visible gap between words", () => {
    expect(joinTextItems([item("Umowa", 0), item("ramowa", 33)])).toBe("Umowa ramowa");
  });

  it("does not double existing spaces", () => {
    expect(joinTextItems([item("Umowa ", 0), item("ramowa", 40)])).toBe("Umowa ramowa");
  });

  it("starts a new line when the text moves to another line", () => {
    expect(joinTextItems([item("§ 1.", 0, 700), item("Definicje", 0, 680)])).toBe(
      "§ 1.\nDefinicje",
    );
  });

  it("respects explicit end-of-line markers", () => {
    const first = { ...item("Linia 1", 0), hasEOL: true };
    expect(joinTextItems([first, item("Linia 2", 0, 688)])).toBe("Linia 1\nLinia 2");
  });
});
