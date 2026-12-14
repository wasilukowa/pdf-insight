import type { AnalysisResult } from "./shared/schema";

export const toPrettyJson = (result: AnalysisResult): string => JSON.stringify(result, null, 2);

/** umowa.pdf -> umowa.insight.json */
export const jsonFileName = (pdfFileName: string): string =>
  `${pdfFileName.replace(/\.pdf$/i, "") || "dokument"}.insight.json`;

/** F-05: pobranie wyniku jako plik .json – w całości po stronie przeglądarki. */
export function downloadJson(result: AnalysisResult): void {
  const blob = new Blob([toPrettyJson(result)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = jsonFileName(result.document.fileName);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Kopiuje wynik do schowka. Zwraca false, gdy przeglądarka nie pozwala (np. brak uprawnień). */
export async function copyJsonToClipboard(result: AnalysisResult): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(toPrettyJson(result));
    return true;
  } catch {
    return false;
  }
}
