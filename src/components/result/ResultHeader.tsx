import { UI_TEXT } from "../../content/uiText";
import type { ResultHeaderProps } from "../../contracts/ui";
import { formatDate, formatLanguage, formatPages } from "../../lib/format";

const TEXT = UI_TEXT.result.meta;

export function ResultHeader({ document }: ResultHeaderProps) {
  return (
    <header className="result-header">
      <p className="badge">{UI_TEXT.documentTypes[document.type]}</p>
      <h1 className="result-header__title">{document.title ?? document.fileName}</h1>
      <dl className="meta">
        <div>
          <dt>{TEXT.file}</dt>
          <dd>{document.fileName}</dd>
        </div>
        <div>
          <dt>{TEXT.pages}</dt>
          <dd>{formatPages(document.pages)}</dd>
        </div>
        <div>
          <dt>{TEXT.language}</dt>
          <dd>{formatLanguage(document.language)}</dd>
        </div>
        <div>
          <dt>{TEXT.date}</dt>
          <dd>{document.date ? formatDate(document.date) : TEXT.noDate}</dd>
        </div>
      </dl>
    </header>
  );
}
