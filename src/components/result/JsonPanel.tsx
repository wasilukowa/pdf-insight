import { useState } from "react";
import { downloadJson, jsonFileName, toPrettyJson } from "../../lib/download";
import type { AnalysisResult } from "../../lib/shared/schema";
import { Icon } from "../Icon";

/** F-05: podgląd JSON + pobranie pliku + kopiowanie do schowka. */
export function JsonPanel({ result }: { result: AnalysisResult }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toPrettyJson(result));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <section className="card section" aria-labelledby="json-title">
      <div className="section__header">
        <h2 id="json-title" className="section__title">
          Dane JSON
        </h2>
        <div className="actions actions--compact">
          <button type="button" className="button button--secondary" onClick={copy}>
            <Icon name={copyState === "copied" ? "check" : "copy"} size={18} />
            {copyState === "copied" ? "Skopiowano" : "Kopiuj"}
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => downloadJson(result)}
          >
            <Icon name="download" size={18} />
            Pobierz {jsonFileName(result.document.fileName)}
          </button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {copyState === "copied" && "JSON skopiowany do schowka."}
        {copyState === "failed" && "Nie udało się skopiować – zaznacz tekst ręcznie."}
      </p>
      <pre className="json-preview" tabIndex={0} aria-label="Podgląd danych JSON">
        <code>{toPrettyJson(result)}</code>
      </pre>
    </section>
  );
}
