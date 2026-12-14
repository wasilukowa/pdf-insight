// Wszystkie sprawdzenia typów i formatów w czasie działania – w jednym miejscu.
// Plik nie ma zależności, więc korzystają z niego i przeglądarka, i backend (api/).

/** Zwykły obiekt (np. odpowiedź JSON albo błąd), którego pola można bezpiecznie odczytać. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** RRRR-MM-DD i prawdziwa data kalendarzowa (odrzuca np. 2026-02-30). */
export const isIsoDate = (value: string): boolean => {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const KNOWN_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

/** Trzyliterowy kod waluty ISO 4217 znany przeglądarce/Node (PLN, EUR, USD…). */
export const isIsoCurrency = (value: string): boolean =>
  /^[A-Z]{3}$/.test(value) && KNOWN_CURRENCIES.has(value);

const languageNames = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });

/** Dwuliterowy kod języka ISO 639-1 (pl, en, de…). */
export const isIsoLanguage = (value: string): boolean =>
  /^[a-z]{2}$/.test(value) && languageNames.of(value) !== undefined;
