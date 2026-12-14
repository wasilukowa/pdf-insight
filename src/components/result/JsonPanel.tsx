import { useState } from "react";
import { UI_TEXT } from "../../content/uiText";
import type { CopyState } from "../../contracts/analysis";
import type { JsonPanelProps } from "../../contracts/ui";
import { copyJsonToClipboard, downloadJson, jsonFileName, toPrettyJson } from "../../lib/download";
import { Icon } from "../Icon";

const TEXT = UI_TEXT.result.json;

/** F-05: podgląd JSON + pobranie pliku + kopiowanie do schowka. */
export function JsonPanel({ result }: JsonPanelProps) {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  const copy = async () => {
    setCopyState((await copyJsonToClipboard(result)) ? "copied" : "failed");
  };

  return (
    <section className="card section" aria-labelledby="json-title">
      <div className="section__header">
        <h2 id="json-title" className="section__title">
          {TEXT.title}
        </h2>
        <div className="actions actions--compact">
          <button type="button" className="button button--secondary" onClick={copy}>
            <Icon name={copyState === "copied" ? "check" : "copy"} size={18} />
            {copyState === "copied" ? TEXT.copied : TEXT.copy}
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => downloadJson(result)}
          >
            <Icon name="download" size={18} />
            {TEXT.download(jsonFileName(result.document.fileName))}
          </button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {copyState === "copied" && TEXT.copiedAnnouncement}
        {copyState === "failed" && TEXT.copyFailed}
      </p>
      <pre className="json-preview" tabIndex={0} aria-label={TEXT.previewLabel}>
        <code>{toPrettyJson(result)}</code>
      </pre>
    </section>
  );
}
