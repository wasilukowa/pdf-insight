import { useCallback, useRef, useState } from "react";
import { requestAnalysis } from "../api/analyzeClient";
import type { AnalysisState } from "../contracts/analysis";
import { isRetryable, toUserMessage, UserFacingError } from "../lib/errors";
import { hasPdfSignature, validatePdfFile } from "../lib/fileValidation";
import { estimateParts } from "../lib/parts";
import type { AnalysisResult } from "../lib/shared/schema";

/**
 * pdf.js jest duży – ładujemy go dopiero, gdy użytkownik wybierze plik.
 * Każde wdrożenie na GitHub Pages usuwa stare pliki JS, więc karta otwarta przed
 * wdrożeniem nie doładuje modułu. Zamiast „Coś poszło nie tak” prosimy o odświeżenie.
 */
async function loadPdfModule() {
  try {
    return await import("../lib/pdf");
  } catch {
    throw new UserFacingError(
      "Aplikacja została właśnie zaktualizowana. Odśwież stronę (F5) i wgraj plik ponownie.",
      { retryable: false },
    );
  }
}

export function useAnalysis(onResult: (result: AnalysisResult) => void) {
  const [state, setState] = useState<AnalysisState>({ status: "idle" });
  const lastFile = useRef<File | null>(null);
  const runId = useRef(0);

  const analyze = useCallback(
    async (file: File) => {
      const validationError = validatePdfFile(file);
      if (validationError) {
        setState({ status: "error", message: validationError, canRetry: false });
        return;
      }

      lastFile.current = file;
      const currentRun = ++runId.current;
      const isStale = () => currentRun !== runId.current;

      try {
        setState({ status: "reading", fileName: file.name });
        if (!(await hasPdfSignature(file))) {
          throw new UserFacingError("Plik ma rozszerzenie .pdf, ale nie jest poprawnym PDF-em.");
        }
        const { extractPdf } = await loadPdfModule();
        const extracted = await extractPdf(file);
        if (isStale()) return;

        setState({
          status: "analyzing",
          fileName: file.name,
          pageCount: extracted.pageCount,
          scannedPages: extracted.images.length,
          parts: estimateParts(extracted.pages),
          partsDone: null,
        });
        const result = await requestAnalysis({ fileName: file.name, ...extracted }, (progress) => {
          if (isStale()) return;
          setState((current) =>
            current.status === "analyzing" ? { ...current, ...progress } : current,
          );
        });
        if (isStale()) return;

        setState({ status: "done", result });
        onResult(result);
      } catch (error) {
        if (isStale()) return;
        setState({ status: "error", message: toUserMessage(error), canRetry: isRetryable(error) });
      }
    },
    [onResult],
  );

  const retry = useCallback(() => {
    if (lastFile.current) void analyze(lastFile.current);
  }, [analyze]);

  const show = useCallback((result: AnalysisResult) => {
    runId.current++;
    setState({ status: "done", result });
  }, []);

  const reset = useCallback(() => {
    runId.current++;
    lastFile.current = null;
    setState({ status: "idle" });
  }, []);

  return { state, analyze, retry, show, reset };
}
