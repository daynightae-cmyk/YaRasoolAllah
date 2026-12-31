import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Incremental lint baseline.
 *
 * Scope is intentionally narrow (server, API bridge, shared contracts and
 * scripts) so the gate can pass today without a repository-wide formatting
 * rewrite. Client code is covered by TypeScript (`npm run check`) and is
 * enrolled file-by-file as it is touched.
 */
export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "build/**",
      "coverage/**",
      "artifacts/**",
      "client/public/**",
      "docs/**",
      "**/*.min.js",
      // Throwaway screenshot/scroll helpers. They run browser code inside
      // Playwright `page.evaluate` callbacks, so static `no-undef` cannot see
      // the browser globals. They are never part of the shipped app.
      "scripts/**/*.tmp.mjs",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,mjs,js}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-require-imports": "off",
      "no-console": "off",
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    // The client carries a legacy unused-symbol backlog (342 warnings at the
    // time this gate was introduced). `tsc` remains the type authority; the
    // unused-vars rule is enrolled here incrementally rather than failing the
    // whole repository on day one.
    files: ["client/src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    // Playwright parity helpers hand callbacks to `page.evaluate`, where
    // `document`/`window` are real browser globals even though the file runs
    // in Node. Enrolling the browser globals here keeps the rest of each
    // script - including its Node wiring - under the normal lint gate.
    files: [
      "scripts/capture-kids-parity.mjs",
      "scripts/capture-hadith-parity.mjs",
      "scripts/verify-kids-interactions.mjs",
      "scripts/seerah-universe-tour.mjs",
      "scripts/seerah-universe-bench.mjs",
      "scripts/witness-eye/**/*.mjs",
      "scripts/mihrab-visual-compare.mjs",
      "scripts/mihrab-audit.mjs",
      "scripts/mihrab-3d-plates.mjs",
      "scripts/verify-arrival-spa.mjs",
      "scripts/verify-splash-timing.mjs",
      "scripts/capture.mjs",
      "scripts/capture-splash.mjs",
      "scripts/crawl-full.mjs",
      "scripts/evidence2.mjs",
      "scripts/evidence3.mjs",
      "scripts/evidence4.mjs",
      "scripts/verify5.mjs",
      "scripts/visual-review.mjs",
      "scripts/noorcheck.mjs",
      "scripts/build_images.mjs",
      "scripts/tmp-access-probe.mjs",
      "scripts/tmp-access-probe2.mjs",
      "scripts/tmp-aws-recheck.mjs",
      "scripts/tmp-patch-h1.mjs",
      "scripts/tmp-world-debug.mjs",
      "scripts/tmp-world-debug2.mjs",
      "scripts/tmp-world-h1.mjs",
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
);
