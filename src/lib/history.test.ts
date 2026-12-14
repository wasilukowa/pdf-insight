import { beforeEach, describe, expect, it } from "vitest";
import {
  addToHistory,
  clearHistory,
  loadHistory,
  MAX_HISTORY_ENTRIES,
  removeFromHistory,
} from "./history";
import type { AnalysisResult } from "./shared/schema";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const result = (fileName: string): AnalysisResult => ({
  document: { fileName, pages: 1, language: "pl", type: "inne", title: null, date: null },
  summary: "Jedno. Dwa. Trzy.",
  keyPoints: ["a", "b", "c"],
  entities: { organizations: [], people: [] },
  amounts: [],
  dates: [],
  keywords: [],
  warnings: [],
});

describe("history", () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it("stores newest results first and keeps at most 10", () => {
    for (let i = 0; i < MAX_HISTORY_ENTRIES + 2; i++) addToHistory(result(`${i}.pdf`), storage);
    const entries = loadHistory(storage);
    expect(entries).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(entries[0]?.result.document.fileName).toBe("11.pdf");
  });

  it("removes single entries and clears everything", () => {
    const firstId = addToHistory(result("a.pdf"), storage)[0]?.id ?? "";
    addToHistory(result("b.pdf"), storage);
    expect(removeFromHistory(firstId, storage)).toHaveLength(1);
    expect(clearHistory(storage)).toEqual([]);
    expect(loadHistory(storage)).toEqual([]);
  });

  it("ignores corrupted or outdated data in localStorage", () => {
    storage.setItem("pdf-insight:history:v1", "{not json");
    expect(loadHistory(storage)).toEqual([]);
    storage.setItem("pdf-insight:history:v1", JSON.stringify([{ id: "x", result: {} }]));
    expect(loadHistory(storage)).toEqual([]);
  });
});
