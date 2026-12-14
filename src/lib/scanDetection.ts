import {
  SCAN_IMAGE_MIN_COVERAGE,
  SCAN_MAX_TEXT_CHARS,
  SCANNED_PAGE_MIN_CHARS,
} from "./shared/limits";

// Rozpoznawanie stron-skanów. Czysta logika bez pdf.js, żeby dało się ją przetestować.

/** Lista operacji rysowania strony w formacie pdf.js (page.getOperatorList()). */
export interface OperatorList {
  fnArray: readonly number[];
  argsArray: readonly unknown[];
}

/** Kody operacji pdf.js (OPS), których potrzebujemy – przekazywane z zewnątrz. */
export interface DrawingOps {
  save: number;
  restore: number;
  transform: number;
  formBegin: number;
  formEnd: number;
  annotationBegin: number;
  annotationEnd: number;
  images: ReadonlySet<number>;
}

/** Wyznacznik macierzy [a, b, c, d, e, f] = współczynnik zmiany pola powierzchni. */
function areaScale(matrix: unknown): number | null {
  if (!Array.isArray(matrix) && !ArrayBuffer.isView(matrix)) return null;
  const [a, b, c, d] = Array.from(matrix as ArrayLike<unknown>);
  if (typeof a !== "number" || typeof b !== "number") return null;
  if (typeof c !== "number" || typeof d !== "number") return null;
  return Math.abs(a * d - b * c);
}

/**
 * Jaką część strony (0–1) zajmują obrazy. Obraz w PDF to kwadrat 1×1 przekształcony
 * bieżącą macierzą (CTM), więc jego pole to iloczyn wyznaczników wszystkich przekształceń.
 * Adnotacje (np. pieczątki dodane w przeglądarce PDF) pomijamy – to nie jest treść strony.
 */
export function imageCoverage(list: OperatorList, ops: DrawingOps, pageArea: number): number {
  if (pageArea <= 0) return 0;
  const stack: number[] = [];
  let scale = 1;
  let covered = 0;
  let annotationDepth = 0;

  list.fnArray.forEach((fn, index) => {
    const args = list.argsArray[index];
    if (fn === ops.annotationBegin) annotationDepth++;
    else if (fn === ops.annotationEnd) annotationDepth = Math.max(0, annotationDepth - 1);
    if (annotationDepth > 0) return;

    if (fn === ops.save) {
      stack.push(scale);
    } else if (fn === ops.restore || fn === ops.formEnd) {
      scale = stack.pop() ?? 1;
    } else if (fn === ops.transform) {
      scale *= areaScale(args) ?? 1;
    } else if (fn === ops.formBegin) {
      stack.push(scale);
      scale *= (Array.isArray(args) ? areaScale(args[0]) : null) ?? 1;
    } else if (ops.images.has(fn)) {
      covered += scale;
    }
  });

  return Math.min(1, covered / pageArea);
}

/**
 * Czy stronę trzeba odczytać z obrazu?
 * - prawie brak tekstu i jakikolwiek obraz – klasyczny skan,
 * - obraz zajmuje większość strony, a tekstu jest mało – skan z dopisaną stopką,
 *   numerem strony albo pieczątką (sama stopka nie może „ukryć” treści skanu).
 */
export function looksLikeScan(textLength: number, coverage: number): boolean {
  if (coverage <= 0) return false;
  if (textLength < SCANNED_PAGE_MIN_CHARS) return true;
  return coverage >= SCAN_IMAGE_MIN_COVERAGE && textLength < SCAN_MAX_TEXT_CHARS;
}
