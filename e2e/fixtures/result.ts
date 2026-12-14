import type { AnalysisResult } from "../../src/lib/shared/schema";

/** Odpowiedź „backendu” w testach E2E – zgodna ze schematem z briefu (sekcja 04). */
export const RESULT: AnalysisResult = {
  document: {
    fileName: "umowa-testowa.pdf",
    pages: 1,
    language: "pl",
    type: "umowa",
    title: "Umowa testowa nr 1/2026",
    date: "2026-02-02",
  },
  summary:
    "Umowa dotyczy przygotowania strony internetowej. Wynagrodzenie wynosi 12 500,00 zł netto. Prace trzeba zakończyć do 31 marca 2026 r.",
  keyPoints: [
    "Przedmiot: strona internetowa",
    "Wynagrodzenie 12 500 zł netto",
    "Okres 12 miesięcy",
  ],
  entities: { organizations: ["Przykład Sp. z o.o.", "Wzór S.A."], people: [] },
  amounts: [{ value: 12500, currency: "PLN", context: "wynagrodzenie netto" }],
  dates: [
    { date: "2026-02-02", context: "zawarcie umowy" },
    { date: "2026-03-31", context: "termin wykonania" },
  ],
  keywords: ["strona internetowa", "umowa"],
  warnings: [],
};
