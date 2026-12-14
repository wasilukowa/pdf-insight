import type { AnalysisStep } from "../contracts/analysis";
import type { DocumentType } from "../lib/shared/schema";

/** Kształt wszystkich tekstów interfejsu (src/content/uiText.ts). */
export interface UiText {
  app: {
    name: string;
    tagline: string;
    skipLink: string;
    footerLabel: string;
    repoLinkLabel: string;
    repoUrl: string;
  };
  upload: {
    title: string;
    or: string;
    chooseFile: string;
    hint: (maxMegabytes: number) => string;
    aiNotice: string;
  };
  progress: {
    title: (fileName: string) => string;
    steps: Record<AnalysisStep, string>;
    readingHint: string;
    analyzingHint: (pageCount: number, scannedPages: number) => string;
    timeHint: (parts: number) => string;
    partsLabel: string;
    partsStatus: (partsDone: number, parts: number) => string;
  };
  error: {
    title: string;
    retry: string;
    reset: string;
  };
  history: {
    title: string;
    clear: string;
    empty: string;
    remove: (fileName: string) => string;
  };
  result: {
    newAnalysis: string;
    warningsLabel: string;
    missing: string;
    meta: { file: string; pages: string; language: string; date: string; noDate: string };
    summary: { title: string; keyPoints: string };
    amounts: { title: string; context: string; amount: string };
    dates: { title: string; date: string; context: string };
    entities: { title: string; organizations: string; people: string; keywords: string };
    json: {
      title: string;
      copy: string;
      copied: string;
      download: (fileName: string) => string;
      copiedAnnouncement: string;
      copyFailed: string;
      previewLabel: string;
    };
  };
  documentTypes: Record<DocumentType, string>;
}
