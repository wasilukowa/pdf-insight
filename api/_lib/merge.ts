import { z } from "zod";
import { analysisResultSchema, type AnalysisResult } from "../../src/lib/shared/schema.js";
import { isIsoCurrency, isIsoDate, isIsoLanguage } from "../../src/utility/index.js";
import { InvalidAiOutputError } from "./aiErrors.js";
import type { ChunkAnalysis, Details, FinalSummary, Overview } from "./aiSchema.js";

// Łączenie i porządkowanie odpowiedzi modelu. Wszystko tutaj jest deterministyczne
// (bez AI), więc da się to przetestować jednostkowo.

const MAX_SUMMARY_SENTENCES = 5;
const MAX_KEY_POINTS = 7;
const MAX_LIST_ITEMS = 25;

const clean = (value: string): string => value.replace(/\s+/g, " ").trim();
const cleanList = (values: string[]): string[] => values.map(clean).filter((value) => value !== "");

/** Usuwa duplikaty, porównując bez względu na wielkość liter; zachowuje kolejność. */
export function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const itemKey = key(item).toLocaleLowerCase();
    if (seen.has(itemKey)) return false;
    seen.add(itemKey);
    return true;
  });
}

/** Porządki niezmieniające sensu: spacje, wielkość liter kodów, przycięcie list do limitu. */
export function normalizeOverview(overview: Overview): Overview {
  const title = overview.title === null ? null : clean(overview.title);
  const date = overview.date === null ? null : clean(overview.date);
  return {
    language: clean(overview.language).toLowerCase(),
    type: overview.type,
    title: title === "" ? null : title,
    date: date === "" ? null : date,
    summarySentences: cleanList(overview.summarySentences).slice(0, MAX_SUMMARY_SENTENCES),
    keyPoints: cleanList(overview.keyPoints).slice(0, MAX_KEY_POINTS),
    ignoredInstructions: cleanList(overview.ignoredInstructions),
  };
}

export function normalizeDetails(details: Details): Details {
  return {
    organizations: uniqueBy(cleanList(details.organizations), (name) => name),
    people: uniqueBy(cleanList(details.people), (name) => name),
    amounts: details.amounts
      .map((amount) => ({
        value: amount.value,
        currency: clean(amount.currency).toUpperCase(),
        context: clean(amount.context),
      }))
      .filter((amount) => amount.context !== ""),
    dates: details.dates
      .map((entry) => ({ date: clean(entry.date), context: clean(entry.context) }))
      .filter((entry) => entry.context !== ""),
    keywords: uniqueBy(cleanList(details.keywords), (keyword) => keyword),
    ignoredInstructions: cleanList(details.ignoredInstructions),
  };
}

// Sprawdzenie odpowiedzi modelu dla JEDNEGO wywołania – jeśli nie przejdzie,
// to wywołanie jest powtarzane (1 ponowna próba), zanim pokażemy błąd.
const strictOverviewSchema = (minItems: number) =>
  z.object({
    language: z.string().refine(isIsoLanguage, "language must be an ISO 639-1 code"),
    date: z.string().refine(isIsoDate, "date must be YYYY-MM-DD").nullable(),
    summarySentences: z
      .array(z.string())
      .min(minItems, `give at least ${minItems} summary sentences`),
    keyPoints: z.array(z.string()).min(minItems, `give at least ${minItems} key points`),
  });

const strictDetailsSchema = z.object({
  amounts: z.array(
    z.object({
      value: z.number().refine(Number.isFinite, "amount value must be a number"),
      currency: z.string().refine(isIsoCurrency, "currency must be an ISO 4217 code"),
    }),
  ),
  dates: z.array(z.object({ date: z.string().refine(isIsoDate, "dates must be YYYY-MM-DD") })),
});

/** Zwraca opis problemu (do ponownej próby) albo null, gdy odpowiedź jest poprawna. */
export function findOverviewProblem(overview: Overview, minItems: number): string | null {
  const parsed = strictOverviewSchema(minItems).safeParse(overview);
  return parsed.success ? null : z.prettifyError(parsed.error);
}

