import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { analysisResultSchema } from "../src/lib/shared/schema";
import { RESULT } from "./fixtures/result";

// Definition of Done z briefu: osoba z zewnątrz otwiera demo i bez instrukcji
// wgrywa własny PDF, widzi podsumowanie i dane, pobiera JSON zgodny ze schematem.

const PDF = fileURLToPath(new URL("./fixtures/umowa-testowa.pdf", import.meta.url));
const NDJSON = "application/x-ndjson; charset=utf-8";

const ndjson = (...events: unknown[]) =>
  events.map((event) => `${JSON.stringify(event)}\n`).join("");

const SUCCESS_STREAM = ndjson(
  { type: "progress", partsDone: 0, parts: 1 },
  { type: "progress", partsDone: 1, parts: 1 },
  { type: "result", result: RESULT },
);

/** Podstawia backend: każde kolejne żądanie dostaje kolejną odpowiedź z listy. */
async function mockApi(
  page: Page,
  ...responses: { status: number; body: string; contentType?: string }[]
) {
  const requests: unknown[] = [];
  await page.route("**/api/analyze", async (route) => {
    requests.push(route.request().postDataJSON());
    const response = responses[Math.min(requests.length, responses.length) - 1];
    if (!response) throw new Error("No mocked response");
    await route.fulfill({
      status: response.status,
      contentType: response.contentType ?? "application/json; charset=utf-8",
      body: response.body,
    });
  });
  return requests;
}

const fileInput = (page: Page) => page.locator('input[type="file"]');

test("uploads a PDF, shows the result and downloads JSON that matches the schema", async ({
  page,
}) => {
  const requests = await mockApi(page, { status: 200, body: SUCCESS_STREAM, contentType: NDJSON });
  await page.goto("./");

  // Informacja, że plik trafia do API AI – widoczna przed wgraniem.
  await expect(page.getByText(/zostanie wysłany do modelu AI/)).toBeVisible();
  await fileInput(page).setInputFiles(PDF);

  await expect(page.getByRole("heading", { name: "Podsumowanie" })).toBeVisible();
  await expect(page.getByText(RESULT.summary, { exact: true })).toBeVisible();
  await expect(page.getByText("wynagrodzenie netto", { exact: true })).toBeVisible();

  // Do backendu idzie tekst odczytany z PDF w przeglądarce (F-02).
  const sent = JSON.stringify(requests[0]);
  expect(sent).toContain("Wynagrodzenie wynosi 12 500,00 zl netto");

  // Brief: responsywność od 360 px – nic nie wystaje poza ekran.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz umowa-testowa.insight.json" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("umowa-testowa.insight.json");
  const downloaded: unknown = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(analysisResultSchema.safeParse(downloaded).success).toBe(true);
  expect(downloaded).toEqual(RESULT);
});

test("keeps the result in the local history after a reload", async ({ page }) => {
  await mockApi(page, { status: 200, body: SUCCESS_STREAM, contentType: NDJSON });
  await page.goto("./");
  await fileInput(page).setInputFiles(PDF);
  await expect(page.getByText(RESULT.summary, { exact: true })).toBeVisible();

  await page.reload();
  const entry = page.getByRole("button", { name: /Umowa testowa nr 1\/2026/ });
  await expect(entry).toBeVisible();
  await entry.click();
  await expect(page.getByText(RESULT.summary, { exact: true })).toBeVisible();
});

test("shows an error with a retry button and succeeds on retry", async ({ page }) => {
  const requests = await mockApi(
    page,
    { status: 502, body: JSON.stringify({ error: "Usługa AI jest chwilowo niedostępna." }) },
    { status: 200, body: SUCCESS_STREAM, contentType: NDJSON },
  );
  await page.goto("./");
  await fileInput(page).setInputFiles(PDF);

  await expect(page.getByText("Usługa AI jest chwilowo niedostępna.")).toBeVisible();
  await page.getByRole("button", { name: "Spróbuj ponownie" }).click();

  await expect(page.getByText(RESULT.summary, { exact: true })).toBeVisible();
  expect(requests).toHaveLength(2);
});

test("explains a used-up AI budget and does not offer a retry", async ({ page }) => {
  await mockApi(page, {
    status: 200,
    contentType: NDJSON,
    body: ndjson({
      type: "error",
      status: 503,
      error: "Wyczerpał się miesięczny limit kosztów AI ustawiony dla tego demo.",
      code: "budget_exceeded",
    }),
  });
  await page.goto("./");
  await fileInput(page).setInputFiles(PDF);

  await expect(page.getByText(/Wyczerpał się miesięczny limit/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Spróbuj ponownie" })).toHaveCount(0);
});

test("rejects a file that is not a PDF without calling the API", async ({ page }) => {
  const requests = await mockApi(page, { status: 200, body: SUCCESS_STREAM, contentType: NDJSON });
  await page.goto("./");
  await fileInput(page).setInputFiles({
    name: "notatka.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("to nie jest PDF"),
  });

  await expect(
    page.getByText("To nie jest plik PDF. Wybierz plik z rozszerzeniem .pdf."),
  ).toBeVisible();
  expect(requests).toHaveLength(0);
});

test("can be used with the keyboard only", async ({ page }) => {
  await mockApi(page, { status: 200, body: SUCCESS_STREAM, contentType: NDJSON });
  await page.goto("./");

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Przejdź do treści" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Wybierz plik z dysku" })).toBeFocused();

  const chooserPromise = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  await (await chooserPromise).setFiles(PDF);

  await expect(page.getByText(RESULT.summary, { exact: true })).toBeVisible();
});
