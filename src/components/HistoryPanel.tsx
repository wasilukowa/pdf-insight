import { DOCUMENT_TYPE_LABELS, formatDateTime } from "../lib/format";
import type { HistoryEntry } from "../lib/history";
import { Icon } from "./Icon";

interface HistoryPanelProps {
  entries: HistoryEntry[];
  onOpen: (entry: HistoryEntry) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

/** F-09: ostatnie analizy z localStorage. Pusta lista = stan pusty aplikacji. */
export function HistoryPanel({ entries, onOpen, onRemove, onClear }: HistoryPanelProps) {
  return (
    <section className="card section history" aria-labelledby="history-title">
      <div className="section__header">
        <h2 id="history-title" className="section__title">
          Ostatnie analizy
        </h2>
        {entries.length > 0 && (
          <button type="button" className="button button--ghost" onClick={onClear}>
            Wyczyść historię
          </button>
        )}
      </div>
      {entries.length === 0 ? (
        <div className="empty-state">
          <Icon name="file" size={28} />
          <p>Nie masz jeszcze żadnych analiz. Wgraj pierwszy PDF – wynik zapisze się tutaj.</p>
        </div>
      ) : (
        <ul className="history__list">
          {entries.map((entry) => (
            <li key={entry.id} className="history__item">
              <button type="button" className="history__open" onClick={() => onOpen(entry)}>
                <span className="history__name">
                  {entry.result.document.title ?? entry.result.document.fileName}
                </span>
                <span className="history__meta">
                  {DOCUMENT_TYPE_LABELS[entry.result.document.type]} ·{" "}
                  {entry.result.document.fileName} · {formatDateTime(entry.savedAt)}
                </span>
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => onRemove(entry.id)}
                aria-label={`Usuń z historii: ${entry.result.document.fileName}`}
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
