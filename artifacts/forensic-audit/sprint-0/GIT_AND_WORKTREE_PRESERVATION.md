# Git and Worktree Preservation

**Date:** 2026-12-10
**Purpose:** Prove that Base and every unique agent change were preserved while the Supabase cutover was verified in isolation.
**Status:** **PASS** — no destructive Git operation was performed.

---

## 1. Base working tree (historical evidence source)

| Item | Value |
|---|---|
| Path | `K:\Knoux Projects\YaRasoolAllah\Base` |
| Branch | `main` |
| HEAD | `4504093acd52314ed7d827cef44cd1c51343a0b4` |
| `origin/main` | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` |
| Ahead / behind | 3 / 0 |
| Staged | 0 |
| Modified | 5 |
| Untracked | 4 paths |
| Stash entries | 0 |
| `index.lock` | absent |

Modified files:

```
package-lock.json
package.json
scripts/iiif-reader.test.ts
server/content-routes.ts
server/create-public-content-app.ts
```

Untracked paths:

```
artifacts/forensic-audit/
artifacts/knowledge-engine/
scripts/capture-library-detail.mjs
server/content-routes-auth.test.ts
```

These are the same 5 + 4 paths recorded at the start of the task. No Base file was deleted, reverted, or cleaned.

---

## 2. Isolated worktree (authoritative Supabase/Zod 4 state)

| Item | Value |
|---|---|
| Path | `K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres` |
| Branch | `feat/supabase-postgres` |
| HEAD | `c14cdc6126cbfd8234bfc31e890b1030b23f9f52` |
| `origin/main` | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` |
| Ahead / behind | 5 / 0 |
| Staged | 0 |
| Modified | 13 |
| Untracked | 6 paths |

Commits ahead of `origin/main`:

```
c14cdc6 docs: record Supabase production secret and TLS probe
034d00a feat: migrate runtime database driver to Supabase PostgreSQL
4504093 feat(quran): REF-03 Qur'an knowledge chamber + REF-63 reader dashboard parity
4f2e54a feat(sources): REF-02 source library hub + REF-21 verification desk parity
9826d46 feat(library): REF-01 grand library hub + REF-68 work detail + live IIIF manuscript reader
```

Modified files (13):

```
.env.example
.github/workflows/quality.yml
.github/workflows/visual-golden-verify.yml
docs/production-readiness/SUPABASE_MIGRATION_STATUS_2026-12-10.md
drizzle.config.ts
package-lock.json
package.json
scripts/migrate.mjs
scripts/verify-db-persistence.mjs
server/content-routes.ts
server/create-public-content-app.ts
server/db.ts
server/quranenc-translations.ts
```

Diffstat: **13 files changed, 308 insertions(+), 155 deletions(-)**.

Untracked paths (6):

```
artifacts/forensic-audit/
artifacts/knowledge-engine/
scripts/capture-library-detail.mjs
scripts/db-connection-contract.test.ts
scripts/seed-supabase.ts
server/content-routes-auth.test.ts
```

No commit was created during this verification. The Supabase driver migration (`034d00a`) and its evidence commit (`c14cdc6`) predate this audit; the remaining cutover fixes are working-tree changes.

---

## 3. Protected artifacts — SHA-256 comparison

A copy of the protected evidence set was placed in the worktree and compared byte-for-byte.

| Metric | Result |
|---|---:|
| Files inventoried in Base | 49 |
| Files inventoried in worktree | 49 |
| Missing in worktree | 0 |
| SHA-256 mismatches | 0 |
| Conflicting overwrites | 0 |
| Base originals modified/deleted | 0 |

Composition: 38 files under `artifacts/forensic-audit/`, 10 under `artifacts/knowledge-engine/`, and `scripts/capture-library-detail.mjs`.

Inventories:

- `D:\Temp\opencode\inventory\base_protected_inventory.csv`
- `D:\Temp\opencode\inventory\wt_protected_inventory.csv`

The ten new Sprint 0.1 verification reports were added to `artifacts/forensic-audit/sprint-0/` without overwriting any of the 11 pre-existing reports.

---

## 4. Operations explicitly not performed

| Operation | Performed? |
|---|---|
| `git reset` | No |
| `git clean` | No |
| `git push` | No |
| `git merge` | No |
| `git rebase` | No |
| Force-push | No |
| History rewrite / filter-repo | No |
| Branch deletion | No |
| Worktree deletion | No |
| `git stash` | No |
| Production migration | No |
| Production seed re-run | No |
| Neon env-var deletion | No |
| JWT signing-key rotation | No |

The only Git-adjacent edits made during this audit were two `.github/workflows/*.yml` files, where a committed CI JWT literal was replaced with a per-run generated value. Those edits are unstaged.

---

## 5. Branch topology

The shared repository has two local branches: `main` and `feat/supabase-postgres`. The worktree checks out `feat/supabase-postgres`; Base remains on `main`. Neither branch was moved, renamed, or deleted.

`feat/supabase-postgres` has no upstream tracking branch. A push would require an explicit remote/upstream decision by the owner.

---

## 6. Reproducible checks

```powershell
git -C "K:\Knoux Projects\YaRasoolAllah\Base" status --porcelain=v1
git -C "K:\Knoux Projects\YaRasoolAllah\Base" rev-list --left-right --count origin/main...HEAD
git -C "K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres" status --porcelain=v1
git -C "K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres" rev-list --left-right --count origin/main...HEAD
```

Expected results match Sections 1 and 2.

---

## 7. Verdict

**PASS.** Both working trees are intact, every protected file matches by SHA-256, no unique work was discarded, and no history or branch was rewritten.
