# PDF Insight

Wgraj plik PDF – w kilka sekund dostaniesz krótkie podsumowanie i uporządkowane dane (JSON) do pobrania.

- **Demo:** https://wasilukowa.github.io/pdf-insight/
- **Backend (API):** `POST https://pdf-insight-api-gamma.vercel.app/api/analyze` (adres główny przekierowuje do demo)

![Zrzut ekranu – wynik analizy umowy testowej](docs/screenshot.jpg)

## Co potrafi

| Funkcja                                        | Status | Gdzie w kodzie                                          |
| ---------------------------------------------- | ------ | ------------------------------------------------------- |
| F-01 Wgrywanie PDF (drag & drop, 10 MB)        | ✅     | `src/components/FileDropzone.tsx`, `lib/fileValidation` |
| F-02 Odczyt tekstu (+ pola formularzy)         | ✅     | `src/lib/pdf.ts`, `pdfText.ts`, `formFields.ts`         |
| F-03 Podsumowanie 3–5 zdań                     | ✅     | `api/_lib/prompt.ts`, `api/_lib/aiSchema.ts`            |
| F-04 Dane zgodne ze schematem                  | ✅     | `src/lib/shared/schema.ts` (Zod, front + backend)       |
| F-05 Widok, podgląd i pobranie JSON            | ✅     | `src/components/result/*`                               |
| F-06 Ładowanie, błąd z ponowieniem, pusty stan | ✅     | `AnalysisProgress`, `ErrorPanel`, `HistoryPanel`        |
| F-07 Publiczne demo na GitHub Pages            | ✅     | `.github/workflows/deploy.yml`                          |
| F-08 Długie dokumenty (podział, postęp)        | ✅     | `api/_lib/chunking.ts`, `merge.ts`, `lib/ndjson.ts`     |
| F-09 Historia analiz (localStorage)            | ✅     | `src/lib/history.ts`                                    |
| F-10 OCR skanów                                | ✅     | `src/lib/scanDetection.ts` → JPEG → model z obrazem     |

## Architektura

```
 Przeglądarka (GitHub Pages)                Vercel Function                Vercel AI Gateway
┌──────────────────────────────┐   POST   ┌──────────────────────────┐    ┌──────────────────┐
│ 1. walidacja pliku (typ, MB) │ ───────► │ CORS · limit żądań/IP     │    │ Claude Haiku 5.5 │
│ 2. pdf.js: tekst stron,      │  tekst + │ walidacja żądania (Zod)   │ ─► │ (Anthropic)      │
│    skany → JPEG              │  skany   │ 2 równoległe wywołania AI │    └──────────────────┘
│ 4. walidacja wyniku (Zod),   │ ◄─────── │ walidacja + 1 ponowienie  │
│    widok, JSON, historia     │   JSON   │ łączenie fragmentów       │
└──────────────────────────────┘          └──────────────────────────┘
```

Przy długim dokumencie backend odsyła postęp na żywo (strumień NDJSON: „gotowe części: 2 z 5”), a na końcu wynik.

