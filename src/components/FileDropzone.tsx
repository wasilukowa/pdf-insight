import { useId, useRef, useState, type DragEvent } from "react";
import { cn } from "../lib/cn";
import { Icon } from "./Icon";

interface FileDropzoneProps {
  onFile: (file: File) => void;
}

/** Krok 1: wgranie PDF – przeciągnij i upuść albo wybierz z dysku (także klawiaturą). */
export function FileDropzone({ onFile }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const hintId = useId();
  const noticeId = useId();

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  };

  return (
    <section className="card dropzone-card" aria-labelledby={`${hintId}-title`}>
      <div
        className={cn("dropzone", isDragging && "dropzone--active")}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <span className="dropzone__icon">
          <Icon name="upload" size={28} />
        </span>
        <h1 id={`${hintId}-title`} className="dropzone__title">
          Przeciągnij tutaj plik PDF
        </h1>
        <p className="dropzone__or">albo</p>
        <button
          type="button"
          className="button button--primary"
          onClick={() => inputRef.current?.click()}
          aria-describedby={`${hintId} ${noticeId}`}
        >
          Wybierz plik z dysku
        </button>
        <p id={hintId} className="dropzone__hint">
          Tylko PDF, maksymalnie 10 MB
        </p>
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept="application/pdf,.pdf"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ""; // pozwala wybrać ten sam plik ponownie
            if (file) onFile(file);
          }}
        />
      </div>
      <p id={noticeId} className="notice">
        <Icon name="info" size={18} />
        <span>
          Tekst dokumentu (a strony będące skanami – jako obraz) zostanie wysłany do modelu AI
          Claude (Anthropic) przez Vercel AI Gateway, żeby przygotować podsumowanie. Nie wgrywaj
          plików z danymi, których nie możesz udostępnić. Wyniki zapisują się tylko w tej
          przeglądarce.
        </span>
      </p>
    </section>
  );
}
