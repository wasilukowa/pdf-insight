import { formatDate } from "../../lib/format";
import type { AnalysisResult } from "../../lib/shared/schema";
import { EmptyValue } from "./EmptyValue";

export function DatesTable({ dates }: { dates: AnalysisResult["dates"] }) {
  return (
    <section className="card section" aria-labelledby="dates-title">
      <h2 id="dates-title" className="section__title">
        Daty <span className="count">{dates.length}</span>
      </h2>
      {dates.length === 0 ? (
        <EmptyValue />
      ) : (
        <div className="table-scroll" tabIndex={0} aria-labelledby="dates-title">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Czego dotyczy</th>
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
