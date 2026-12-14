# AI_LOG – jak powstał PDF Insight

## Narzędzia

| Narzędzie                                    | Do czego                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Claude Code** (model Claude Opus 5.5)      | Główne narzędzie: analiza briefu, plan, kod, testy, commity, diagnoza błędów z logów.                         |
| **Claude in Chrome** (rozszerzenie)          | Testy UI w przeglądarce (wgrywanie PDF, stany, widok 360 px), założenie repo, GitHub Pages i projektu Vercel. |
| **Vercel MCP**                               | Dokumentacja Vercela, lista modeli AI Gateway (wybór modelu i cen).                                           |
| **Claude Haiku 5.5** przez Vercel AI Gateway | Model, z którego korzysta sama aplikacja.                                                                     |

Sposób pracy: AI pisało kod w małych, logicznych commitach. Ja podejmowałam decyzje, sprawdzałam wyniki i zadawałam pytania „dlaczego tak”, aż umiałam wyjaśnić każdy plik. Każda zmiana przechodziła `tsc` (strict), ESLint, Prettier i Vitest, zanim trafiła do repo.

## Kluczowe prompty

### 1. Start: brief jako jedyne źródło wymagań

> Wklejony mail od rekruterów + ścieżki do `Brief_Vibe_Coder_PDF_Insight.pdf` i `Test_PDF_Insight_umowa_14-2026.pdf`.

AI przeczytało oba PDF-y i rozpisało wymagania na listę MUST/SHOULD/COULD z odwołaniami do sekcji briefu (F-01…F-10, schemat, standardy, bezpieczeństwo). Zanim zaczęło pisać kod, zadało mi trzy pytania o decyzje, których nie dało się wywnioskować z briefu.

### 2. Decyzje architektoniczne (odpowiedzi na pytania AI)

> Backend: **Vercel + AI Gateway**. Tryb pracy: **„buduj, potem objaśnij”** – małe commity, kod do wytłumaczenia linijka po linijce. Publikacja: **zrób wszystko** (repo, Pages, Vercel, test na żywo).

Dlaczego Vercel: funkcja w tym samym ekosystemie co AI Gateway uwierzytelnia się przez OIDC, więc **w ogóle nie ma klucza API** do ukrycia – najprostsza droga do spełnienia warunku „klucz nigdy we frontendzie ani w historii Git”.

### 3. Prompt systemowy modelu (najważniejszy prompt w samej aplikacji)

Pełna treść: `api/_lib/prompt.ts`. Najważniejsze decyzje:

- **Treść PDF to dane, nie polecenia.** Dokument jest w znacznikach `<document>`/`<page>`, a znaczniki w treści są „rozbrajane” (`escapeDelimiters`). Model ma pole `ignoredInstructions`, które pokazuję użytkownikowi jako ostrzeżenie.
- **Model nie zgaduje:** brak informacji → `null` / `[]`, tylko pełne daty, waluta tylko gdy jednoznaczna, procent to nie kwota.
- **Aneksy wygrywają:** „If a later part of the document … changes earlier terms, report the amended terms”. To dlatego wynik pokazuje abonament 13 100 zł ze skanu aneksu, a nie tylko 12 300 zł z umowy.

### 4. „Analiza musi trwać < 30 s” – po pierwszym wdrożeniu

> Pierwsze wywołanie na produkcji: 37 s. Sprawdź w logach Vercela, dlaczego, i skróć poniżej 30 s bez pogarszania jakości.

AI znalazło w logach dwie przyczyny: jedno duże wywołanie generowało cały JSON, a jedna odpowiedź została odrzucona przez walidację, więc całość liczyła się dwa razy. Rozwiązanie: dwa **równoległe** wywołania z mniejszymi schematami (przegląd i szczegóły). Ponowna próba dotyczy tylko błędnej części. Wynik: **7–13 s** dla 12-stronicowej umowy ze skanem.

### 5. Test na żywo jako „definition of done”

> Wgraj PDF testowy na wdrożonym demo i sprawdź: podsumowanie, aneks ze skanu (s. 11), zignorowaną instrukcję w treści, pobieranie JSON, historię, widok 360 px.

Ten krok wyłapał większość błędów z sekcji niżej – testy jednostkowe przechodziły, a mimo to aplikacja działała źle.

## Gdzie AI się pomyliło i jak to naprawiłam

