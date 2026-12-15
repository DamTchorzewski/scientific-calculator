import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vite";
import { serviceWorker } from "./build/service-worker";
import { PRODUCT_NAME } from "./src/lib/routes";

interface FirebaseHeaders {
  hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] };
}

/**
 * The security headers of the live demo (firebase.json at the repository root, the one source), also sent by
 * `vite preview`, so the e2e tests run under the production CSP. `upgrade-insecure-requests` is dropped locally:
 * the preview is plain http.
 */
function productionHeaders(): Record<string, string> {
  const file = fileURLToPath(new URL("../../firebase.json", import.meta.url));
  const config = JSON.parse(readFileSync(file, "utf8")) as FirebaseHeaders;
  const all = config.hosting.headers.find((h) => h.source === "**")?.headers ?? [];
  return Object.fromEntries(
    all
      .filter((h) => h.key !== "Cache-Control")
      .map((h) => [h.key, h.value.replace(/;\s*upgrade-insecure-requests/, "")]),
  );
}

const rootPackage = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../package.json", import.meta.url)), "utf8"),
) as { version: string };

/** Puts the product name (src/lib/routes.ts, the one place) into index.html. */
function productName(): Plugin {
  return {
    name: "product-name",
    transformIndexHtml: (html) => html.replaceAll("%PRODUCT_NAME%", PRODUCT_NAME),
  };
}

export default defineConfig({
  plugins: [svelte(), serviceWorker(), productName()],
  define: {
    __APP_VERSION__: JSON.stringify(rootPackage.version),
  },
  resolve: {
    alias: {
      // The app uses the engine's source, so `pnpm dev` needs no engine build first.
      "@damreboot/calc-engine": fileURLToPath(
        new URL("../../packages/engine/src/index.ts", import.meta.url),
      ),
      $lib: fileURLToPath(new URL("./src/lib", import.meta.url)),
    },
  },
  build: {
    target: "es2023",
    sourcemap: false,
    // Fonts stay files: the CSP (font-src 'self') blocks data: URLs.
    assetsInlineLimit: 0,
  },
  preview: {
    headers: productionHeaders(),
  },
});
