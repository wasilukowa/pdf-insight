import { describe, expect, it } from "vitest";
import { CHUNK_TARGET_CHARS, MAX_CHUNKS } from "./shared/limits";
import { estimateParts } from "./parts";

const pagesWith = (...lengths: number[]) =>
  lengths.map((length, index) => ({ page: index + 1, text: "x".repeat(length) }));

describe("estimateParts", () => {
  it("treats a short document as one part", () => {
    expect(estimateParts(pagesWith(2000, 2500))).toBe(1);
  });

  it("treats a document of scans only as one part", () => {
    expect(estimateParts(pagesWith(0, 0))).toBe(1);
  });

  it("splits a long document by the target part size", () => {
    expect(estimateParts(pagesWith(CHUNK_TARGET_CHARS, CHUNK_TARGET_CHARS, 10))).toBe(3);
  });

  it("never estimates more parts than the backend analyses", () => {
    expect(estimateParts(pagesWith(CHUNK_TARGET_CHARS * (MAX_CHUNKS + 5)))).toBe(MAX_CHUNKS);
  });
});
