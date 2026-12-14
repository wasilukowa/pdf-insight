/** Jednolity zapis braku danych – model nie zgaduje, więc puste listy są normalne. */
export function EmptyValue({ children = "Brak w dokumencie" }: { children?: string }) {
  return <p className="empty-value">{children}</p>;
}
