import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalysisResult } from "../../src/lib/shared/schema.js";

// Analizę podmieniamy – test sprawdza tylko odpowiedź HTTP (JSON albo strumień postępu).
const analyzeDocument = vi.hoisted(() => vi.fn());
vi.mock("./analyzeDocument.js", () => ({ analyzeDocument }));

const { default: handler } = await import("../analyze.js");
const { resetRateLimit } = await import("./http.js");

const ORIGIN = "https://wasilukowa.github.io";

const result: AnalysisResult = {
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

function post(accept?: string): Request {
  return new Request("https://api.example.test/api/analyze", {
    method: "POST",
    headers: {
      Origin: ORIGIN,
      "Content-Type": "application/json",
      ...(accept ? { Accept: accept } : {}),
    },
    body: JSON.stringify({
      fileName: "umowa.pdf",
      pageCount: 1,
      pages: [{ page: 1, text: "Treść umowy" }],
      images: [],
      skippedScannedPages: [],
    }),
  });
}

const readLines = async (response: Response): Promise<unknown[]> =>
  (await response.text())
    .split("\n")
    .filter((line) => line !== "")
    .map((line): unknown => JSON.parse(line));

describe("POST /api/analyze", () => {
  beforeEach(() => {
    resetRateLimit();
    analyzeDocument.mockReset();
  });

  it("streams progress and the result when the app asks for NDJSON", async () => {
    analyzeDocument.mockImplementation(
      async (_request: unknown, _options: unknown, onProgress: (p: object) => void) => {
        onProgress({ partsDone: 0, parts: 2 });
        onProgress({ partsDone: 1, parts: 2 });
        onProgress({ partsDone: 2, parts: 2 });
        return result;
      },
    );

    const response = await handler.fetch(post("application/x-ndjson, application/json"));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    expect(response.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(await readLines(response)).toEqual([
      { type: "progress", partsDone: 0, parts: 2 },
      { type: "progress", partsDone: 1, parts: 2 },
      { type: "progress", partsDone: 2, parts: 2 },
      { type: "result", result },
    ]);
  });

  it("sends errors inside the stream with the HTTP status they would have had", async () => {
    analyzeDocument.mockRejectedValue(Object.assign(new Error("budget"), { statusCode: 402 }));

    const response = await handler.fetch(post("application/x-ndjson"));
    const [event] = await readLines(response);

    expect(event).toMatchObject({ type: "error", status: 503, code: "budget_exceeded" });
  });

  it("keeps the plain JSON response for older versions of the app", async () => {
    analyzeDocument.mockResolvedValue(result);

    const response = await handler.fetch(post());

    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ result });
  });
});
