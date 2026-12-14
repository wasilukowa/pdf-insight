import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// GitHub Pages serwuje aplikację pod https://<user>.github.io/<repo>/,
// więc w buildzie produkcyjnym wszystkie ścieżki muszą zaczynać się od /<repo>/.
const REPO_BASE = "/pdf-insight/";

export default defineConfig(({ command }) => ({
  base: command === "build" ? REPO_BASE : "/",
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "api/**/*.test.ts"],
  },
}));
