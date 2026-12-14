interface SummaryCardProps {
  summary: string;
  keyPoints: string[];
  language: string;
}

export function SummaryCard({ summary, keyPoints, language }: SummaryCardProps) {
  return (
    <section className="card section" aria-labelledby="summary-title">
      <h2 id="summary-title" className="section__title">
        Podsumowanie
      </h2>
      <p className="summary" lang={language}>
        {summary}
      </p>
      <h3 className="section__subtitle">Najważniejsze punkty</h3>
      <ul className="key-points" lang={language}>
        {keyPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
