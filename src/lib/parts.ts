import { CHUNK_TARGET_CHARS, MAX_CHUNKS } from "./shared/limits";
import type { PageText } from "./shared/schema";

/**
 * Szacunek, na ile części backend podzieli dokument (F-08) – żeby od razu pokazać
 * realny czas analizy. Dokładną liczbę backend przysyła w pierwszym zdarzeniu postępu.
 */
export function estimateParts(pages: PageText[]): number {
  const totalChars = pages.reduce((sum, page) => sum + page.text.length, 0);
  return Math.min(MAX_CHUNKS, Math.max(1, Math.ceil(totalChars / CHUNK_TARGET_CHARS)));
}
