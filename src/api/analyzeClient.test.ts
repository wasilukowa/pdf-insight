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

const ndjsonResponse = (...events: unknown[]) =>
  new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(""), {
    status: 200,
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8" },
  });

const validResult = {
  document: {
    fileName: "umowa.pdf",
    pages: 1,
    language: "pl",
    type: "umowa",
    title: null,
    date: null,
  },
  summary: "Pierwsze zdanie. Drugie zdanie. Trzecie zdanie.",
  keyPoints: ["a", "b", "c"],
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
  warnings: [],
};

describe("requestAnalysis – progress stream", () => {
  beforeEach(() => vi.stubEnv("VITE_API_URL", "https://api.example.test"));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("asks for the stream and reports progress before returning the result", async () => {
    const fetchMock = vi.fn(async () =>
      ndjsonResponse(
        { type: "progress", partsDone: 0, parts: 2 },
        { type: "progress", partsDone: 1, parts: 2 },
        { type: "progress", partsDone: 2, parts: 2 },
        { type: "result", result: validResult },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const progress: unknown[] = [];

    const result = await requestAnalysis(payload, (update) => progress.push(update));

    expect(result.summary).toBe(validResult.summary);
    expect(progress).toEqual([
      { partsDone: 0, parts: 2 },
      { partsDone: 1, parts: 2 },
      { partsDone: 2, parts: 2 },
    ]);
    const init = fetchMock.mock.calls[0]?.at(1) as RequestInit | undefined;
    expect(new Headers(init?.headers).get("accept")).toContain("application/x-ndjson");
  });

  it("turns an error event into a message without retry for the budget limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        ndjsonResponse(
          { type: "progress", partsDone: 0, parts: 1 },
          { type: "error", status: 503, error: "Limit wyczerpany.", code: "budget_exceeded" },
        ),
      ),
    );
    const error = await captureError();
    expect(error.message).toBe("Limit wyczerpany.");
    expect(error.retryable).toBe(false);
  });

  it("reports a broken connection when the stream ends without a result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ndjsonResponse({ type: "progress", partsDone: 1, parts: 3 })),
    );
    const error = await captureError();
    expect(error.message).toContain("przerwane");
    expect(error.retryable).toBe(true);
  });

  it("still validates a streamed result against the schema", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ndjsonResponse({ type: "result", result: { summary: "niepełny" } })),
    );
    const error = await captureError();
    expect(error.message).toContain("niepoprawnym formacie");
  });
});
