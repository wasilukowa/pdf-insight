import { UI_TEXT } from "../../content/uiText";
import type { ResultViewProps } from "../../contracts/ui";
import { Icon } from "../Icon";
import { AmountsTable } from "./AmountsTable";
import { DatesTable } from "./DatesTable";
import { EntitiesCard } from "./EntitiesCard";
import { JsonPanel } from "./JsonPanel";
import { ResultHeader } from "./ResultHeader";
import { SummaryCard } from "./SummaryCard";
import { WarningList } from "./WarningList";

/** Krok 4: wynik – czytelny widok + JSON do pobrania. */
export function ResultView({ result, onNewAnalysis }: ResultViewProps) {
  return (
    <article className="result">
      <div className="result__top">
        <ResultHeader document={result.document} />
        <button type="button" className="button button--secondary" onClick={onNewAnalysis}>
          <Icon name="upload" size={18} />
          {UI_TEXT.result.newAnalysis}
        </button>
      </div>
      <WarningList warnings={result.warnings} />
      <SummaryCard
        summary={result.summary}
        keyPoints={result.keyPoints}
        language={result.document.language}
      />
      <div className="grid-2">
        <AmountsTable amounts={result.amounts} />
        <DatesTable dates={result.dates} />
      </div>
      <EntitiesCard entities={result.entities} keywords={result.keywords} />
      <JsonPanel result={result} />
    </article>
  );
}
