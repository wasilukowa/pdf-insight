import {
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  type ModelMessage,
  type UserModelMessage,
} from "ai";
import type { z } from "zod";
import type { AnalysisResult, AnalyzeRequest, PartsProgress } from "../../src/lib/shared/schema.js";
import { MAX_SCANNED_PAGE_IMAGES } from "../../src/lib/shared/limits.js";
import {
  detailsSchema,
  finalSummarySchema,
  overviewSchema,
  type ChunkAnalysis,
  type FinalSummary,
} from "./aiSchema.js";
import { InvalidAiOutputError } from "./aiErrors.js";
import { splitIntoChunks, type Chunk } from "./chunking.js";
import {
  findDetailsProblem,
  findFinalSummaryProblem,
  findOverviewProblem,
  mergeChunks,
  normalizeDetails,
  normalizeFinalSummary,
  normalizeOverview,
} from "./merge.js";
import {
  buildChunkPrompt,
  buildFinalSummaryPrompt,
  buildRetryNote,
  DETAILS_TASK,
  FINAL_SUMMARY_SYSTEM_PROMPT,
  OVERVIEW_TASK,
  SYSTEM_PROMPT,
} from "./prompt.js";

const CALL_TIMEOUT_MS = 45_000;

interface AnalyzeOptions {
  /** Model w formacie Vercel AI Gateway, np. "anthropic/claude-haiku-5.5". */
  model: string;
}

interface ModelCall<T> {
  /** Nazwa do logów, np. "overview #1". */
  label: string;
  system: string;
  /** Treść wiadomości; retryNote jest pusty przy pierwszej próbie. */
  messages: (retryNote: string) => ModelMessage[];
  schema: z.ZodType<T>;
  normalize: (value: T) => T;
  findProblem: (value: T) => string | null;
  maxOutputTokens: number;
}

/**
 * Wywołuje model maksymalnie 2 razy: jeśli odpowiedź nie przejdzie walidacji,
 * ponawia raz z informacją, co było źle (zasada z briefu: 1 ponowna próba, potem błąd).
 */
async function callModel<T>(call: ModelCall<T>, options: AnalyzeOptions): Promise<T> {
  let retryNote = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const startedAt = Date.now();
    let problem: string;
    try {
      const { output } = await generateText({
        model: options.model,
        system: call.system,
        messages: call.messages(retryNote),
        output: Output.object({ schema: call.schema }),
        maxOutputTokens: call.maxOutputTokens,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
      const value = call.normalize(output);
      const found = call.findProblem(value);
      console.info(`${call.label}: attempt ${attempt} in ${Date.now() - startedAt} ms`);
      if (found === null) return value;
      problem = found;
    } catch (error) {
      const isInvalidOutput =
        NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error);
      if (!isInvalidOutput) throw error; // np. brak połączenia – nie udajemy, że to zła odpowiedź
      problem = "the answer was not valid JSON matching the schema";
    }
    console.warn(`${call.label}: output rejected (attempt ${attempt}): ${problem}`);
    retryNote = buildRetryNote(problem);
  }
  throw new InvalidAiOutputError("Model AI dwukrotnie zwrócił niepoprawne dane");
}

function chunkMessages(chunk: Chunk, chunkCount: number, fileName: string, task: string) {
  return (retryNote: string): ModelMessage[] => {
    const content: Exclude<UserModelMessage["content"], string> = [
      {
        type: "text",
        text: `${task}\n\n${buildChunkPrompt(chunk, chunkCount, fileName)}${retryNote}`,
      },
    ];
    for (const image of chunk.images) {
      content.push({ type: "text", text: `Image of scanned page ${image.page}:` });
      content.push({ type: "file", mediaType: image.mediaType, data: image.base64 });
    }
    return [{ role: "user", content }];
  };
}

