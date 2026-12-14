import { UserFacingError } from "../lib/errors";
import {
  analysisResultSchema,
  type AnalysisResult,
  type AnalyzeRequest,
} from "../lib/shared/schema";

// Klient backendu. Przeglądarka zna tylko adres API (VITE_API_URL) – nigdy klucza do AI.

const REQUEST_TIMEOUT_MS = 60_000;

const STATUS_MESSAGES: Record<number, string> = {
  413: "Plik jest zbyt duży do analizy.",
  429: "Za dużo analiz w krótkim czasie. Odczekaj minutę i spróbuj ponownie.",
  504: "Analiza trwała zbyt długo. Spróbuj ponownie.",
};

const BUDGET_EXCEEDED_FALLBACK =
  "Wyczerpał się limit kosztów AI dla tego demo – nowe analizy są chwilowo wstrzymane.";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function getApiUrl(): string {
  const url = import.meta.env.VITE_API_URL;
  if (!url) throw new UserFacingError("Aplikacja nie ma skonfigurowanego adresu API.");
  return url.replace(/\/+$/, "");
}

export async function requestAnalysis(payload: AnalyzeRequest): Promise<AnalysisResult> {
  let response: Response;
  try {
    response = await fetch(`${getApiUrl()}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new UserFacingError("Analiza trwała zbyt długo. Spróbuj ponownie.");
    }
    throw new UserFacingError(
      "Brak połączenia z serwerem analizy. Sprawdź internet i spróbuj ponownie.",
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const serverMessage = isRecord(body) && typeof body.error === "string" ? body.error : null;
    // Wyczerpany limit kosztów AI: ponawianie nic nie da, więc nie pokazujemy „Spróbuj ponownie”.
    const budgetExceeded = isRecord(body) && body.code === "budget_exceeded";
    throw new UserFacingError(
      serverMessage ??
        (budgetExceeded ? BUDGET_EXCEEDED_FALLBACK : null) ??
        STATUS_MESSAGES[response.status] ??
        "Analiza się nie powiodła. Spróbuj ponownie.",
      { retryable: !budgetExceeded },
    );
  }

  // F-04: wynik walidujemy także w przeglądarce, zanim cokolwiek wyświetlimy.
  const parsed = analysisResultSchema.safeParse(isRecord(body) ? body.result : undefined);
  if (!parsed.success) {
    throw new UserFacingError("Serwer zwrócił dane w niepoprawnym formacie. Spróbuj ponownie.");
  }
  return parsed.data;
}
