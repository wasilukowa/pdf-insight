import { UI_TEXT } from "../../content/uiText";
import type { DatesTableProps } from "../../contracts/ui";
import { formatDate } from "../../lib/format";
import { EmptyValue } from "./EmptyValue";

const TEXT = UI_TEXT.result.dates;

export function DatesTable({ dates }: DatesTableProps) {
  return (
    <section className="card section" aria-labelledby="dates-title">
      <h2 id="dates-title" className="section__title">
        {TEXT.title} <span className="count">{dates.length}</span>
      </h2>
      {dates.length === 0 ? (
        <EmptyValue />
      ) : (
        <div className="table-scroll" tabIndex={0} aria-labelledby="dates-title">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{TEXT.date}</th>
                <th scope="col">{TEXT.context}</th>
              </tr>
            </thead>
            <tbody>
              {dates.map((entry) => (
                <tr key={`${entry.date}-${entry.context}`}>
                  <td className="data-table__date">
                    <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                  </td>
                  <td>{entry.context}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
