import { UserFacingError } from "../lib/errors";
import { readNdjson } from "../lib/ndjson";
import { isRecord } from "../utility";
import {
  analysisResultSchema,
  STREAM_CONTENT_TYPE,
  streamEventSchema,
  type AnalysisResult,
  type AnalyzeRequest,
  type PartsProgress,
} from "../lib/shared/schema";

// Klient backendu. Przeglądarka zna tylko adres API (VITE_API_URL) – nigdy klucza do AI.

/** Backend może pracować do 300 s (vercel.json) – czekamy chwilę dłużej. */
const REQUEST_TIMEOUT_MS = 310_000;

const STATUS_MESSAGES: Record<number, string> = {
  413: "Plik jest zbyt duży do analizy.",
  429: "Za dużo analiz w krótkim czasie. Odczekaj minutę i spróbuj ponownie.",
  504: "Analiza trwała zbyt długo. Spróbuj ponownie.",
};

const BUDGET_EXCEEDED_FALLBACK =
  "Wyczerpał się limit kosztów AI dla tego demo – nowe analizy są chwilowo wstrzymane.";
const TIMEOUT_MESSAGE = "Analiza trwała zbyt długo. Spróbuj ponownie.";
const INVALID_FORMAT_MESSAGE = "Serwer zwrócił dane w niepoprawnym formacie. Spróbuj ponownie.";
const CONNECTION_LOST_MESSAGE =
  "Połączenie z serwerem analizy zostało przerwane. Sprawdź internet i spróbuj ponownie.";

function getApiUrl(): string {
  const url = import.meta.env.VITE_API_URL;
  if (!url) throw new UserFacingError("Aplikacja nie ma skonfigurowanego adresu API.");
  return url.replace(/\/+$/, "");
}

const isTimeout = (error: unknown) =>
  error instanceof DOMException && error.name === "TimeoutError";

/** Błąd z backendu (JSON albo zdarzenie w strumieniu) → komunikat dla użytkownika. */
function toApiError(status: number, body: unknown): UserFacingError {
  const serverMessage = isRecord(body) && typeof body.error === "string" ? body.error : null;
  // Wyczerpany limit kosztów AI: ponawianie nic nie da, więc nie pokazujemy „Spróbuj ponownie”.
  const budgetExceeded = isRecord(body) && body.code === "budget_exceeded";
  return new UserFacingError(
    serverMessage ??
      (budgetExceeded ? BUDGET_EXCEEDED_FALLBACK : null) ??
      STATUS_MESSAGES[status] ??
      "Analiza się nie powiodła. Spróbuj ponownie.",
    { retryable: !budgetExceeded },
  );
}

/** F-04: wynik walidujemy także w przeglądarce, zanim cokolwiek wyświetlimy. */
function parseResult(value: unknown): AnalysisResult {
  const parsed = analysisResultSchema.safeParse(value);
  if (!parsed.success) throw new UserFacingError(INVALID_FORMAT_MESSAGE);
  return parsed.data;
}

/** Strumień postępu: zdarzenia „progress”, a na końcu „result” albo „error”. */
async function readStreamedResult(
  body: ReadableStream<Uint8Array>,
  onProgress: (progress: PartsProgress) => void,
): Promise<AnalysisResult> {
  try {
    for await (const line of readNdjson(body)) {
      const event = streamEventSchema.safeParse(line);
      if (!event.success) throw new UserFacingError(INVALID_FORMAT_MESSAGE);
      const data = event.data;
      if (data.type === "error") throw toApiError(data.status, data);
      if (data.type === "result") return parseResult(data.result);
      onProgress({ partsDone: data.partsDone, parts: data.parts });
    }
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    if (isTimeout(error)) throw new UserFacingError(TIMEOUT_MESSAGE);
    if (error instanceof SyntaxError) throw new UserFacingError(INVALID_FORMAT_MESSAGE);
    throw new UserFacingError(CONNECTION_LOST_MESSAGE);
  }
  // Strumień skończył się bez wyniku – np. funkcja na serwerze została przerwana.
  throw new UserFacingError(CONNECTION_LOST_MESSAGE);
}

export async function requestAnalysis(
  payload: AnalyzeRequest,
  onProgress: (progress: PartsProgress) => void = () => undefined,
): Promise<AnalysisResult> {
  let response: Response;
  try {
    response = await fetch(`${getApiUrl()}/api/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Prosimy o postęp na żywo; starszy backend i tak odpowie zwykłym JSON-em.
        Accept: `${STREAM_CONTENT_TYPE}, application/json`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (isTimeout(error)) throw new UserFacingError(TIMEOUT_MESSAGE);
    throw new UserFacingError(
      "Brak połączenia z serwerem analizy. Sprawdź internet i spróbuj ponownie.",
    );
  }

  const isStream = (response.headers.get("content-type") ?? "").includes(STREAM_CONTENT_TYPE);
  if (response.ok && isStream && response.body) {
    return readStreamedResult(response.body, onProgress);
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response.status, body);
  return parseResult(isRecord(body) ? body.result : undefined);
}
