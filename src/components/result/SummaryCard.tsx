interface SummaryCardProps {
  summary: string;
  keyPoints: string[];
  language: string;
}

export function SummaryCard({ summary, keyPoints, language }: SummaryCardProps) {
  return (
    <section className="card section" aria-labelledby="summary-title" lang={language}>
      <h2 id="summary-title" className="section__title">
        Podsumowanie
      </h2>
      <p className="summary">{summary}</p>
      <h3 className="section__subtitle">Najważniejsze punkty</h3>
      <ul className="key-points">
        {keyPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
