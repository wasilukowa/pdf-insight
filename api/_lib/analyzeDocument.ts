import {
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  type ModelMessage,
} from "ai";
import type { AnalysisResult, AnalyzeRequest } from "../../src/lib/shared/schema.js";
import { MAX_SCANNED_PAGE_IMAGES } from "../../src/lib/shared/limits.js";
import {
  chunkAnalysisSchema,
  finalSummarySchema,
  type ChunkAnalysis,
  type FinalSummary,
} from "./aiSchema.js";
import { splitIntoChunks, type Chunk } from "./chunking.js";
import {
  findChunkProblem,
  findFinalSummaryProblem,
  mergeChunks,
  normalizeChunk,
  normalizeFinalSummary,
} from "./merge.js";
import {
  buildChunkPrompt,
  buildFinalSummaryPrompt,
  buildRetryNote,
  FINAL_SUMMARY_SYSTEM_PROMPT,
  SYSTEM_PROMPT,
} from "./prompt.js";

/** Model zwrócił niepoprawne dane także przy ponownej próbie. */
export class InvalidAiOutputError extends Error {}

const CALL_TIMEOUT_MS = 45_000;

interface AnalyzeOptions {
  /** Model w formacie Vercel AI Gateway, np. "anthropic/claude-haiku-5.5". */
  model: string;
}

/**
 * Wywołuje model maksymalnie 2 razy: jeśli odpowiedź nie przejdzie walidacji,
 * ponawia raz z informacją, co było źle (zasada z briefu: 1 ponowna próba, potem błąd).
 */
async function generateValid<T>(
  generate: (retryNote: string) => Promise<T>,
  findProblem: (value: T) => string | null,
): Promise<T> {
  let retryNote = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const value = await generate(retryNote);
      const problem = findProblem(value);
      if (problem === null) return value;
      retryNote = buildRetryNote(problem);
    } catch (error) {
      const isInvalidOutput =
        NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error);
      if (!isInvalidOutput) throw error; // np. brak połączenia – nie udajemy, że to zła odpowiedź
      retryNote = buildRetryNote("the answer was not valid JSON matching the schema");
    }
    console.warn(`AI output rejected (attempt ${attempt})`);
  }
  throw new InvalidAiOutputError("Model AI dwukrotnie zwrócił niepoprawne dane");
}

function chunkMessages(chunk: Chunk, chunkCount: number, fileName: string, retryNote: string) {
  const content: Exclude<ModelMessage["content"], string> = [
    { type: "text", text: buildChunkPrompt(chunk, chunkCount, fileName) + retryNote },
  ];
  for (const image of chunk.images) {
    content.push({ type: "text", text: `Image of scanned page ${image.page}:` });
    content.push({ type: "file", mediaType: image.mediaType, data: image.base64 });
  }
  return [{ role: "user", content }] as ModelMessage[];
}

async function analyzeChunk(
  chunk: Chunk,
  chunkCount: number,
  fileName: string,
  options: AnalyzeOptions,
): Promise<ChunkAnalysis> {
  const minItems = chunkCount === 1 ? 3 : 1;
  return generateValid(
    async (retryNote) => {
      const { output } = await generateText({
        model: options.model,
        system: SYSTEM_PROMPT,
        messages: chunkMessages(chunk, chunkCount, fileName, retryNote),
        output: Output.object({ schema: chunkAnalysisSchema }),
        temperature: 0,
        maxOutputTokens: 4_000,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
      return normalizeChunk(output);
    },
    (result) => findChunkProblem(result, minItems),
  );
}

async function summarizeChunks(
  parts: ChunkAnalysis[],
  chunks: Chunk[],
  options: AnalyzeOptions,
): Promise<FinalSummary> {
  return generateValid(async (retryNote) => {
    const { output } = await generateText({
      model: options.model,
      system: FINAL_SUMMARY_SYSTEM_PROMPT,
      prompt: buildFinalSummaryPrompt(parts, chunks) + retryNote,
      output: Output.object({ schema: finalSummarySchema }),
      temperature: 0,
      maxOutputTokens: 1_500,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    return normalizeFinalSummary(output);
  }, findFinalSummaryProblem);
}

function buildSystemWarnings(request: AnalyzeRequest, chunkCount: number): string[] {
  const warnings: string[] = [];
  if (request.images.length > 0) {
    const pages = request.images.map((image) => image.page).join(", ");
    warnings.push(
      `Strony bez warstwy tekstowej (${pages}) odczytano z obrazu przez model AI – sprawdź ważne liczby w oryginale.`,
    );
  }
  if (request.skippedScannedPages.length > 0) {
    warnings.push(
      `Pominięto strony bez warstwy tekstowej: ${request.skippedScannedPages.join(", ")} (limit ${MAX_SCANNED_PAGE_IMAGES} skanów na dokument).`,
    );
  }
  if (chunkCount > 1) {
    warnings.push(
      `Dokument był długi – przeanalizowano go w ${chunkCount} częściach i połączono wyniki.`,
    );
  }
  return warnings;
}

export async function analyzeDocument(
  request: AnalyzeRequest,
  options: AnalyzeOptions,
): Promise<AnalysisResult> {
  const chunks = splitIntoChunks(request.pages, request.images);

  // Fragmenty są niezależne, więc analizujemy je równolegle.
  const parts = await Promise.all(
    chunks.map((chunk) => analyzeChunk(chunk, chunks.length, request.fileName, options)),
  );
  const finalSummary = chunks.length > 1 ? await summarizeChunks(parts, chunks, options) : null;

  return mergeChunks({
    fileName: request.fileName,
    pageCount: request.pageCount,
    chunks: parts,
    finalSummary,
    systemWarnings: buildSystemWarnings(request, chunks.length),
  });
}
