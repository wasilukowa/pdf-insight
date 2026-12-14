import { useCallback, useState } from "react";
import { AnalysisProgress } from "./components/AnalysisProgress";
import { AppHeader } from "./components/AppHeader";
import { ErrorPanel } from "./components/ErrorPanel";
import { FileDropzone } from "./components/FileDropzone";
import { HistoryPanel } from "./components/HistoryPanel";
import { ResultView } from "./components/result/ResultView";
import { useAnalysis } from "./hooks/useAnalysis";
import {
  addToHistory,
  clearHistory,
  loadHistory,
  removeFromHistory,
  type HistoryEntry,
} from "./lib/history";
import type { AnalysisResult } from "./lib/shared/schema";

export function App() {
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const saveResult = useCallback((result: AnalysisResult) => setHistory(addToHistory(result)), []);
  const { state, analyze, retry, show, reset } = useAnalysis(saveResult);

  return (
    <>
      <a className="skip-link" href="#main">
        Przejdź do treści
      </a>
      <AppHeader />
      <main id="main" className="container">
        {state.status === "idle" && (
          <>
            <FileDropzone onFile={analyze} />
            <HistoryPanel
              entries={history}
              onOpen={(entry) => show(entry.result)}
              onRemove={(id) => setHistory(removeFromHistory(id))}
              onClear={() => setHistory(clearHistory())}
            />
          </>
        )}

        {(state.status === "reading" || state.status === "analyzing") && (
          <AnalysisProgress
            step={state.status}
            fileName={state.fileName}
            {...(state.status === "analyzing"
              ? { pageCount: state.pageCount, scannedPages: state.scannedPages }
              : {})}
          />
        )}

        {state.status === "error" && (
          <ErrorPanel
            message={state.message}
            onRetry={state.canRetry ? retry : undefined}
            onReset={reset}
          />
        )}

        {state.status === "done" && <ResultView result={state.result} onNewAnalysis={reset} />}
      </main>
      <footer className="app-footer">
        <p>
          PDF Insight · zadanie rekrutacyjne ·{" "}
          <a href="https://github.com/wasilukowa/pdf-insight">kod na GitHubie</a>
        </p>
      </footer>
    </>
  );
}
