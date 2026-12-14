import { EmptyValue } from "./EmptyValue";

interface ChipListProps {
  title: string;
  items: string[];
  headingLevel?: "h2" | "h3";
}

export function ChipList({ title, items, headingLevel = "h3" }: ChipListProps) {
  const Heading = headingLevel;
  return (
    <div className="chip-group">
      <Heading className={headingLevel === "h2" ? "section__title" : "section__subtitle"}>
        {title} <span className="count">{items.length}</span>
      </Heading>
      {items.length === 0 ? (
        <EmptyValue />
      ) : (
        <ul className="chips">
          {items.map((item) => (
            <li key={item} className="chip">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
