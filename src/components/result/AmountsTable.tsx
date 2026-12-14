import { formatAmount } from "../../lib/format";
import type { AnalysisResult } from "../../lib/shared/schema";
import { EmptyValue } from "./EmptyValue";

export function AmountsTable({ amounts }: { amounts: AnalysisResult["amounts"] }) {
  return (
    <section className="card section" aria-labelledby="amounts-title">
      <h2 id="amounts-title" className="section__title">
        Kwoty <span className="count">{amounts.length}</span>
      </h2>
      {amounts.length === 0 ? (
        <EmptyValue />
      ) : (
        <div className="table-scroll" tabIndex={0} aria-labelledby="amounts-title">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Czego dotyczy</th>
                <th scope="col" className="data-table__number">
                  Kwota
                </th>
              </tr>
            </thead>
            <tbody>
              {amounts.map((amount) => (
                <tr key={`${amount.value}-${amount.currency}-${amount.context}`}>
                  <td>{amount.context}</td>
                  <td className="data-table__number">
                    {formatAmount(amount.value, amount.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
