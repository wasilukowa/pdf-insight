import { isRecord } from "../utility";

// Wypełnione formularze PDF: wartości wpisane w pola (imię, kwota, zaznaczone zgody)
// nie należą do tekstu strony – pdf.js zwraca je osobno jako adnotacje typu Widget.
// Zamieniamy je na zwykłe linie tekstu „Etykieta: wartość”, które trafiają do analizy.

/** Nagłówek po angielsku, jak reszta poleceń dla modelu (prompt.ts). */
export const FORM_FIELDS_HEADER = "Form fields:";

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Etykieta pola: opis dla użytkownika (TU), a gdy go brak – nazwa techniczna pola. */
function fieldLabel(annotation: Record<string, unknown>): string {
  const description = text(annotation.alternativeText);
  if (description !== "") return description;
  const name = text(annotation.fieldName);
  return name.split(".").at(-1) ?? name;
}

/** Wybrane pozycje listy – pokazujemy tekst widoczny dla użytkownika, nie wartość techniczną. */
function choiceValue(annotation: Record<string, unknown>): string {
  const selected = Array.isArray(annotation.fieldValue)
    ? annotation.fieldValue.map(text)
    : [text(annotation.fieldValue)];
  const options = Array.isArray(annotation.options) ? annotation.options.filter(isRecord) : [];
  return selected
    .filter((value) => value !== "")
    .map((value) => {
      const option = options.find((candidate) => text(candidate.exportValue) === value);
      return text(option?.displayValue) || value;
    })
    .join(", ");
}

function buttonValue(annotation: Record<string, unknown>): string {
  const value = text(annotation.fieldValue);
  if (value === "" || value === "Off") return "";
  if (annotation.checkBox === true) {
    const exportValue = text(annotation.exportValue);
    return exportValue === "" || exportValue === value ? "✓" : "";
  }
  if (annotation.radioButton === true) {
    return text(annotation.buttonValue) === value ? value : "";
  }
  return ""; // zwykły przycisk (np. „Drukuj”) nie ma wartości
}

function fieldValue(annotation: Record<string, unknown>): string {
  switch (annotation.fieldType) {
    case "Tx":
      return text(annotation.fieldValue);
    case "Ch":
      return choiceValue(annotation);
    case "Btn":
      return buttonValue(annotation);
    default:
      return "";
  }
}

/** Wypełnione pola formularza ze strony jako tekst; pusty, gdy strona nie ma wypełnionych pól. */
export function formFieldsText(annotations: readonly unknown[]): string {
  const lines = new Set<string>(); // pole z kilkoma widżetami (np. grupa radio) – raz
  for (const annotation of annotations) {
    if (!isRecord(annotation) || annotation.subtype !== "Widget" || annotation.hidden === true) {
      continue;
    }
    const value = fieldValue(annotation);
    if (value === "") continue;
    const label = fieldLabel(annotation);
    lines.add(label === "" ? value : `${label}: ${value}`);
  }
  return lines.size === 0 ? "" : [FORM_FIELDS_HEADER, ...lines].join("\n");
}
