import { defineConfig } from "tsup";

/** ESM + CommonJS + type declarations, so the engine works in bundlers, Node and older toolchains. */
export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: false,
  target: "es2022",
  treeshake: true,
});
