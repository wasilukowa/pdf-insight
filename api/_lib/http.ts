import type { AnalyzeResponse } from "../../src/lib/shared/schema.js";

// ---------------------------------------------------------------------------
// CORS – przeglądarka może wołać API tylko z domeny demo (i localhost w dev).
// ---------------------------------------------------------------------------

const DEFAULT_ALLOWED_ORIGINS = ["https://wasilukowa.github.io"];

export function getAllowedOrigins(): string[] {
  const fromEnv = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin !== "");
  return fromEnv.length > 0 ? fromEnv : DEFAULT_ALLOWED_ORIGINS;
}

export const isAllowedOrigin = (origin: string | null): origin is string =>
  origin !== null && getAllowedOrigins().includes(origin);

export function corsHeaders(origin: string | null): Record<string, string> {
  if (!isAllowedOrigin(origin)) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function jsonResponse(
  body: AnalyzeResponse,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(origin),
    },
  });
}

// ---------------------------------------------------------------------------
// Limit żądań na IP (okno przesuwne). Działa w pamięci instancji funkcji –
// to druga linia obrony; pierwszą jest reguła rate limit w Vercel Firewall.
// ---------------------------------------------------------------------------

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 8;
const MAX_TRACKED_CLIENTS = 10_000;

const requestLog = new Map<string, number[]>();

export function isRateLimited(clientKey: string, now: number = Date.now()): boolean {
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (requestLog.get(clientKey) ?? []).filter((time) => time > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestLog.set(clientKey, recent);
    return true;
  }

  recent.push(now);
  requestLog.set(clientKey, recent);

  // Ochrona pamięci: przy bardzo wielu klientach zapominamy najstarszych.
  if (requestLog.size > MAX_TRACKED_CLIENTS) {
    const oldestKey = requestLog.keys().next().value;
    if (oldestKey !== undefined) requestLog.delete(oldestKey);
  }
  return false;
}

export const resetRateLimit = (): void => requestLog.clear();

/** Adres klienta ustawiany przez platformę Vercel. */
export function getClientKey(request: Request): string {
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}
