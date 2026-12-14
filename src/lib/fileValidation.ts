import { MAX_FILE_BYTES } from "./shared/limits";

const PDF_MAGIC = "%PDF-";

/** Zwraca komunikat błędu albo null, gdy plik może być analizowany (F-01). */
export function validatePdfFile(file: { name: string; size: number; type: string }): string | null {
  const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksLikePdf) return "To nie jest plik PDF. Wybierz plik z rozszerzeniem .pdf.";
  if (file.size === 0) return "Plik jest pusty.";
  if (file.size > MAX_FILE_BYTES) return "Plik jest większy niż 10 MB.";
  return null;
}

/** Sprawdza „magiczne bajty” – rozszerzenie .pdf łatwo podrobić. */
export async function hasPdfSignature(file: Blob): Promise<boolean> {
  const head = await file.slice(0, 1024).text();
  return head.includes(PDF_MAGIC);
}
