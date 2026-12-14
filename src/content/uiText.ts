import type { UiText } from "./type";

// Wszystkie teksty interfejsu w jednym miejscu (zasada: treść w danych, nie w JSX).
// Zmiana napisu = zmiana tutaj, bez dotykania komponentów.

export const UI_TEXT: UiText = {
  app: {
    name: "PDF Insight",
    tagline: "Podsumowanie i dane z dokumentu w kilka sekund",
    skipLink: "Przejdź do treści",
    footerLabel: "PDF Insight · zadanie rekrutacyjne ·",
    repoLinkLabel: "kod na GitHubie",
    repoUrl: "https://github.com/wasilukowa/pdf-insight",
  },
  upload: {
    title: "Przeciągnij tutaj plik PDF",
    or: "albo",
    chooseFile: "Wybierz plik z dysku",
    hint: (maxMegabytes) => `Tylko PDF, maksymalnie ${maxMegabytes} MB`,
    aiNotice:
      "Tekst dokumentu (a strony będące skanami – jako obraz) zostanie wysłany do modelu AI Claude (Anthropic) przez Vercel AI Gateway, żeby przygotować podsumowanie. Nie wgrywaj plików z danymi, których nie możesz udostępnić. Wyniki zapisują się tylko w tej przeglądarce.",
  },
  progress: {
    title: (fileName) => `Analizuję „${fileName}”`,
    steps: {
      reading: "Odczyt tekstu z PDF",
      analyzing: "Analiza AI: podsumowanie i dane",
    },
    readingHint: "Tekst odczytuję w Twojej przeglądarce.",
    analyzingHint: (pageCount, scannedPages) =>
      `Dokument ma ${pageCount} str.${scannedPages > 0 ? `, w tym ${scannedPages} skan(y) odczytywane z obrazu` : ""}.`,
    timeHint: (parts) =>
      parts > 1
        ? `To długi dokument – analizuję go w ${parts} częściach jednocześnie. Zwykle trwa to 20–40 sekund.`
        : "Zwykle trwa to 5–20 sekund.",
    partsLabel: "Postęp analizy części dokumentu",
    partsStatus: (partsDone, parts) =>
      partsDone < parts
        ? `Gotowe części: ${partsDone} z ${parts}.`
        : "Wszystkie części gotowe – łączę je w jedno podsumowanie…",
  },
  error: {
    title: "Nie udało się przeanalizować pliku",
    retry: "Spróbuj ponownie",
    reset: "Wybierz inny plik",
  },
  history: {
    title: "Ostatnie analizy",
    clear: "Wyczyść historię",
    empty: "Nie masz jeszcze żadnych analiz. Wgraj pierwszy PDF – wynik zapisze się tutaj.",
    remove: (fileName) => `Usuń z historii: ${fileName}`,
  },
  result: {
    newAnalysis: "Nowa analiza",
    warningsLabel: "Uwagi do analizy",
    missing: "Brak w dokumencie",
    meta: {
      file: "Plik",
      pages: "Strony",
      language: "Język",
      date: "Data dokumentu",
      noDate: "brak w dokumencie",
    },
    summary: { title: "Podsumowanie", keyPoints: "Najważniejsze punkty" },
    amounts: { title: "Kwoty", context: "Czego dotyczy", amount: "Kwota" },
    dates: { title: "Daty", date: "Data", context: "Czego dotyczy" },
    entities: {
      title: "Podmioty i słowa kluczowe",
      organizations: "Organizacje",
      people: "Osoby",
      keywords: "Słowa kluczowe",
    },
    json: {
      title: "Dane JSON",
      copy: "Kopiuj",
      copied: "Skopiowano",
      download: (fileName) => `Pobierz ${fileName}`,
      copiedAnnouncement: "JSON skopiowany do schowka.",
      copyFailed: "Nie udało się skopiować – zaznacz tekst ręcznie.",
      previewLabel: "Podgląd danych JSON",
    },
  },
  documentTypes: {
    faktura: "Faktura",
    umowa: "Umowa",
    oferta: "Oferta",
    raport: "Raport",
    inne: "Inny dokument",
  },
};
