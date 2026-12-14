import { DOCUMENT_TYPE_LABELS, formatDate, formatLanguage, formatPages } from "../../lib/format";
import type { AnalysisResult } from "../../lib/shared/schema";

export function ResultHeader({ document }: { document: AnalysisResult["document"] }) {
  return (
    <header className="result-header">
      <p className="badge">{DOCUMENT_TYPE_LABELS[document.type]}</p>
      <h1 className="result-header__title">{document.title ?? document.fileName}</h1>
      <dl className="meta">
        <div>
          <dt>Plik</dt>
          <dd>{document.fileName}</dd>
        </div>
        <div>
          <dt>Strony</dt>
          <dd>{formatPages(document.pages)}</dd>
        </div>
        <div>
          <dt>Język</dt>
          <dd>{formatLanguage(document.language)}</dd>
        </div>
        <div>
          <dt>Data dokumentu</dt>
          <dd>{document.date ? formatDate(document.date) : "brak w dokumencie"}</dd>
        </div>
      </dl>
    </header>
  );
}
