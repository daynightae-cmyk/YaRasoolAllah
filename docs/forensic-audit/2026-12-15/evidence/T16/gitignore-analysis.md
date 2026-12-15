# T16 Evidence — .gitignore Analysis

## Current .gitignore Content
```gitignore
node_modules
dist
.DS_Store
server/public
vite.config.ts.*
*.tar.gz.env
.env
.env.*
!.env.example
node_modules/
dist/
*.log
coverage/
playwright-report/
test-results/
.vercel/
bun.lock
artifacts/library-reading-smoke/
artifacts/visual-golden-smoke/
dist-desktop/
data/

# Hadith corpus build cache (regenerate with scripts/build-hadith-corpus.mjs)
.cache/

# The governed hadith corpus is a shipped static asset: source editions are
# pinned in index.json, so the built files must travel with the app.
!client/public/data/
!client/public/data/hadith/
```

## Analysis

### ✅ Correctly Ignored
- `node_modules/` (500 MB) — cache
- `dist/` (233 MB) — build output
- `coverage/`, `playwright-report/`, `test-results/` — test outputs
- `dist-desktop/` — Electron build output
- `data/` — runtime data (auth-identities.json)
- `.cache/` — build cache

### ⚠️ Partially Ignored (Problematic)
- `artifacts/` — **ONLY two subdirectories ignored**:
  - `artifacts/library-reading-smoke/`
  - `artifacts/visual-golden-smoke/`
  - **50+ other subdirectories (717 MB) ARE TRACKED BY GIT**

### ❌ Explicitly NOT Ignored (Committed to Git)
- `client/public/data/` — 48.7 MB (hadith corpus + library catalog)
- `client/public/data/hadith/` — 6 books of hadith

**Comment on lines 26-29**: "The governed hadith corpus is a shipped static asset: source editions are pinned in index.json, so the built files must travel with the app."

This explains WHY `client/public/data/` is committed — it's the **serving copy** for the web app. But per ADR-003, this should become generated from `data-sources/`.

## Red Flags Confirmed

| Issue | Evidence | Impact |
|-------|----------|--------|
| `artifacts/` not fully ignored | Lines 18-19 only ignore 2 of 50+ subdirs | 717 MB in git history |
| `client/public/data/` committed | Lines 28-29 explicit negation | 48.7 MB in git (by design, but should be generated) |
| `dist-desktop/` ignored | Line 20 | Correct — Electron build output |

## Required Fixes
1. **Add `artifacts/` to .gitignore** (full directory)
2. **Keep `!client/public/data/` for now** (until ADR-003 migration complete)
3. **After ADR-003**: Remove lines 28-29, let `client/public/data/` be ignored