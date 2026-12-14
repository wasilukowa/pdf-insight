import type { AnalyzeResponse } from "../../src/lib/shared/schema.js";

// Zamiana błędów z analizy na odpowiedź HTTP z komunikatem po polsku.
// Szczegóły techniczne trafiają tylko do logów, nigdy do użytkownika.

/** Model zwrócił niepoprawne dane także przy ponownej próbie. */
export class InvalidAiOutputError extends Error {}

/** AI Gateway odpowiada 402, gdy wyczerpie się budżet (projektu lub zespołu) albo saldo kredytów. */
const PAYMENT_REQUIRED = 402;
const MAX_ERROR_DEPTH = 5;

export const BUDGET_EXCEEDED_MESSAGE =
  "Wyczerpał się miesięczny limit kosztów AI ustawiony dla tego demo, więc nowe analizy są chwilowo wstrzymane. Limit odnawia się co miesiąc. Wcześniejsze wyniki znajdziesz na stronie głównej w sekcji „Ostatnie analizy”.";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/**
 * AI SDK potrafi opakować błąd bramki (np. RetryError → lastError, albo cause),
 * dlatego kod 402 szukamy w całym łańcuchu, a nie tylko w samym błędzie.
 */
export function isBudgetExceeded(error: unknown, depth = 0): boolean {
  if (!isRecord(error) || depth > MAX_ERROR_DEPTH) return false;
  if (error.statusCode === PAYMENT_REQUIRED) return true;
  const nested = [
    error.cause,
    error.lastError,
    ...(Array.isArray(error.errors) ? error.errors : []),
  ];
  return nested.some((inner) => isBudgetExceeded(inner, depth + 1));
}

export function describeAnalysisError(error: unknown): { status: number; body: AnalyzeResponse } {
  if (error instanceof InvalidAiOutputError) {
    return {
      status: 502,
      body: {
        error:
          "Model AI zwrócił niepoprawne dane, także przy ponownej próbie. Spróbuj jeszcze raz.",
      },
    };
  }
  if (isBudgetExceeded(error)) {
    return { status: 503, body: { error: BUDGET_EXCEEDED_MESSAGE, code: "budget_exceeded" } };
  }
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return { status: 504, body: { error: "Analiza trwała zbyt długo. Spróbuj ponownie." } };
  }
  return {
    status: 502,
    body: { error: "Usługa AI jest chwilowo niedostępna. Spróbuj ponownie za chwilę." },
  };
}
