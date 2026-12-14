import { describe, expect, it } from "vitest";
import { groupPages, splitIntoChunks } from "./chunking.js";

const page = (n: number, chars: number) => ({ page: n, text: "x".repeat(chars) });
const image = (n: number) => ({ page: n, mediaType: "image/jpeg" as const, base64: "QUJD" });

describe("groupPages", () => {
  it("keeps a short document in one group", () => {
    expect(groupPages([page(1, 100), page(2, 100)], 1000)).toHaveLength(1);
  });

  it("never splits a page and starts a new group when the limit would be exceeded", () => {
    const groups = groupPages([page(1, 600), page(2, 600), page(3, 300)], 1000);
    expect(groups.map((g) => g.map((p) => p.page))).toEqual([[1], [2, 3]]);
  });

  it("puts an oversized page in its own group", () => {
    expect(groupPages([page(1, 5000)], 1000)).toHaveLength(1);
  });

  it("returns one empty group for a document without pages", () => {
    expect(groupPages([], 1000)).toEqual([[]]);
  });
});

describe("splitIntoChunks", () => {
  it("records page ranges in document order", () => {
    const chunks = splitIntoChunks([page(2, 600), page(1, 600)], [], 1000);
    expect(chunks.map((c) => [c.firstPage, c.lastPage])).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it("attaches scanned page images to the chunk that contains the page", () => {
    const chunks = splitIntoChunks([page(1, 600), page(2, 0), page(3, 600)], [image(2)], 1000);
    expect(chunks[0]?.images.map((i) => i.page)).toEqual([2]);
    expect(chunks[1]?.images).toEqual([]);
  });

  it("grows the chunk size so the number of AI calls stays limited", () => {
    const pages = Array.from({ length: 40 }, (_, i) => page(i + 1, 900));
    const chunks = splitIntoChunks(pages, [], 1000, 10);
    expect(chunks.length).toBeLessThanOrEqual(10);
    expect(chunks.flatMap((c) => c.pages)).toHaveLength(40);
  });
});
