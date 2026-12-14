import type { DocumentType } from "./shared/schema";

const UI_LOCALE = "pl-PL";

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  faktura: "Faktura",
  umowa: "Umowa",
  oferta: "Oferta",
  raport: "Raport",
  inne: "Inny dokument",
};

const languageNames = new Intl.DisplayNames([UI_LOCALE], { type: "language" });

export const formatLanguage = (code: string): string => languageNames.of(code) ?? code;

export function formatAmount(value: number, currency: string): string {
  try {
    // useGrouping "always": po polsku 4-cyfrowe kwoty domyślnie nie mają spacji („8600,00 €”),
    // co obok „12 300,00 zł” wygląda niekonsekwentnie.
    return new Intl.NumberFormat(UI_LOCALE, {
      style: "currency",
      currency,
      useGrouping: "always",
    }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

export const formatDate = (isoDate: string): string =>
  new Intl.DateTimeFormat(UI_LOCALE, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));

export const formatDateTime = (isoDateTime: string): string =>
  new Intl.DateTimeFormat(UI_LOCALE, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(isoDateTime),
  );

export const formatPages = (count: number): string => {
  if (count === 1) return "1 strona";
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  const few = lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} ${few ? "strony" : "stron"}`;
};
