import { MAX_REQUEST_BYTES } from "../src/lib/shared/limits.js";
import {
  analyzeRequestSchema,
  type AnalyzeRequest,
  type PartsProgress,
} from "../src/lib/shared/schema.js";
import { describeAnalysisError, isBudgetExceeded } from "./_lib/aiErrors.js";
import { analyzeDocument } from "./_lib/analyzeDocument.js";
import {
  corsHeaders,
  getClientKey,
  isAllowedOrigin,
  isRateLimited,
  jsonResponse,
  streamResponse,
  wantsStream,
} from "./_lib/http.js";

// POST /api/analyze – jedyny endpoint backendu (Vercel Function).
// Klucz do AI nigdy nie trafia do przeglądarki: na Vercelu AI Gateway
// uwierzytelnia funkcję przez OIDC, lokalnie przez AI_GATEWAY_API_KEY z .env.

const DEFAULT_MODEL = "anthropic/claude-haiku-5.5";

const runAnalysis = (request: AnalyzeRequest, onProgress?: (progress: PartsProgress) => void) =>
  analyzeDocument(request, { model: process.env.AI_MODEL ?? DEFAULT_MODEL }, onProgress);

/** Błąd analizy: do logów Vercela pełna informacja, do przeglądarki tylko komunikat po polsku. */
function reportAnalysisError(error: unknown) {
  if (isBudgetExceeded(error)) {
    console.warn("AI Gateway budget exceeded – analysis refused");
  } else {
    console.error("Analysis failed:", error);
  }
  return describeAnalysisError(error);
}

function handleOptions(request: Request): Response {
  const origin = request.headers.get("origin");
  return new Response(null, {
    status: isAllowedOrigin(origin) ? 204 : 403,
    headers: corsHeaders(origin),
  });
}

async function handlePost(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");

  if (!isAllowedOrigin(origin)) {
    return jsonResponse({ error: "Brak dostępu z tej domeny." }, 403, origin);
  }

  if (isRateLimited(getClientKey(request))) {
    return jsonResponse(
      { error: "Za dużo analiz w krótkim czasie. Odczekaj minutę i spróbuj ponownie." },
      429,
      origin,
    );
  }

  // Limit rozmiaru: najpierw nagłówek (tanie odrzucenie), potem faktyczna treść.
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_REQUEST_BYTES) {
    return jsonResponse({ error: "Plik jest zbyt duży do analizy." }, 413, origin);
  }
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_REQUEST_BYTES) {
    return jsonResponse({ error: "Plik jest zbyt duży do analizy." }, 413, origin);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Niepoprawne dane żądania." }, 400, origin);
  }

  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Niepoprawne dane żądania.";
    return jsonResponse({ error: message }, 400, origin);
  }

  // Nowa wersja aplikacji: postęp na żywo (ważne przy długich dokumentach – F-08).
  if (wantsStream(request)) {
    return streamResponse(origin, async (send) => {
      try {
        const result = await runAnalysis(parsed.data, (progress) =>
          send({ type: "progress", ...progress }),
        );
        send({ type: "result", result });
      } catch (error) {
        const { status, body } = reportAnalysisError(error);
        send({ type: "error", status, ...body });
      }
    });
  }

  try {
    const result = await runAnalysis(parsed.data);
    return jsonResponse({ result }, 200, origin);
  } catch (error) {
    const { status, body } = reportAnalysisError(error);
    return jsonResponse(body, status, origin);
  }
}

// Sygnatura Web API dla Vercel Functions (bez frameworka): jeden handler, routing po metodzie.
export default {
  fetch(request: Request): Response | Promise<Response> {
    if (request.method === "POST") return handlePost(request);
    if (request.method === "OPTIONS") return handleOptions(request);
    // Np. ktoś otworzył adres API w przeglądarce – zamiast pustej strony krótka informacja.
    const response = jsonResponse(
      { error: "To jest API aplikacji PDF Insight – przyjmuje tylko żądania POST z aplikacji." },
      405,
      request.headers.get("origin"),
    );
    response.headers.set("Allow", "POST, OPTIONS");
    return response;
  },
};
