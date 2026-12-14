import { defineConfig, devices } from "@playwright/test";

// Testy E2E (`npm run test:e2e`): prawdziwa przeglądarka klika zbudowaną aplikację,
// tak jak osoba z zewnątrz z Definition of Done. Backend z AI podstawiamy w testach
// (page.route), więc testy nie zużywają tokenów i nie potrzebują żadnego klucza.

const PORT = 4174;
/** Aplikacja i „API” na tym samym adresie – żądania do API przechwytuje Playwright. */
const ORIGIN = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: {
    baseURL: `${ORIGIN}/pdf-insight/`,
    locale: "pl-PL",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Brief: responsywność od 360 px.
    {
      name: "mobile-360",
      use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 740 } },
    },
  ],
  webServer: {
    // Osobny folder builda, żeby nie nadpisać dist/ wdrażanego na GitHub Pages.
    command: `vite build --outDir dist-e2e && vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `${ORIGIN}/pdf-insight/`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_API_URL: ORIGIN },
  },
});
