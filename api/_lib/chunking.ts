import { CHUNK_TARGET_CHARS, MAX_CHUNKS } from "../../src/lib/shared/limits.js";
import type { PageImage, PageText } from "../../src/lib/shared/schema.js";

// F-08: długie dokumenty dzielimy na fragmenty po CAŁYCH stronach (nie tniemy strony
// w połowie zdania). Każdy fragment analizujemy osobno, a wyniki łączy merge.ts.

export interface Chunk {
  index: number;
  firstPage: number;
  lastPage: number;
  pages: PageText[];
  /** Obrazy zeskanowanych stron należących do tego fragmentu. */
  images: PageImage[];
}

/** Grupuje kolejne strony tak, by fragment nie przekraczał targetChars (chyba że jedna strona jest większa). */
export function groupPages(pages: PageText[], targetChars: number): PageText[][] {
  const groups: PageText[][] = [];
  let current: PageText[] = [];
  let currentChars = 0;

  for (const page of pages) {
    const wouldOverflow = currentChars + page.text.length > targetChars;
    if (wouldOverflow && current.length > 0) {
      groups.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(page);
    currentChars += page.text.length;
  }
  // Zawsze co najmniej jeden fragment – nawet dokument złożony z samych skanów trzeba gdzieś przypiąć.
  if (current.length > 0 || groups.length === 0) groups.push(current);
  return groups;
}

export function splitIntoChunks(
  pages: PageText[],
  images: PageImage[],
  targetChars: number = CHUNK_TARGET_CHARS,
  maxChunks: number = MAX_CHUNKS,
): Chunk[] {
  const sortedPages = [...pages].sort((a, b) => a.page - b.page);

  // Jeśli wyszłoby za dużo fragmentów, powiększamy fragment – liczba zapytań do AI jest ograniczona.
  let size = targetChars;
  let groups = groupPages(sortedPages, size);
  while (groups.length > maxChunks) {
    size = Math.ceil(size * 1.5);
    groups = groupPages(sortedPages, size);
  }

  const chunks: Chunk[] = groups.map((group, index) => ({
    index,
    firstPage: group[0]?.page ?? 1,
    lastPage: group[group.length - 1]?.page ?? 1,
    pages: group,
    images: [],
  }));

  for (const image of images) {
    const owner =
      chunks.find((chunk) => image.page >= chunk.firstPage && image.page <= chunk.lastPage) ??
      chunks[chunks.length - 1];
    owner?.images.push(image);
  }

  return chunks;
}
