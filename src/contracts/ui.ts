import type { HistoryEntry } from "../lib/history";
import type { AnalysisResult } from "../lib/shared/schema";
import type { AnalysisStep } from "./analysis";

// Propsy komponentów – w jednym miejscu, nie w plikach komponentów.

export type IconName =
  | "file"
  | "upload"
  | "download"
  | "copy"
  | "check"
  | "alert"
  | "refresh"
  | "trash"
  | "info"
  | "lock";

export interface IconProps {
  name: IconName;
  size?: number;
}

export interface FileDropzoneProps {
  onFile: (file: File) => void;
}

export interface AnalysisProgressProps {
  step: AnalysisStep;
  fileName: string;
  pageCount?: number;
  scannedPages?: number;
  parts?: number;
  partsDone?: number | null;
}

export interface ErrorPanelProps {
  message: string;
  onRetry?: (() => void) | undefined;
  onReset: () => void;
}

export interface HistoryPanelProps {
  entries: HistoryEntry[];
  onOpen: (entry: HistoryEntry) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export interface ResultViewProps {
  result: AnalysisResult;
  onNewAnalysis: () => void;
}

export interface ResultHeaderProps {
  document: AnalysisResult["document"];
}

export interface WarningListProps {
  warnings: string[];
}

export interface SummaryCardProps {
  summary: string;
  keyPoints: string[];
  /** Kod języka dokumentu – dla czytników ekranu. */
  language: string;
}

export interface AmountsTableProps {
  amounts: AnalysisResult["amounts"];
}

export interface DatesTableProps {
  dates: AnalysisResult["dates"];
}

export interface EntitiesCardProps {
  entities: AnalysisResult["entities"];
  keywords: string[];
}

export interface ChipListProps {
  title: string;
  items: string[];
  headingLevel?: "h2" | "h3";
}

export interface EmptyValueProps {
  children?: string;
}

export interface JsonPanelProps {
  result: AnalysisResult;
}
