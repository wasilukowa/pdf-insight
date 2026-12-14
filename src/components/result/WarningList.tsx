import { UI_TEXT } from "../../content/uiText";
import type { WarningListProps } from "../../contracts/ui";
import { Icon } from "../Icon";

export function WarningList({ warnings }: WarningListProps) {
  if (warnings.length === 0) return null;
  return (
    <section className="warnings" aria-label={UI_TEXT.result.warningsLabel}>
      <Icon name="alert" size={20} />
      <ul>
        {warnings.map((warning) => (
          <li key={warning}>{warning}</li>
        ))}
      </ul>
    </section>
  );
}
