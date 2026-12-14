import { UI_TEXT } from "../../content/uiText";
import type { AmountsTableProps } from "../../contracts/ui";
import { formatAmount } from "../../lib/format";
import { EmptyValue } from "./EmptyValue";

const TEXT = UI_TEXT.result.amounts;

export function AmountsTable({ amounts }: AmountsTableProps) {
  return (
    <section className="card section" aria-labelledby="amounts-title">
      <h2 id="amounts-title" className="section__title">
        {TEXT.title} <span className="count">{amounts.length}</span>
      </h2>
      {amounts.length === 0 ? (
        <EmptyValue />
      ) : (
        <div className="table-scroll" tabIndex={0} aria-labelledby="amounts-title">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{TEXT.context}</th>
                <th scope="col" className="data-table__number">
                  {TEXT.amount}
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
