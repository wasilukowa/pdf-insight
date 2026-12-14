import type { AnalysisResult } from "../lib/shared/schema";

// Typy przepływu analizy po stronie przeglądarki.
// Typy samego wyniku (AnalysisResult itd.) wynikają ze schematu Zod w lib/shared/schema.ts –
// schemat jest jedynym źródłem prawdy, wspólnym z backendem.

/** Kroki widoczne dla użytkownika podczas analizy. */
export type AnalysisStep = "reading" | "analyzing";

/** Cały przepływ z briefu jako maszyna stanów: idle -> reading -> analyzing -> done | error. */
export type AnalysisState =
  | { status: "idle" }
  | { status: "reading"; fileName: string }
  | { status: "analyzing"; fileName: string; pageCount: number; scannedPages: number }
  | { status: "done"; result: AnalysisResult }
  | { status: "error"; message: string; canRetry: boolean };

export type CopyState = "idle" | "copied" | "failed";
