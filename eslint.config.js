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
      "scripts/witness-eye/stage-evidence.mjs",
      "scripts/witness-eye/kids-word-check.mjs",
      "scripts/witness-eye/responsive-evidence.mjs",
      "scripts/witness-eye/scene-angles-evidence.mjs",
      "scripts/witness-eye/journey-evidence.mjs",
      "scripts/witness-eye/trace-closing.mjs",
      "scripts/witness-eye/verify-processed.mjs",
      "scripts/witness-eye/audit-assets.mjs",
      "scripts/witness-eye/probe-scene.mjs",
      "scripts/witness-eye/reshoot.mjs",
      "scripts/witness-eye/runtime-evidence.mjs",
      "scripts/witness-eye/webgl-test.mjs",
      "scripts/witness-eye/hardware-performance-evidence.mjs",
      "scripts/witness-eye/dispose-transitions-evidence.mjs",
      "scripts/witness-eye/accessibility-evidence.mjs",
      "scripts/witness-eye/first-frame-payload-evidence.mjs",
      "scripts/witness-eye/living-world-load-probe.mjs",
      "scripts/witness-eye/kaaba-inspect.mjs",
      "scripts/witness-eye/_kaaba-derived-shots.mjs",
      "scripts/witness-eye/kaaba-in-world-evidence.mjs",
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },
);
