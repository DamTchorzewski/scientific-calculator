import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/** Files the service worker does not keep: itself, crawler files, the pages that are only for hosting. */
const SKIP = /^(sw\.js|robots\.txt)$/;

function listFiles(dir: string, root = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, root);
    return [path.relative(root, full).replaceAll("\\", "/")];
  });
}

/**
 * Writes `dist/sw.js` after the build: it precaches every file of the build (the app works offline after the first
 * visit) and its cache name is a hash of their contents, so a new build is a new worker. ADR 0009.
 */
export function serviceWorker(): Plugin {
  let outDir = "dist";
  return {
    name: "calculator-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outDir)
        .filter((f) => !SKIP.test(f))
        .sort();
      const hash = createHash("sha256");
      for (const f of files) hash.update(f).update(readFileSync(path.join(outDir, f)));
      const version = hash.digest("hex").slice(0, 12);
      const urls = ["/", ...files.filter((f) => f !== "index.html").map((f) => `/${f}`)];
      const source = readFileSync(new URL("./sw-template.js", import.meta.url), "utf8")
        .replace("__VERSION__", version)
        .replace("__URLS__", JSON.stringify(urls));
      writeFileSync(path.join(outDir, "sw.js"), source);
    },
  };
}
