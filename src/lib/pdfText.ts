/** Minimalny kształt elementu tekstu z pdf.js (TextItem) potrzebny do sklejania. */
export interface PositionedText {
  str: string;
  /** Macierz [a, b, c, d, x, y] – pozycja i wielkość tekstu na stronie. */
  transform: number[];
  width: number;
  height: number;
  hasEOL: boolean;
}

/** Odstęp większy niż ten ułamek wielkości czcionki traktujemy jako spację między wyrazami. */
const WORD_GAP_RATIO = 0.2;

/**
 * Skleja fragmenty tekstu z pdf.js w zwykły tekst.
 * pdf.js potrafi zwrócić „ł” czy „ś” jako osobny fragment – dlatego spację wstawiamy
 * tylko wtedy, gdy na stronie jest faktyczna przerwa, a nie między każdym fragmentem.
 */
export function joinTextItems(items: PositionedText[]): string {
  let text = "";
  let previous: { endX: number; y: number; size: number } | null = null;

  for (const item of items) {
    const x = item.transform[4] ?? 0;
    const y = item.transform[5] ?? 0;
    const size = Math.abs(item.transform[3] ?? 0) || item.height || 10;

    if (previous && item.str !== "") {
      const sameLine = Math.abs(y - previous.y) < previous.size * 0.5;
      if (!sameLine) {
        if (!text.endsWith("\n")) text += "\n";
      } else {
        const gap = x - previous.endX;
        const hasSpace = /\s$/.test(text) || /^\s/.test(item.str);
        if (gap > previous.size * WORD_GAP_RATIO && !hasSpace) text += " ";
      }
    }

    text += item.str;
    if (item.hasEOL && !text.endsWith("\n")) text += "\n";
    if (item.str !== "") previous = { endX: x + item.width, y, size };
  }

  return text
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
