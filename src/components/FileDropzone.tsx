import { useId, useRef, useState, type DragEvent } from "react";
import { UI_TEXT } from "../content/uiText";
import type { FileDropzoneProps } from "../contracts/ui";
import { cn } from "../lib/cn";
import { MAX_FILE_BYTES } from "../lib/shared/limits";
import { Icon } from "./Icon";

const TEXT = UI_TEXT.upload;
const MAX_MEGABYTES = MAX_FILE_BYTES / (1024 * 1024);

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
          {TEXT.title}
        </h1>
        <p className="dropzone__or">{TEXT.or}</p>
        <button
          type="button"
          className="button button--primary"
          onClick={() => inputRef.current?.click()}
          aria-describedby={`${hintId} ${noticeId}`}
        >
          {TEXT.chooseFile}
        </button>
        <p id={hintId} className="dropzone__hint">
          {TEXT.hint(MAX_MEGABYTES)}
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
        <span>{TEXT.aiNotice}</span>
      </p>
    </section>
  );
}
