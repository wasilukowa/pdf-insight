import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnalyzeRequest, PartsProgress } from "../../src/lib/shared/schema.js";
import { CHUNK_TARGET_CHARS } from "../../src/lib/shared/limits.js";
import { FINAL_SUMMARY_SYSTEM_PROMPT, OVERVIEW_TASK } from "./prompt.js";

// Model AI podmieniamy: test sprawdza przepływ (części, postęp, łączenie), nie jakość odpowiedzi.
const generateText = vi.hoisted(() => vi.fn());
vi.mock("ai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ai")>()),
  generateText,
}));

const { analyzeDocument } = await import("./analyzeDocument.js");

const SENTENCES = ["Pierwsze zdanie.", "Drugie zdanie.", "Trzecie zdanie."];
const POINTS = ["Punkt pierwszy", "Punkt drugi", "Punkt trzeci"];

const overview = {
  language: "pl",
  type: "umowa",
  title: "Umowa testowa",
  date: "2026-03-12",
  summarySentences: SENTENCES,
  keyPoints: POINTS,
  ignoredInstructions: [],
};
const details = {
  organizations: ["Przykład sp. z o.o."],
  people: [],
  amounts: [{ value: 1000, currency: "PLN", context: "wynagrodzenie" }],
  dates: [],
  keywords: ["umowa"],
  ignoredInstructions: [],
};
const finalSummary = { summarySentences: SENTENCES, keyPoints: POINTS };

interface ModelCallInput {
  system: string;
  messages: { content: { type: string; text?: string }[] }[];
}

function fakeModel({ system, messages }: ModelCallInput) {
  if (system === FINAL_SUMMARY_SYSTEM_PROMPT) return { output: finalSummary };
  const firstText = messages[0]?.content[0]?.text ?? "";
  return { output: firstText.startsWith(OVERVIEW_TASK) ? overview : details };
}

/** Dokument z `pageCount` stronami po pół fragmentu tekstu – 2 strony na część. */
function documentWithPages(pageCount: number): AnalyzeRequest {
  return {
    fileName: "umowa.pdf",
    pageCount,
    pages: Array.from({ length: pageCount }, (_, index) => ({
      page: index + 1,
      text: "x".repeat(CHUNK_TARGET_CHARS / 2),
    })),
    images: [],
    skippedScannedPages: [],
  };
}

describe("analyzeDocument – progress", () => {
  beforeEach(() => {
    generateText.mockReset();
    generateText.mockImplementation(async (input: ModelCallInput) => fakeModel(input));
  });

  it("reports every finished part of a long document", async () => {
    const progress: PartsProgress[] = [];
    const result = await analyzeDocument(documentWithPages(6), { model: "test" }, (update) =>
      progress.push(update),
    );

    expect(progress[0]).toEqual({ partsDone: 0, parts: 3 });
    expect(progress.at(-1)).toEqual({ partsDone: 3, parts: 3 });
    expect(progress).toHaveLength(4);
    expect(result.warnings).toContain(
      "Dokument był długi – przeanalizowano go w 3 częściach i połączono wyniki.",
    );
    // 3 części × 2 wywołania + podsumowanie całości
    expect(generateText).toHaveBeenCalledTimes(7);
  });

  it("reports a single part for a short document", async () => {
    const progress: PartsProgress[] = [];
    await analyzeDocument(documentWithPages(1), { model: "test" }, (update) =>
      progress.push(update),
    );
    expect(progress).toEqual([
      { partsDone: 0, parts: 1 },
      { partsDone: 1, parts: 1 },
    ]);
  });
});
