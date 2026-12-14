import { z } from "zod";
import {
  MAX_IMAGE_BASE64_CHARS,
  MAX_PAGES,
  MAX_SCANNED_PAGE_IMAGES,
  MAX_TOTAL_TEXT_CHARS,
} from "./limits.js";
import { isIsoCurrency, isIsoDate, isIsoLanguage } from "../../utility/index.js";

// ---------------------------------------------------------------------------
// Wynik analizy – format z briefu (sekcja 04). Pola można dodawać, nie usuwać.
// ---------------------------------------------------------------------------

export const DOCUMENT_TYPES = ["faktura", "umowa", "oferta", "raport", "inne"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

const text = z.string().trim().min(1);
const isoDate = z.string().refine(isIsoDate, "Data musi mieć format ISO 8601 (RRRR-MM-DD)");

export const analysisResultSchema = z.object({
  document: z.object({
    fileName: text,
    pages: z.number().int().positive(),
    language: z.string().refine(isIsoLanguage, "Język musi być kodem ISO 639-1"),
    type: z.enum(DOCUMENT_TYPES),
    title: text.nullable(),
    date: isoDate.nullable(),
  }),
  summary: text,
  keyPoints: z.array(text).min(3).max(7),
  entities: z.object({
    organizations: z.array(text),
    people: z.array(text),
  }),
  amounts: z.array(
    z.object({
      value: z.number(),
      currency: z.string().refine(isIsoCurrency, "Waluta musi być kodem ISO 4217"),
      context: text,
    }),
  ),
  dates: z.array(z.object({ date: isoDate, context: text })),
  keywords: z.array(text),
  // Pole dodatkowe: ostrzeżenia dla użytkownika (np. pominięte strony, zignorowane polecenia).
  warnings: z.array(text),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;

// ---------------------------------------------------------------------------
// Żądanie wysyłane z przeglądarki do backendu
// ---------------------------------------------------------------------------

export const pageTextSchema = z.object({
  page: z.number().int().positive(),
  text: z.string().max(MAX_TOTAL_TEXT_CHARS),
});

export const pageImageSchema = z.object({
  page: z.number().int().positive(),
  mediaType: z.literal("image/jpeg"),
  base64: z
    .string()
    .min(1)
    .max(MAX_IMAGE_BASE64_CHARS)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "Obraz musi być zakodowany w base64"),
});

export const analyzeRequestSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    pageCount: z.number().int().positive().max(MAX_PAGES),
    pages: z.array(pageTextSchema).max(MAX_PAGES),
    images: z.array(pageImageSchema).max(MAX_SCANNED_PAGE_IMAGES),
    /** Strony bez tekstu, których nie wysłano jako obraz (limit) – do ostrzeżenia. */
    skippedScannedPages: z.array(z.number().int().positive()).max(MAX_PAGES),
  })
  .refine(
    (request) =>
      request.pages.reduce((sum, page) => sum + page.text.length, 0) <= MAX_TOTAL_TEXT_CHARS,
    { message: "Dokument jest zbyt długi do analizy" },
  )
  .refine(
    (request) => request.images.length > 0 || request.pages.some((page) => page.text.trim() !== ""),
    { message: "Dokument nie zawiera tekstu ani stron do odczytania" },
  );

export type PageText = z.infer<typeof pageTextSchema>;
export type PageImage = z.infer<typeof pageImageSchema>;
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

/** Błędy, na które przeglądarka reaguje inaczej niż zwykłym „spróbuj ponownie”. */
export type ApiErrorCode = "budget_exceeded";

/** Komunikat błędu po polsku (+ kod, jeśli przeglądarka ma zareagować inaczej). */
export interface ApiError {
  error: string;
  code?: ApiErrorCode;
}

/** Odpowiedź backendu: wynik albo błąd. */
export type AnalyzeResponse = { result: AnalysisResult } | ApiError;

// ---------------------------------------------------------------------------
// Postęp analizy na żywo. Gdy przeglądarka wyśle Accept: application/x-ndjson,
// backend odpowiada strumieniem: jedna linia JSON = jedno zdarzenie.
// Starsza wersja aplikacji (bez tego nagłówka) dostaje zwykły JSON jak wcześniej.
// ---------------------------------------------------------------------------

export const STREAM_CONTENT_TYPE = "application/x-ndjson";

/** Ile części dokumentu jest już przeanalizowanych (długie dokumenty dzielimy – F-08). */
export interface PartsProgress {
  partsDone: number;
  parts: number;
}

export type StreamEvent =
  | ({ type: "progress" } & PartsProgress)
  | { type: "result"; result: AnalysisResult }
  | ({ type: "error"; status: number } & ApiError);

/** Walidacja zdarzeń w przeglądarce. Sam wynik sprawdza osobno analysisResultSchema. */
export const streamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("progress"),
    partsDone: z.number().int().nonnegative(),
    parts: z.number().int().positive(),
  }),
  z.object({ type: z.literal("result"), result: z.unknown() }),
  z.object({
    type: z.literal("error"),
    status: z.number().int(),
    error: z.string(),
    code: z.literal("budget_exceeded").optional(),
  }),
]);
