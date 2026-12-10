# Zod 4 and Dependency Final Status

**Date:** 2026-12-10
**Worktree:** `feat/supabase-postgres`
**Status:** **PASS** — implemented, type-checked, tested, built, and audited.

---

## 1. Resolved versions (actual `npm ls`, not ranges)

| Package | Resolved | Notes |
|---|---|---|
| `zod` | `4.6.7` | Major upgrade from `^3.24.2` |
| `drizzle-zod` | `0.7.0` | Compatible with Zod 4 in this codebase |
| `drizzle-orm` | `0.45.3` | Unchanged major line |
| `pg` | `8.23.1` | Replaces the Neon HTTP driver |
| `ws` | `8.23.2` | Resolved through the `^8.23.1` range |
| `cross-spawn` | `7.1.2` | Updated through the dependency tree |
| `zod-validation-error` | **absent** | Removed; no remaining imports |
| `@neondatabase/serverless` | **absent** | Runtime driver removed |
| `gitleaks` npm stub | **absent from worktree** | Official binary used instead |

No `zod-validation-error` import remains. No `@neondatabase/serverless` import remains in server code (the only "neon" matches are visual-golden 3D style identifiers).

---

## 2. Zod 4 code change

Zod 4 requires two arguments for records with typed values. The only affected call was in `server/quranenc-translations.ts`:

```ts
footnotes: z
  .union([
    z.string(),
    z.array(z.unknown()),
    z.record(z.string(), z.unknown()),
    z.null(),
  ])
  .optional(),
```

The Zod 3 one-argument form `z.record(z.unknown())` was replaced. A repository-wide search confirms no other `z.record(` call remains.

No compatibility shim, `as any`, or suppressed type error was introduced.

---

## 3. Verification gates (latest working tree)

| Gate | Command | Result | Status |
|---|---|---|---|
| TypeScript | `npm run check` | exit 0 | PASS |
| P0 suite | `npm run test:p0` | 1103 tests / 138 suites / 1103 pass / 0 fail / 0 skipped / 42.19 s | PASS |
| Production build | `npm run build` | Vite `✓ built in 36.31 s`; esbuild bundle `dist/index.js` 3.6 MB | PASS |
| Dependency audit | `npm audit --omit=dev` | `found 0 vulnerabilities` | PASS |
| Whitespace | `git diff --check` | exit 0 (CRLF warnings only) | PASS |
| TLS contract tests | included in P0 | pass | PASS |
| SEC-1 integration tests | included in P0 | 5/5 pass | PASS |

The previous "2 High vulnerabilities" finding came from the Zod 3 line and is no longer reproducible.

---

## 4. Scope discipline

| Item | State |
|---|---|
| Zod 4 upgrade committed | No — working tree only (part of the uncommitted cutover follow-up) |
| Pushed | No |
| Deployed | No |
| Production dependency install | Not performed |
| Lockfile changed | Yes — `package-lock.json` reflects resolved versions |

The upgrade is real in the worktree and fully verified there. It must not be described as deployed or released.

---

## 5. Residual notes

- `review-gates` client chunk is ~10.5 MB minified in the build output. This is a pre-existing bundle-size issue, not caused by Zod 4, and is outside Sprint 0.1 scope.
- `drizzle-zod 0.7.0` is the resolved version; it passes the full suite with Zod 4.6.7 in this repository.
- The `gitleaks` npm stub recorded in the Base baseline is not present in this worktree's `package.json`; the official binary is used for scanning.

---

## 6. Verdict

**IMPLEMENTED + TESTED + VERIFIED in the isolated worktree.** Not committed, not pushed, not deployed. The earlier "Zod 4 deferred" status is obsolete for this branch.