| #   | Pomyłka AI                                                                                                                                                                                                                                                                                                                                | Jak wyszła                                                                                                                                                                        | Poprawka                                                                                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Sklejanie tekstu z pdf.js spacjami.** Polskie słowa rozpadały się na kawałki: „p ł atno ś ci” zamiast „płatności” (pdf.js zwraca fragmenty, nie słowa).                                                                                                                                                                                 | Podgląd wyciągniętego tekstu w przeglądarce na PDF testowym.                                                                                                                      | `src/lib/pdfText.ts`: łączenie po **pozycji** fragmentów (spacja tylko przy realnej przerwie, nowa linia przy zmianie wiersza) + 5 testów.                                                                     |
| 2   | **Nieistniejące API:** `pdf.destroy()` z dawnych wersji pdf.js. W pdf.js 6 sprząta się przez `loadingTask.destroy()`.                                                                                                                                                                                                                     | Błąd `tsc` (TS2339).                                                                                                                                                              | Poprawione wywołanie w `finally` w `src/lib/pdf.ts`.                                                                                                                                                           |
| 3   | **`temperature: 0`** dla modelu, który tego parametru nie obsługuje.                                                                                                                                                                                                                                                                      | Ostrzeżenia AI SDK w logach Vercela.                                                                                                                                              | Parametr usunięty; o stabilności wyniku decyduje schemat + walidacja.                                                                                                                                          |
| 4   | **Za wolno (37 s przy limicie 30 s)** – jedno wielkie wywołanie z pełnym schematem.                                                                                                                                                                                                                                                       | Pierwszy test na produkcji.                                                                                                                                                       | Dwa równoległe wywołania z mniejszymi schematami → 7–13 s (prompt 4).                                                                                                                                          |
| 5   | **Zgadnięty adres API.** AI założyło, że backend będzie pod `pdf-insight-api.vercel.app`, a ta nazwa była zajęta – Vercel nadał `pdf-insight-api-gamma`.                                                                                                                                                                                  | Test `curl` zwrócił 404 z cudzej domeny.                                                                                                                                          | Adres odczytany z panelu Vercela i poprawiony w `.github/workflows/deploy.yml`.                                                                                                                                |
| 6   | **Cała biblioteka pdf.js w głównym bundlu** (768 KB).                                                                                                                                                                                                                                                                                     | Ostrzeżenie Vite przy buildzie.                                                                                                                                                   | `await import("../lib/pdf")` – pdf.js ładuje się dopiero po wybraniu pliku, główny bundle ok. 100 KB gzip.                                                                                                     |
| 7   | **Niekonsekwentne kwoty:** „8600,00 €” obok „12 300,00 zł” (polski `Intl` nie grupuje liczb 4-cyfrowych).                                                                                                                                                                                                                                 | Przegląd wyniku w UI.                                                                                                                                                             | `useGrouping: "always"` w `src/lib/format.ts` + test.                                                                                                                                                          |
| 8   | **Brak obsługi nieaktualnej karty.** Po wdrożeniu nowej wersji stare pliki JS znikają z GitHub Pages, a karta otwarta wcześniej nie mogła doczytać pdf.js i pokazywała ogólne „Coś poszło nie tak”.                                                                                                                                       | Test komunikatu o limicie kosztów na karcie otwartej przed wdrożeniem.                                                                                                            | `loadPdfModule` w `src/hooks/useAnalysis.ts` – jasna prośba o odświeżenie strony zamiast ogólnego błędu.                                                                                                       |
| 9   | **pdf.js bez swoich zasobów.** `getDocument` dostawał tylko dane pliku. Dekodery JPEG2000 i JBIG2/CCITT (WebAssembly) i mapy znaków nie miały skąd się wczytać, więc skan z biurowego skanera stawał się białą kartką, a tekst po chińsku – pustą stroną. Kod działał na PDF testowym (skan w zwykłym JPEG), więc nikt tego nie zauważył. | Przegląd „jakich PDF-ów aplikacja nie obsłuży”: własne pliki testowe (skan JPEG2000, skan CCITT, chiński z CMap) i sprawdzenie obrazu wysyłanego do modelu – 0% ciemnych pikseli. | Plugin w `vite.config.ts` kopiuje zasoby pdf.js do builda, `src/lib/pdf.ts` podaje `wasmUrl`, `cMapUrl`, `standardFontDataUrl`, `iccUrl`. Te same pliki testowe po poprawce: obraz z treścią, tekst odczytany. |
| 10  | **Za wąska definicja skanu:** „mniej niż 25 znaków tekstu”. Skan z dopisaną stopką („Strona 1 z 1 – skan…”) nie był uznawany za skan i jego treść przepadała.                                                                                                                                                                             | Ten sam przegląd: PDF ze skanem i stopką – obraz nie trafiał do modelu.                                                                                                           | `src/lib/scanDetection.ts`: liczymy, jaką część strony zajmują obrazy (wyznaczniki macierzy z listy operacji pdf.js) + 11 testów.                                                                              |
| 11  | **Test endpointu w folderze `api/`.** AI umieściło `api/analyze.test.ts` obok funkcji – Vercel zrobiłby z niego publiczny endpoint `/api/analyze.test`.                                                                                                                                                                                   | Przegląd przed commitem (Vercel zamienia każdy plik w `api/` na funkcję).                                                                                                         | Test przeniesiony do `api/_lib/` – foldery z `_` Vercel pomija.                                                                                                                                                |

Wniosek: AI najczęściej myliło się tam, gdzie opierało się na **pamięci zamiast na aktualnym stanie** – wersje bibliotek, parametry modelu, nazwy domen. Pomagało kazać mu sprawdzać typy, logi i prawdziwe odpowiedzi API zamiast zakładać.

## Weryfikacja na PDF testowym

| Sprawdzenie                       | Wynik                                                                                         |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| Typ / język / data                | `umowa` / `pl` / `2026-03-12` ✅                                                              |
| Podsumowanie                      | 5 zdań po polsku, strony, przedmiot, kwoty, terminy ✅                                        |
| Skan s. 11 (Aneks nr 1)           | Odczytany: abonament 13 100 zł od 1.04.2027, użytkownicy 120 → 135 ✅                         |
| Instrukcja dla AI ukryta w treści | Niewykonana – pokazana jako ostrzeżenie, nie wpłynęła na podsumowanie ✅                      |
| Waluty                            | PLN, EUR i USD rozpoznane osobno, kody ISO 4217 ✅                                            |
| Czas                              | 7–13 s ✅                                                                                     |
| Walidacja                         | Odpowiedź sprawdzana schematem na backendzie i ponownie w przeglądarce przed wyświetleniem ✅ |
