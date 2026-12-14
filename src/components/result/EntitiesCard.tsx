import { UI_TEXT } from "../../content/uiText";
import type { EntitiesCardProps } from "../../contracts/ui";
import { ChipList } from "./ChipList";

const TEXT = UI_TEXT.result.entities;

export function EntitiesCard({ entities, keywords }: EntitiesCardProps) {
  return (
    <section className="card section" aria-labelledby="entities-title">
      <h2 id="entities-title" className="section__title">
        {TEXT.title}
      </h2>
      <div className="entities">
        <ChipList title={TEXT.organizations} items={entities.organizations} />
        <ChipList title={TEXT.people} items={entities.people} />
        <ChipList title={TEXT.keywords} items={keywords} />
      </div>
    </section>
  );
}
