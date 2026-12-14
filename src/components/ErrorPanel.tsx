import { Icon } from "./Icon";

interface ErrorPanelProps {
  message: string;
  onRetry?: (() => void) | undefined;
  onReset: () => void;
}

/** Stan błędu z opcją ponowienia (F-06). */
export function ErrorPanel({ message, onRetry, onReset }: ErrorPanelProps) {
  return (
    <section className="card error-panel" role="alert">
      <span className="error-panel__icon" aria-hidden="true">
        <Icon name="alert" size={24} />
      </span>
      <h2 className="error-panel__title">Nie udało się przeanalizować pliku</h2>
      <p className="error-panel__message">{message}</p>
      <div className="actions">
        {onRetry && (
          <button type="button" className="button button--primary" onClick={onRetry}>
            <Icon name="refresh" size={18} />
            Spróbuj ponownie
          </button>
        )}
        <button type="button" className="button button--secondary" onClick={onReset}>
          Wybierz inny plik
        </button>
      </div>
    </section>
  );
}
