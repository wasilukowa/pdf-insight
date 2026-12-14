import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserFacingError } from "../lib/errors";
import type { AnalyzeRequest } from "../lib/shared/schema";
import { requestAnalysis } from "./analyzeClient";

const payload: AnalyzeRequest = {
  fileName: "umowa.pdf",
  pageCount: 1,
  pages: [{ page: 1, text: "Treść umowy" }],
  images: [],
  skippedScannedPages: [],
};

const respondWith = (status: number, body: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );

const captureError = async (): Promise<UserFacingError> => {
  const error: unknown = await requestAnalysis(payload).catch((caught: unknown) => caught);
  if (!(error instanceof UserFacingError)) throw new Error("expected UserFacingError");
  return error;
};

describe("requestAnalysis – errors", () => {
  beforeEach(() => vi.stubEnv("VITE_API_URL", "https://api.example.test"));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("shows the budget message and does not offer a retry", async () => {
    respondWith(503, { error: "Wyczerpał się limit.", code: "budget_exceeded" });
    const error = await captureError();
    expect(error.message).toBe("Wyczerpał się limit.");
    expect(error.retryable).toBe(false);
  });

  it("keeps retry available for temporary problems", async () => {
    respondWith(502, { error: "Usługa AI jest chwilowo niedostępna." });
    const error = await captureError();
    expect(error.message).toBe("Usługa AI jest chwilowo niedostępna.");
    expect(error.retryable).toBe(true);
  });

  it("rejects a successful response that does not match the schema", async () => {
    respondWith(200, { result: { summary: "brak reszty pól" } });
    const error = await captureError();
    expect(error.message).toContain("niepoprawnym formacie");
  });
});
