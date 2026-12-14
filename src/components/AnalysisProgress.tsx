import { UI_TEXT } from "../content/uiText";
import type { AnalysisStep } from "../contracts/analysis";
import type { AnalysisProgressProps } from "../contracts/ui";
import { cn } from "../lib/cn";
import { Icon } from "./Icon";

const STEP_ORDER: AnalysisStep[] = ["reading", "analyzing"];
const TEXT = UI_TEXT.progress;

/** Stan ładowania – pokazuje, na którym kroku jesteśmy. */
export function AnalysisProgress({
  step,
  fileName,
  pageCount,
  scannedPages = 0,
}: AnalysisProgressProps) {
  const activeIndex = STEP_ORDER.indexOf(step);

  return (
    <section className="card progress" aria-busy="true" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h2 className="progress__title">{TEXT.title(fileName)}</h2>
      <ol className="progress__steps">
        {STEP_ORDER.map((id, index) => (
          <li
            key={id}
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
            {TEXT.steps[id]}
          </li>
        ))}
      </ol>
      <p className="progress__hint">
        {step === "analyzing" && pageCount !== undefined
          ? TEXT.analyzingHint(pageCount, scannedPages)
          : TEXT.readingHint}
      </p>
    </section>
  );
}
