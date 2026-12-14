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
  SCAN_MAX_TEXT_CHARS,
} from "./shared/limits";
import type { PageImage, PageText } from "./shared/schema";
import { UserFacingError } from "./errors";
import { formFieldsText } from "./formFields";
import { joinTextItems } from "./pdfText";
import { imageCoverage, looksLikeScan, type DrawingOps } from "./scanDetection";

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

const DRAWING_OPS: DrawingOps = {
  save: OPS.save,
  restore: OPS.restore,
  transform: OPS.transform,
  formBegin: OPS.paintFormXObjectBegin,
  formEnd: OPS.paintFormXObjectEnd,
  annotationBegin: OPS.beginAnnotation,
  annotationEnd: OPS.endAnnotation,
  images: new Set<number>([
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintImageMaskXObject,
    OPS.paintImageXObjectRepeat,
  ]),
};

/** Tekst strony + wartości wpisane w pola formularza (te pdf.js zwraca osobno). */
async function readPageText(page: PDFPageProxy): Promise<string> {
  const [content, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()]);
  const pageText = joinTextItems(content.items.filter((item) => "str" in item));
  const formText = formFieldsText(annotations);
  return formText === "" ? pageText : `${pageText}\n\n${formText}`.trim();
}

/** Jaką część strony zajmują obrazy (0–1). Strony bez obrazu nie ma sensu wysyłać do OCR. */
async function pageImageCoverage(page: PDFPageProxy): Promise<number> {
  const operators = await page.getOperatorList();
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = page.view;
  return imageCoverage(operators, DRAWING_OPS, Math.abs((x2 - x1) * (y2 - y1)));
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
 * Strony-skany (obraz zamiast tekstu, także z dopisaną stopką) renderujemy do JPEG –
 * model je odczyta (F-10).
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

      // Listę operacji rysowania sprawdzamy tylko przy małej ilości tekstu – to kosztuje czas.
      const looksScanned =
        text.length < SCAN_MAX_TEXT_CHARS &&
        looksLikeScan(text.length, await pageImageCoverage(page));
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
