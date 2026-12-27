import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

/**
 * Real lint (Phase 1 hardening): ESLint flat config.
 * - @eslint/js recommended + typescript-eslint recommended (non-type-checked,
 *   fast enough for CI; `npm run typecheck` covers types).
 * - Next.js core-web-vitals rules for the web app (react-hooks, next/link…).
 * Run: npm run lint  (zero warnings allowed).
 */
export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "**/node_modules/**",
      "apps/web/.next/**",
      "coverage/**",
      "apps/web/next-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [...nextCoreWebVitals],
    settings: { next: { rootDir: "apps/web/" } },
  },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      // Unused vars are errors, but allow deliberate `_`-prefixed placeholders.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
);
