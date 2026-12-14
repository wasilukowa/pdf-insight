import { describe, expect, it } from "vitest";
import { FORM_FIELDS_HEADER, formFieldsText } from "./formFields";

// Kształt jak z pdf.js page.getAnnotations() dla prawdziwego formularza.
const textField = (fieldName: string, alternativeText: string, fieldValue: string) => ({
  subtype: "Widget",
  fieldType: "Tx",
  fieldName,
  alternativeText,
  fieldValue,
  hidden: false,
});

describe("formFieldsText", () => {
  it("turns filled fields into label: value lines", () => {
    const text = formFieldsText([
      textField("imie", "Imię i nazwisko", "Jan Kowalski"),
      textField("kwota", "Kwota do zwrotu", "1 250,00 zł"),
      {
        subtype: "Widget",
        fieldType: "Btn",
        fieldName: "zgoda",
        alternativeText: "Zgoda na przetwarzanie danych",
        fieldValue: "Tak",
        exportValue: "Tak",
        checkBox: true,
      },
      {
        subtype: "Widget",
        fieldType: "Ch",
        fieldName: "waluta",
        alternativeText: "Waluta",
        fieldValue: ["EUR"],
        options: [
          { exportValue: "PLN", displayValue: "złoty" },
          { exportValue: "EUR", displayValue: "euro" },
        ],
      },
    ]);

    expect(text).toBe(
      [
        FORM_FIELDS_HEADER,
        "Imię i nazwisko: Jan Kowalski",
        "Kwota do zwrotu: 1 250,00 zł",
        "Zgoda na przetwarzanie danych: ✓",
        "Waluta: euro",
      ].join("\n"),
    );
  });

  it("skips empty fields, unchecked boxes, hidden fields and plain buttons", () => {
    const text = formFieldsText([
      textField("uwagi", "Uwagi", "   "),
      {
        subtype: "Widget",
        fieldType: "Btn",
        fieldName: "zgoda",
        fieldValue: "Off",
        checkBox: true,
      },
      { ...textField("tajne", "Pole ukryte", "x"), hidden: true },
      { subtype: "Widget", fieldType: "Btn", fieldName: "drukuj", pushButton: true },
      { subtype: "Link", url: "https://example.com" },
    ]);
    expect(text).toBe("");
  });

  it("lists a radio group once and uses the field name when there is no label", () => {
    const radio = (buttonValue: string) => ({
      subtype: "Widget",
      fieldType: "Btn",
      fieldName: "dane.platnosc",
      fieldValue: "Przelew",
      buttonValue,
      radioButton: true,
    });
    expect(formFieldsText([radio("Gotówka"), radio("Przelew"), radio("Przelew")])).toBe(
      `${FORM_FIELDS_HEADER}\nplatnosc: Przelew`,
    );
  });
});
