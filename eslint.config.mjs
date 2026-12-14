import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import skipFormatting from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";
import svelteConfig from "./apps/web/svelte.config.js";

export default defineConfig(
  globalIgnores([
    "**/dist/**",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "**/node_modules/**",
    ".scratch/**",
    ".claude/**",
    "apps/web/public/**",
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  svelte.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".svelte"],
      },
    },
    rules: {
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "svelte/no-at-html-tags": "error",
      // TypeScript checks undefined names itself (and knows the globals declared in env.d.ts).
      "no-undef": "off",
    },
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: { parser: tseslint.parser, svelteConfig },
    },
  },
  {
    files: ["scripts/**/*.mjs", "**/*.config.{mjs,js,ts}", "tests/e2e/**/*.ts"],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ["**/*.{mjs,js}"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  skipFormatting,
);