- **Frontend** – React 19 + Vite + TypeScript `strict`, bez frameworka UI (własne komponenty i CSS z tokenami w `src/styles/tokens.css`).
- **Backend** – jedna funkcja `api/analyze.ts` na Vercelu (Web API `fetch`), wywołuje model przez [AI SDK](https://ai-sdk.dev) i Vercel AI Gateway.
- **Wspólny kod** – `src/lib/shared/` (schemat Zod i limity) importują i przeglądarka, i backend, więc obie strony walidują dokładnie to samo.

### Najważniejsze decyzje

1. **PDF czytany w przeglądarce, do API idzie tylko tekst.** Plik 10 MB nie zmieściłby się w limicie żądania Vercel Functions (4,5 MB), a tekst umowy to kilkadziesiąt KB. Przy okazji plik nie opuszcza komputera w całości.
2. **Skany przez model z obsługą obrazu zamiast Tesseract.** Strony-skany (np. podpisany aneks) są renderowane do JPEG i wysyłane razem z tekstem. Model czyta je w kontekście całego dokumentu – w umowie testowej poprawnie odczytuje aneks zmieniający abonament. Za skan uznajemy stronę bez tekstu z obrazem albo stronę, na której obrazy zajmują ponad połowę powierzchni, a tekstu jest mniej niż 300 znaków (skan z dopisaną stopką lub pieczątką). Pokrycie liczy `src/lib/scanDetection.ts` z listy operacji rysowania pdf.js. Limit: 4 skany na dokument.
3. **Dwa równoległe wywołania AI.** Przegląd (typ, tytuł, data, podsumowanie, punkty) i szczegóły (podmioty, kwoty, daty, słowa kluczowe) mają osobne, mniejsze schematy. Całość jest ~2× szybsza niż jedno duże wywołanie, a ponowna próba dotyczy tylko błędnej części.
4. **Podsumowanie jako lista zdań.** Model zwraca `summarySentences: string[]`, które łączymy w `summary`. Dzięki temu „3–5 zdań” da się sprawdzić dokładnie – liczenie kropek nie działa w polskich tekstach („sp. z o.o.”, „12.03.2026 r.”).
5. **Walidacja odpowiedzi AI (Zod) w trzech miejscach.**
   - AI SDK (`Output.object`) parsuje odpowiedź schematem Zod podanym modelowi (`api/_lib/aiSchema.ts`) – prosty schemat, bo nie każdy dostawca obsługuje regexy i limity w JSON Schema.
   - Ostrzejsze reguły (ISO 8601, ISO 4217, ISO 639-1, liczba zdań i punktów) sprawdzają `find*Problem` w `api/_lib/merge.ts`. Błędna odpowiedź → **1 ponowna próba** z opisem błędu dla modelu, potem komunikat błędu (502).
   - Złożony wynik przechodzi `analysisResultSchema` (`src/lib/shared/schema.ts`) na backendzie, a ten sam schemat sprawdza go jeszcze raz w przeglądarce przed wyświetleniem.
6. **„Klucz w sekretach” – bez długoterminowego klucza.** Na Vercelu funkcja uwierzytelnia się w AI Gateway tokenem OIDC, który Vercel sam wstrzykuje do środowiska funkcji i rotuje. To ten sam model co sekret po stronie backendu, tylko bez klucza, który mógłby wyciec. Kod obsługuje też klasyczny wariant: zmienna `AI_GATEWAY_API_KEY` dodana w Vercelu jako zmienna typu Sensitive ma pierwszeństwo przed OIDC (tak działa lokalnie, z `.env`).
7. **Zasoby pdf.js w buildzie.** Dekodery JPEG2000 i JBIG2/CCITT (WebAssembly), mapy znaków dla pism azjatyckich, czcionki standardowe i profil CMYK pdf.js doczytuje tylko w razie potrzeby. Plugin w `vite.config.ts` kopiuje je do builda (`/pdfjs/`), a `src/lib/pdf.ts` podaje do nich adresy – bez tego skan z biurowego skanera renderował się jako biała kartka.
8. **Postęp na żywo bez zrywania zgodności.** Gdy aplikacja wyśle `Accept: application/x-ndjson`, backend odpowiada strumieniem zdarzeń (postęp po każdej części, potem wynik albo błąd z kodem, jaki miałby w JSON). Bez tego nagłówka – zwykły JSON, więc karta otwarta przed wdrożeniem dalej działa, a kolejność wdrożenia frontu i backendu nie ma znaczenia. Funkcja może pracować do 300 s (`vercel.json`).
9. **Model:** `anthropic/claude-haiku-5.5` – szybki, tani (ok. 2 grosze za analizę umowy testowej), obsługuje obrazy i structured output. Można zmienić zmienną `AI_MODEL` bez zmian w kodzie.

### Format wyniku

Zgodny z sekcją 04 briefu, z jednym **dodanym** polem `warnings` (brief pozwala dodawać pola). Trafiają tam m.in. informacje o stronach odczytanych z obrazu i o tekście w dokumencie, który próbował wydawać polecenia modelowi.

```jsonc
{
  "document": {
    "fileName": "…",
    "pages": 12,
    "language": "pl",
    "type": "umowa",
    "title": "…",
    "date": "2026-03-12",
  },
  "summary": "…", // 3–5 zdań
  "keyPoints": ["…"], // 3–7
  "entities": { "organizations": ["…"], "people": ["…"] },
  "amounts": [{ "value": 184500, "currency": "PLN", "context": "…" }],
  "dates": [{ "date": "2026-10-12", "context": "…" }],
  "keywords": ["…"],
  "warnings": ["…"],
}
```

## Pułapki GitHub Pages (z briefu)

| Pułapka                          | Rozwiązanie                                                                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base: '/<repo>/'`               | `vite.config.ts`: `base: "/pdf-insight/"` przy buildzie (lokalnie `/`).                                                                                               |
| Routing: HashRouter lub 404.html | Aplikacja ma jeden widok i nie używa routera – stan jest w pamięci, więc odświeżenie zawsze trafia w `/pdf-insight/`. Router, a z nim HashRouter, nie jest potrzebny. |
| Adres API w `VITE_API_URL`       | Ustawiany w kroku build w `.github/workflows/deploy.yml`, typowany w `src/vite-env.d.ts`. To tylko publiczny adres – żaden sekret nie trafia do bundla.               |
| Ścieżka do workera pdf.js        | `import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url"` – Vite dokleja prefiks `/pdf-insight/`. Sprawdzone na demo: worker ładuje się jako osobny wątek.    |
| Cache po wdrożeniu (dodatkowo)   | Pages trzyma stronę w cache ok. 10 min, a wdrożenie usuwa stare pliki JS. Karta otwarta przed wdrożeniem dostaje prośbę o odświeżenie zamiast ogólnego błędu.         |

## Bezpieczeństwo

- **Klucz API nigdy we frontendzie ani w historii Git** – produkcja używa OIDC (sekret zarządzany przez Vercel), lokalny klucz tylko w `.env` (w `.gitignore`). Bundle na Pages zawiera tylko publiczny adres API.
- **CORS** – API odpowiada tylko domenie `https://wasilukowa.github.io` (zmienna `ALLOWED_ORIGINS`). Żądania z innych domen dostają 403.
- **Limit żądań** – 8 analiz na minutę na IP w funkcji (`api/_lib/http.ts`) oraz limit rozmiaru żądania (4,2 MB), liczby stron, znaków i skanów (`src/lib/shared/limits.ts`).
- **Limit kosztów** – projekt ma w AI Gateway budżet 10 USD miesięcznie. Po jego wyczerpaniu bramka zwraca 402, API odpowiada 503 z kodem `budget_exceeded`, a użytkownik widzi komunikat, że nowe analizy są chwilowo wstrzymane (bez przycisku „Spróbuj ponownie”, który i tak by nie pomógł). Obsługa: `api/_lib/aiErrors.ts`.
- **Prompt injection** – treść PDF trafia do modelu w znacznikach `<document>`/`<page>` (z ucieczką tych znaczników w treści). Prompt systemowy mówi wprost, że to dane, nie polecenia. Model ma dodatkowe pole `ignoredInstructions`, a wykryte próby są pokazywane użytkownikowi jako ostrzeżenie. Wynik i tak przechodzi walidację schematem.
- **Bez `dangerouslySetInnerHTML`** – wymuszone regułą ESLint (`no-restricted-syntax`). Cała treść z PDF i AI jest renderowana jako tekst.
- **Informacja dla użytkownika** – pod polem wgrywania jest komunikat, że tekst pliku trafia do modelu AI (Anthropic przez Vercel AI Gateway).

## Uruchomienie lokalne

Wymagania: Node.js 22+.

```bash
npm install
cp .env.example .env     # uzupełnij AI_GATEWAY_API_KEY
npm run dev:api          # backend: http://localhost:3000/api/analyze
npm run dev              # frontend: http://localhost:5173
```

| Zmienna              | Gdzie    | Opis                                                                     |
| -------------------- | -------- | ------------------------------------------------------------------------ |
| `VITE_API_URL`       | frontend | Adres backendu. W CI ustawiany w `.github/workflows/deploy.yml`.         |
| `AI_GATEWAY_API_KEY` | backend  | Tylko lokalnie. Na Vercelu niepotrzebny (OIDC).                          |
| `AI_MODEL`           | backend  | Domyślnie `anthropic/claude-haiku-5.5`.                                  |
| `ALLOWED_ORIGINS`    | backend  | Domeny dla CORS, po przecinku. Domyślnie `https://wasilukowa.github.io`. |

`npm run dev:api` to mały serwer Node (`scripts/dev-api.ts`), który woła ten sam handler co Vercel – nie trzeba instalować Vercel CLI. Można też użyć `vercel dev`.

### Skrypty

| Skrypt              | Co robi                                    |
| ------------------- | ------------------------------------------ |
| `npm run lint`      | ESLint + Prettier (check)                  |
| `npm run typecheck` | TypeScript `strict` dla frontu, API i Vite |
| `npm test`          | testy jednostkowe (Vitest)                 |
| `npm run test:e2e`  | testy E2E w przeglądarce (Playwright)      |
| `npm run build`     | typecheck + build produkcyjny              |

### CI/CD

- **GitHub Actions** (`.github/workflows/deploy.yml`): lint › test › build oraz równolegle testy E2E (Playwright), potem deploy na GitHub Pages przy każdym pushu na `main` – wdrożenie tylko, gdy oba zadania przejdą.
- **Vercel**: integracja z Git wdraża backend przy każdym pushu (build = `npm run typecheck`, konfiguracja w `vercel.json`).

## Testy

**Vitest – 96 testów jednostkowych**, m.in.:

- `src/lib/shared/schema.test.ts` – walidacja schematu wyniku (formaty ISO, null/[], 3–7 punktów, dodatkowe pola) i żądania,
- `api/_lib/merge.test.ts` – porządkowanie odpowiedzi modelu, wykrywanie błędów do ponowienia, łączenie fragmentów,
- `api/_lib/chunking.test.ts` – podział długich dokumentów,
- `api/_lib/prompt.test.ts` – ucieczka znaczników (prompt injection),
- `api/_lib/http.test.ts` – CORS i limit żądań,
- `api/_lib/aiErrors.test.ts`, `src/api/analyzeClient.test.ts` – mapowanie błędów, w tym wyczerpany limit kosztów,
- `src/lib/pdfText.test.ts` – sklejanie tekstu z pdf.js (polskie znaki),
- `src/lib/scanDetection.test.ts` – wykrywanie skanów (pokrycie strony obrazem),
- `src/lib/formFields.test.ts` – wartości pól formularzy PDF,
- `src/lib/ndjson.test.ts`, `api/_lib/analyzeHandler.test.ts`, `api/_lib/analyzeDocument.test.ts` – strumień postępu (z podstawionym modelem AI),
- `src/lib/history.test.ts`, `src/lib/fileValidation.test.ts`, `src/lib/format.test.ts`.

**Playwright – testy E2E** (`e2e/analysis.spec.ts`) w prawdziwej przeglądarce, na desktopie i na ekranie 360 px. Backend z AI jest podstawiony (`page.route`), więc testy nie zużywają tokenów:

- wgranie PDF → podsumowanie i dane → pobrany JSON przechodzi `analysisResultSchema` (Definition of Done), brak poziomego przewijania,
- historia po odświeżeniu strony, błąd z ponowieniem, wyczerpany limit kosztów bez ponowienia, odrzucenie pliku, który nie jest PDF,
- obsługa samą klawiaturą (link „Przejdź do treści”, przycisk wyboru pliku, Enter).

## Struktura

```
api/
  analyze.ts            endpoint POST /api/analyze (Vercel Function)
  _lib/                 logika backendu (pliki z _ nie są osobnymi funkcjami)
src/
  components/           UI – małe komponenty, wynik w components/result/
  contracts/            typy propsów i stanu analizy
  content/              wszystkie teksty interfejsu (uiText.ts) i ich typ
  hooks/useAnalysis.ts  przepływ: odczyt → analiza → wynik/błąd
  api/analyzeClient.ts  klient backendu
  lib/                  pdf.js, historia, formatowanie, pobieranie/kopiowanie JSON
  lib/shared/           schemat Zod i limity wspólne z backendem
  utility/              type guardy i walidatory ISO (wspólne z backendem)
  styles/               tokeny (zmienne CSS) i style
e2e/                    testy E2E (Playwright) i syntetyczny PDF testowy
scripts/dev-api.ts      lokalny serwer backendu
```

Zasady: logika poza komponentami, typy w `contracts/` (typy wyniku wynikają ze schematu Zod – jedno źródło prawdy dla frontu i backendu), teksty w `content/`, kolory tylko jako zmienne w `styles/tokens.css`, warunkowe klasy przez `cn()`.

## Znane ograniczenia

- **Skany:** maksymalnie 4 strony-skany na dokument (limit rozmiaru żądania). Kolejne są pomijane z ostrzeżeniem. Odczyt z obrazu może mylić się w liczbach, zwłaszcza w piśmie odręcznym – UI o tym ostrzega.
- **Długość:** do 500 stron i 400 000 znaków. Długie dokumenty są dzielone na maks. 10 części analizowanych równolegle; ~100 stron trwa 20–40 s (postęp widać na bieżąco), limit funkcji to 300 s.
- **Limit żądań** działa w pamięci instancji funkcji. Przy wielu równoległych instancjach jest „miękki”. Twardy limit globalny daje reguła rate limit w Vercel Firewall (płatna od liczby zapytań) albo Redis – w demo nie jest włączony; koszty i tak ogranicza budżet AI Gateway.
- **Układ strony:** tekst jest czytany wiersz po wierszu, więc dokumenty w kolumnach i złożone tabele mogą stracić część kontekstu. Formularze XFA (część formularzy urzędowych) nie są obsługiwane – zwykłe pola formularza tak.
- **Bardzo krótkie dokumenty:** schemat wymaga 3–7 kluczowych punktów, więc PDF z jednym zdaniem może skończyć się błędem walidacji.
- **Kwoty i daty:** model wypisuje najważniejsze (do 15 każdego rodzaju), nie wszystkie pozycje np. długiego cennika.
- **Język interfejsu:** polski. Wartości w wyniku są w języku dokumentu.
- **Prywatność:** tekst dokumentu trafia do zewnętrznego modelu AI. Historia zapisuje się tylko w `localStorage` tej przeglądarki.

## Praca z AI

Opis narzędzi, kluczowych promptów i pomyłek AI: [AI_LOG.md](AI_LOG.md).
