import { describe, expect, it } from "vitest";
import { imageCoverage, looksLikeScan, type DrawingOps, type OperatorList } from "./scanDetection";

// Kody operacji jak w pdf.js (OPS) – w testach wystarczą dowolne, byle różne liczby.
const OPS: DrawingOps = {
  save: 10,
  restore: 11,
  transform: 12,
  formBegin: 74,
  formEnd: 75,
  annotationBegin: 80,
  annotationEnd: 81,
  images: new Set([85, 86]),
};
const IMAGE = 85;
const A4_AREA = 595 * 842;

function list(...steps: [number, unknown][]): OperatorList {
  return { fnArray: steps.map(([fn]) => fn), argsArray: steps.map(([, args]) => args) };
}

describe("imageCoverage", () => {
  it("full-page scan covers the whole page", () => {
    const ops = list(
      [OPS.save, null],
      [OPS.transform, [595, 0, 0, 842, 0, 0]],
      [IMAGE, ["img", 827, 1170]],
      [OPS.restore, null],
    );
    expect(imageCoverage(ops, OPS, A4_AREA)).toBeCloseTo(1);
  });

  it("small logo covers only a small part", () => {
    const ops = list([OPS.transform, [100, 0, 0, 50, 40, 760]], [IMAGE, null]);
    expect(imageCoverage(ops, OPS, A4_AREA)).toBeLessThan(0.02);
  });

  it("combines nested transforms and ignores ones undone by restore", () => {
    const ops = list(
      [OPS.transform, [0.24, 0, 0, -0.24, 0, 842]], // skala strony (jak w PDF z Worda)
      [OPS.save, null],
      [OPS.transform, [3.125, 0, 0, 3.125, 0, 0]],
      [OPS.restore, null],
      [OPS.save, null],
      [OPS.transform, [2479.2, 0, 0, -3508.3, 0, 3508.3]],
      [IMAGE, null],
      [OPS.restore, null],
    );
    expect(imageCoverage(ops, OPS, A4_AREA)).toBeCloseTo(1, 1);
  });

  it("applies the matrix of a form XObject until its end", () => {
    const ops = list(
      [OPS.formBegin, [[0.5, 0, 0, 0.5, 0, 0], null]],
      [OPS.transform, [595, 0, 0, 842, 0, 0]],
      [IMAGE, null],
      [OPS.formEnd, null],
      [OPS.transform, [10, 0, 0, 10, 0, 0]],
      [IMAGE, null],
    );
    expect(imageCoverage(ops, OPS, A4_AREA)).toBeCloseTo(0.25, 2);
  });

  it("skips images inside annotations", () => {
    const ops = list(
      [OPS.annotationBegin, null],
      [OPS.transform, [595, 0, 0, 842, 0, 0]],
      [IMAGE, null],
      [OPS.annotationEnd, null],
    );
    expect(imageCoverage(ops, OPS, A4_AREA)).toBe(0);
  });

  it("never reports more than the whole page", () => {
    const fullPage: [number, unknown] = [OPS.transform, [595, 0, 0, 842, 0, 0]];
    const ops = list([OPS.save, null], fullPage, [IMAGE, null], [OPS.restore, null], fullPage, [
      IMAGE,
      null,
    ]);
    expect(imageCoverage(ops, OPS, A4_AREA)).toBe(1);
  });
});

describe("looksLikeScan", () => {
  it("treats a page without text but with an image as a scan", () => {
    expect(looksLikeScan(0, 0.01)).toBe(true);
  });

  it("treats a full-page image with a short footer as a scan", () => {
    expect(looksLikeScan(95, 1)).toBe(true);
  });

  it("keeps a normal text page with a logo as text", () => {
    expect(looksLikeScan(2400, 0.02)).toBe(false);
  });

  it("keeps a page with a large picture and a lot of text as text", () => {
    expect(looksLikeScan(1500, 0.6)).toBe(false);
  });

  it("ignores pages without images", () => {
    expect(looksLikeScan(0, 0)).toBe(false);
  });
});
