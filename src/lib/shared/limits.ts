// Limity wspólne dla przeglądarki i backendu – jedna prawda w jednym miejscu.

/** Maksymalny rozmiar wgrywanego pliku (F-01). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Maksymalna liczba stron dokumentu, którą przyjmujemy. */
export const MAX_PAGES = 500;

/** Łączna liczba znaków tekstu wysyłana do analizy (~150–200 stron gęstego tekstu). */
export const MAX_TOTAL_TEXT_CHARS = 400_000;

/** Strona z mniejszą liczbą znaków i z jakimkolwiek obrazem uznawana jest za skan. */
export const SCANNED_PAGE_MIN_CHARS = 25;

/**
 * Skan z dopisanym tekstem (stopka, numer strony, pieczątka): obraz zajmuje co najmniej
 * połowę strony, a tekstu jest mniej niż kilka linijek – wtedy też czytamy obraz.
 */
export const SCAN_IMAGE_MIN_COVERAGE = 0.5;
export const SCAN_MAX_TEXT_CHARS = 300;

/** Ile zeskanowanych stron wysyłamy do modelu jako obrazy (OCR przez model z obsługą obrazu). */
export const MAX_SCANNED_PAGE_IMAGES = 4;

/** Limit pojedynczego obrazu strony po zakodowaniu base64 (~1 MB danych). */
export const MAX_IMAGE_BASE64_CHARS = 1_400_000;

/** Limit całego żądania – Vercel Functions przyjmują maks. 4,5 MB. */
export const MAX_REQUEST_BYTES = 4_200_000;

/** Docelowa wielkość fragmentu przy dzieleniu długich dokumentów (F-08). */
export const CHUNK_TARGET_CHARS = 40_000;

/** Ile fragmentów analizujemy równolegle – górna granica czasu i kosztu. */
export const MAX_CHUNKS = 10;
