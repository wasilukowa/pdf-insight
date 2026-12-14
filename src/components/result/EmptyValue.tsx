import { UI_TEXT } from "../../content/uiText";
import type { EmptyValueProps } from "../../contracts/ui";

/** Jednolity zapis braku danych – model nie zgaduje, więc puste listy są normalne. */
export function EmptyValue({ children = UI_TEXT.result.missing }: EmptyValueProps) {
  return <p className="empty-value">{children}</p>;
}
