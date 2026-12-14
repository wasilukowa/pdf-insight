import { UI_TEXT } from "../../content/uiText";
import type { SummaryCardProps } from "../../contracts/ui";

const TEXT = UI_TEXT.result.summary;

export function SummaryCard({ summary, keyPoints, language }: SummaryCardProps) {
  return (
    <section className="card section" aria-labelledby="summary-title">
      <h2 id="summary-title" className="section__title">
        {TEXT.title}
      </h2>
      {/* lang tylko na treści dokumentu – nagłówki interfejsu zostają po polsku */}
      <p className="summary" lang={language}>
        {summary}
      </p>
      <h3 className="section__subtitle">{TEXT.keyPoints}</h3>
      <ul className="key-points" lang={language}>
        {keyPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
