import { cn } from "../lib/cn";
import { Icon } from "./Icon";

interface AnalysisProgressProps {
  step: "reading" | "analyzing";
  fileName: string;
  pageCount?: number;
  scannedPages?: number;
}

const STEPS = [
  { id: "reading", label: "Odczyt tekstu z PDF" },
  { id: "analyzing", label: "Analiza AI: podsumowanie i dane" },
] as const;

/** Stan ładowania – pokazuje, na którym kroku jesteśmy. */
export function AnalysisProgress({
  step,
  fileName,
  pageCount,
  scannedPages,
}: AnalysisProgressProps) {
  const activeIndex = STEPS.findIndex((item) => item.id === step);

  return (
    <section className="card progress" aria-busy="true" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h2 className="progress__title">Analizuję „{fileName}”</h2>
      <ol className="progress__steps">
        {STEPS.map((item, index) => (
          <li
            key={item.id}
            className={cn(
              "progress__step",
              index < activeIndex && "progress__step--done",
              index === activeIndex && "progress__step--active",
            )}
            aria-current={index === activeIndex ? "step" : undefined}
          >
            <span className="progress__marker" aria-hidden="true">
              {index < activeIndex ? <Icon name="check" size={14} /> : index + 1}
            </span>
            {item.label}
          </li>
        ))}
      </ol>
      <p className="progress__hint">
        {step === "analyzing" && pageCount !== undefined
          ? `Dokument ma ${pageCount} str.${scannedPages ? `, w tym ${scannedPages} skan(y) odczytywane z obrazu` : ""}. Zwykle trwa to 5–20 sekund.`
          : "Tekst odczytuję w Twojej przeglądarce."}
      </p>
    </section>
  );
}
