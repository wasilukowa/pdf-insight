import { createReadStream, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { createRequire } from "node:module";
import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";

// GitHub Pages serwuje aplikację pod https://<user>.github.io/<repo>/,
// więc w buildzie produkcyjnym wszystkie ścieżki muszą zaczynać się od /<repo>/.
const REPO_BASE = "/pdf-insight/";

/** Pod tym adresem (względem base) leżą zasoby pdf.js – patrz src/lib/pdf.ts. */
const PDFJS_ASSETS_PATH = "pdfjs";

/**
 * Foldery z paczki pdfjs-dist, które pdf.js doczytuje tylko wtedy, gdy PDF ich wymaga:
 * - wasm: dekodery obrazów JPEG2000 i JBIG2/CCITT (typowe w skanach z biurowych skanerów),
 * - cmaps: mapy znaków dla pism chińskiego, japońskiego i koreańskiego,
 * - standard_fonts: czcionki standardowe niewbudowane w PDF (wygląd renderowanej strony),
 * - iccs: profil kolorów CMYK.
 * Bez nich skan JPEG2000 renderuje się jako pusta biała kartka.
 */
const PDFJS_ASSET_DIRS = ["wasm", "cmaps", "standard_fonts", "iccs"];

const MIME_TYPES: Record<string, string> = {
  ".wasm": "application/wasm",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
};

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path).map((file) => join(name, file)) : [name];
  });
}

/** Kopiuje zasoby pdf.js do builda, a w trybie dev serwuje je prosto z node_modules. */
function pdfjsAssets(): Plugin {
  const pdfjsRoot = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));

  return {
    name: "pdfjs-assets",
    configureServer(server) {
      server.middlewares.use(`/${PDFJS_ASSETS_PATH}/`, (req, res, next) => {
        const relative = normalize(decodeURIComponent((req.url ?? "").split("?")[0] ?? ""));
        const [dir] = relative.replace(/^[/\\]+/, "").split(sep);
        const file = join(pdfjsRoot, relative);
        const isAllowed =
          dir !== undefined &&
          PDFJS_ASSET_DIRS.includes(dir) &&
          file.startsWith(pdfjsRoot + sep) &&
          statSync(file, { throwIfNoEntry: false })?.isFile() === true;
        if (!isAllowed) {
          next();
          return;
        }
        const extension = file.slice(file.lastIndexOf("."));
        res.setHeader("Content-Type", MIME_TYPES[extension] ?? "application/octet-stream");
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const dir of PDFJS_ASSET_DIRS) {
        for (const file of listFiles(join(pdfjsRoot, dir))) {
          this.emitFile({
            type: "asset",
            fileName: `${PDFJS_ASSETS_PATH}/${dir}/${file.split(sep).join("/")}`,
            source: readFileSync(join(pdfjsRoot, dir, file)),
          });
        }
      }
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  // "vite preview" pokazuje gotowy build, więc musi używać tego samego prefiksu co Pages.
  base: command === "build" || isPreview === true ? REPO_BASE : "/",
  plugins: [react(), pdfjsAssets()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "api/**/*.test.ts"],
  },
}));