/** Jeden fragment = dwa równoległe wywołania: przegląd (podsumowanie) i szczegóły (dane). */
async function analyzeChunk(
  chunk: Chunk,
  chunkCount: number,
  fileName: string,
  options: AnalyzeOptions,
): Promise<ChunkAnalysis> {
  const minItems = chunkCount === 1 ? 3 : 1;
  const label = `part ${chunk.index + 1}/${chunkCount}`;

  const [overview, details] = await Promise.all([
    callModel(
      {
        label: `${label} overview`,
        system: SYSTEM_PROMPT,
        messages: chunkMessages(chunk, chunkCount, fileName, OVERVIEW_TASK),
        schema: overviewSchema,
        normalize: normalizeOverview,
        findProblem: (value) => findOverviewProblem(value, minItems),
        maxOutputTokens: 3_000,
      },
      options,
    ),
    callModel(
      {
        label: `${label} details`,
        system: SYSTEM_PROMPT,
        messages: chunkMessages(chunk, chunkCount, fileName, DETAILS_TASK),
        schema: detailsSchema,
        normalize: normalizeDetails,
        findProblem: findDetailsProblem,
        maxOutputTokens: 4_000,
      },
      options,
    ),
  ]);

  return {
    ...overview,
    ...details,
    ignoredInstructions: [...overview.ignoredInstructions, ...details.ignoredInstructions],
  };
}

async function summarizeChunks(
  parts: ChunkAnalysis[],
  chunks: Chunk[],
  options: AnalyzeOptions,
): Promise<FinalSummary> {
  return callModel(
    {
      label: "final summary",
      system: FINAL_SUMMARY_SYSTEM_PROMPT,
      messages: (retryNote) => [
        { role: "user", content: buildFinalSummaryPrompt(parts, chunks) + retryNote },
      ],
      schema: finalSummarySchema,
      normalize: normalizeFinalSummary,
      findProblem: findFinalSummaryProblem,
      maxOutputTokens: 1_500,
    },
    options,
  );
}

function buildSystemWarnings(request: AnalyzeRequest, chunkCount: number): string[] {
  const warnings: string[] = [];
  if (request.images.length > 0) {
    const pages = request.images.map((image) => image.page).join(", ");
    warnings.push(
      `Strony będące skanami (${pages}) odczytano z obrazu przez model AI – sprawdź ważne liczby w oryginale.`,
    );
  }
  if (request.skippedScannedPages.length > 0) {
    warnings.push(
      `Pominięto strony będące skanami: ${request.skippedScannedPages.join(", ")} (limit ${MAX_SCANNED_PAGE_IMAGES} skanów na dokument).`,
    );
  }
  if (chunkCount > 1) {
    warnings.push(
      `Dokument był długi – przeanalizowano go w ${chunkCount} częściach i połączono wyniki.`,
    );
  }
  return warnings;
}

/**
 * Cała analiza. onProgress dostaje informację o każdej gotowej części – backend
 * przekazuje ją przeglądarce, żeby przy długim dokumencie było widać postęp.
 */
export async function analyzeDocument(
  request: AnalyzeRequest,
  options: AnalyzeOptions,
  onProgress: (progress: PartsProgress) => void = () => undefined,
): Promise<AnalysisResult> {
  const startedAt = Date.now();
  const chunks = splitIntoChunks(request.pages, request.images);
  let partsDone = 0;
  onProgress({ partsDone, parts: chunks.length });

  // Fragmenty są niezależne, więc analizujemy je równolegle.
  const parts = await Promise.all(
    chunks.map(async (chunk) => {
      const part = await analyzeChunk(chunk, chunks.length, request.fileName, options);
      partsDone++;
      onProgress({ partsDone, parts: chunks.length });
      return part;
    }),
  );
  const finalSummary = chunks.length > 1 ? await summarizeChunks(parts, chunks, options) : null;

  const result = mergeChunks({
    fileName: request.fileName,
    pageCount: request.pageCount,
    chunks: parts,
    finalSummary,
    systemWarnings: buildSystemWarnings(request, chunks.length),
  });
  console.info(
    `analysis done: ${request.pageCount} pages, ${chunks.length} part(s), ${Date.now() - startedAt} ms`,
  );
  return result;
}
