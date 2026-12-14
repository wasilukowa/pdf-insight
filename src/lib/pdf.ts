import {
  getDocument,
  GlobalWorkerOptions,
  InvalidPDFException,
  OPS,
  PasswordException,
  type PDFPageProxy,
} from "pdfjs-dist";
// Pułapka GitHub Pages: worker musi mieć adres z prefiksem /<repo>/.
// Import "?url" sprawia, że Vite skopiuje plik do builda i poda poprawną ścieżkę.
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  MAX_IMAGE_BASE64_CHARS,
  MAX_PAGES,
  MAX_SCANNED_PAGE_IMAGES,
  MAX_TOTAL_TEXT_CHARS,
  SCANNED_PAGE_MIN_CHARS,
} from "./shared/limits";
import type { PageImage, PageText } from "./shared/schema";
import { UserFacingError } from "./errors";
import { joinTextItems } from "./pdfText";

GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Zasoby, które pdf.js doczytuje tylko w razie potrzeby: dekodery skanów JPEG2000 i JBIG2/CCITT,
 * mapy znaków dla pism azjatyckich, czcionki standardowe i profil CMYK.
 * Plugin w vite.config.ts kopiuje je do builda pod <base>/pdfjs/. Bez nich skan JPEG2000
 * renderuje się jako biała kartka, a model AI dostaje pusty obraz.
 * Adresy muszą być bezwzględne, bo czyta je worker pdf.js, który ma inny adres bazowy.
 */
function resourceOptions() {
  const root = new URL(`${import.meta.env.BASE_URL}pdfjs/`, document.baseURI).href;
  return {
    wasmUrl: `${root}wasm/`,
    cMapUrl: `${root}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${root}standard_fonts/`,
    iccUrl: `${root}iccs/`,
  };
}

export interface ExtractedPdf {
  pageCount: number;
  pages: PageText[];
  images: PageImage[];
  skippedScannedPages: number[];
}

/** Szerokość obrazu strony wysyłanego do modelu – czytelna, a nie za ciężka. */
const SCAN_TARGET_WIDTH = 1400;
const JPEG_QUALITIES = [0.8, 0.6, 0.45];

const IMAGE_OPS = new Set<number>([
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintImageMaskXObject,
]);

async function readPageText(page: PDFPageProxy): Promise<string> {
  const content = await page.getTextContent();
  return joinTextItems(content.items.filter((item) => "str" in item));
}

/** Czy na stronie jest obraz (skan)? Pustych stron nie ma sensu wysyłać do OCR. */
async function pageHasImage(page: PDFPageProxy): Promise<boolean> {
  const operators = await page.getOperatorList();
  return operators.fnArray.some((fn) => IMAGE_OPS.has(fn));
}

async function renderPageToJpeg(page: PDFPageProxy): Promise<string | null> {
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(2, SCAN_TARGET_WIDTH / baseViewport.width);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;

  for (const quality of JPEG_QUALITIES) {
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    if (base64.length <= MAX_IMAGE_BASE64_CHARS) return base64;
  }
  return null;
}

function toUserError(error: unknown): UserFacingError {
  if (error instanceof PasswordException) {
    return new UserFacingError("Plik jest zabezpieczony hasłem. Usuń hasło i spróbuj ponownie.");
  }
  if (error instanceof InvalidPDFException) {
    return new UserFacingError("Nie udało się odczytać pliku – wygląda na uszkodzony.");
  }
  return new UserFacingError("Nie udało się odczytać treści PDF. Spróbuj z innym plikiem.");
}

/**
 * Krok 2 przepływu: odczyt tekstu w przeglądarce (pdf.js).
 * Strony bez warstwy tekstowej, ale z obrazem, renderujemy do JPEG – model je odczyta (F-10).
 */
export async function extractPdf(file: File): Promise<ExtractedPdf> {
  const loadingTask = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    ...resourceOptions(),
  });
  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (error) {
    void loadingTask.destroy();
    throw toUserError(error);
  }

  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new UserFacingError(`Dokument ma ${pdf.numPages} stron – maksimum to ${MAX_PAGES}.`);
    }

    const pages: PageText[] = [];
    const images: PageImage[] = [];
    const skippedScannedPages: number[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const text = await readPageText(page);
      pages.push({ page: pageNumber, text });

      const looksScanned = text.length < SCANNED_PAGE_MIN_CHARS && (await pageHasImage(page));
      if (looksScanned) {
        const base64 =
          images.length < MAX_SCANNED_PAGE_IMAGES ? await renderPageToJpeg(page) : null;
        if (base64 === null) skippedScannedPages.push(pageNumber);
        else images.push({ page: pageNumber, mediaType: "image/jpeg", base64 });
      }
      page.cleanup();
    }

    const totalChars = pages.reduce((sum, page) => sum + page.text.length, 0);
    if (totalChars > MAX_TOTAL_TEXT_CHARS) {
      throw new UserFacingError(
        "Dokument jest zbyt długi do analizy (ponad 400 000 znaków). Podziel go na mniejsze części.",
      );
    }
    if (totalChars === 0 && images.length === 0) {
      throw new UserFacingError(
        "Ten PDF nie zawiera tekstu ani stron do odczytania (może jest pusty albo to sam obraz bez treści).",
      );
    }

    return { pageCount: pdf.numPages, pages, images, skippedScannedPages };
  } catch (error) {
    throw error instanceof UserFacingError ? error : toUserError(error);
  } finally {
    void loadingTask.destroy(); // zwalnia pamięć i workera pdf.js
  }
}
