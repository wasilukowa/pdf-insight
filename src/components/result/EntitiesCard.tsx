import type { AnalysisResult } from "../../lib/shared/schema";
import { ChipList } from "./ChipList";

export function EntitiesCard({
  entities,
  keywords,
}: {
  entities: AnalysisResult["entities"];
  keywords: string[];
}) {
  return (
    <section className="card section" aria-labelledby="entities-title">
      <h2 id="entities-title" className="section__title">
        Podmioty i słowa kluczowe
      </h2>
      <div className="entities">
        <ChipList title="Organizacje" items={entities.organizations} />
        <ChipList title="Osoby" items={entities.people} />
        <ChipList title="Słowa kluczowe" items={keywords} />
      </div>
    </section>
  );
}
