import { z } from "zod";
import { analysisResultSchema, type AnalysisResult } from "./shared/schema";

// F-09: ostatnie wyniki zapisane lokalnie w przeglądarce (localStorage).
// Odczytane wpisy przechodzą przez ten sam schemat – zepsute lub stare dane są pomijane.

const STORAGE_KEY = "pdf-insight:history:v1";
export const MAX_HISTORY_ENTRIES = 10;

const historyEntrySchema = z.object({
  id: z.string().min(1),
  savedAt: z.iso.datetime(),
  result: analysisResultSchema,
});

export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export function loadHistory(storage: Storage = window.localStorage): HistoryEntry[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item) => {
      const parsed = historyEntrySchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

function persist(entries: HistoryEntry[], storage: Storage): HistoryEntry[] {
  // Przy braku miejsca usuwamy najstarsze wpisy, aż zapis się uda.
  for (let keep = entries.length; keep >= 0; keep--) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, keep)));
      return entries.slice(0, keep);
    } catch {
      // QuotaExceededError – próbujemy z mniejszą liczbą wpisów
    }
  }
  return [];
}

export function addToHistory(
  result: AnalysisResult,
  storage: Storage = window.localStorage,
): HistoryEntry[] {
  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    savedAt: new Date().toISOString(),
    result,
  };
  return persist([entry, ...loadHistory(storage)].slice(0, MAX_HISTORY_ENTRIES), storage);
}

export function removeFromHistory(
  id: string,
  storage: Storage = window.localStorage,
): HistoryEntry[] {
  return persist(
    loadHistory(storage).filter((entry) => entry.id !== id),
    storage,
  );
}

export function clearHistory(storage: Storage = window.localStorage): HistoryEntry[] {
  storage.removeItem(STORAGE_KEY);
  return [];
}