export function findDetailsProblem(details: Details): string | null {
  const parsed = strictDetailsSchema.safeParse(details);
  return parsed.success ? null : z.prettifyError(parsed.error);
}

export function findFinalSummaryProblem(summary: FinalSummary): string | null {
  if (summary.summarySentences.length < 3) return "give 3 to 5 summary sentences";
  if (summary.keyPoints.length < 3) return "give 3 to 7 key points";
  return null;
}

export function normalizeFinalSummary(summary: FinalSummary): FinalSummary {
  return {
    summarySentences: cleanList(summary.summarySentences).slice(0, MAX_SUMMARY_SENTENCES),
    keyPoints: cleanList(summary.keyPoints).slice(0, MAX_KEY_POINTS),
  };
}

const mostCommon = (values: string[]): string | undefined => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

export interface MergeInput {
  fileName: string;
  pageCount: number;
  /** Znormalizowane i sprawdzone wyniki fragmentów, w kolejności stron. */
  chunks: ChunkAnalysis[];
  /** Wspólne podsumowanie – tylko gdy fragmentów było więcej niż jeden. */
  finalSummary: FinalSummary | null;
  /** Ostrzeżenia dodane przez backend (np. pominięte skany). */
  systemWarnings: string[];
}

/** Składa wynik w formacie z briefu i waliduje go schematem. Rzuca błąd, gdy coś się nie zgadza. */
export function mergeChunks(input: MergeInput): AnalysisResult {
  const [first] = input.chunks;
  if (!first) throw new Error("Brak wyników do połączenia");

  const all = input.chunks;
  const summarySource = input.finalSummary ?? first;

  const ignored = uniqueBy(
    all.flatMap((chunk) => chunk.ignoredInstructions),
    (quote) => quote,
  );
  const injectionWarnings =
    ignored.length > 0
      ? [
          `Dokument zawiera tekst wyglądający na polecenie dla systemu AI (np. „${ignored[0]}”). Potraktowano go jako zwykłą treść dokumentu i nie wykonano.`,
        ]
      : [];

  const candidate = {
    document: {
      fileName: input.fileName,
      pages: input.pageCount,
      language: mostCommon(all.map((chunk) => chunk.language)) ?? first.language,
      type: first.type,
      title: all.find((chunk) => chunk.title !== null)?.title ?? null,
      date: all.find((chunk) => chunk.date !== null)?.date ?? null,
    },
    summary: summarySource.summarySentences.join(" "),
    keyPoints: summarySource.keyPoints,
    entities: {
      organizations: uniqueBy(
        all.flatMap((chunk) => chunk.organizations),
        (name) => name,
      ),
      people: uniqueBy(
        all.flatMap((chunk) => chunk.people),
        (name) => name,
      ),
    },
    amounts: uniqueBy(
      all.flatMap((chunk) => chunk.amounts),
      (amount) => `${amount.value}|${amount.currency}|${amount.context}`,
    ).slice(0, MAX_LIST_ITEMS),
    dates: uniqueBy(
      all.flatMap((chunk) => chunk.dates),
      (entry) => `${entry.date}|${entry.context}`,
    ).slice(0, MAX_LIST_ITEMS),
    keywords: uniqueBy(
      all.flatMap((chunk) => chunk.keywords),
      (keyword) => keyword,
    ).slice(0, MAX_LIST_ITEMS),
    warnings: [...input.systemWarnings, ...injectionWarnings],
  };

  // Ostatnia bramka: wynik musi spełniać schemat z briefu. Błąd tutaj to wina odpowiedzi
  // modelu, więc zgłaszamy go jako „niepoprawne dane AI”, a nie awarię usługi.
  const parsed = analysisResultSchema.safeParse(candidate);
  if (!parsed.success) throw new InvalidAiOutputError(z.prettifyError(parsed.error));
  return parsed.data;
}
