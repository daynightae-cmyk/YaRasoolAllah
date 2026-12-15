# ADR-003: Data Flow Canonicalization

## Status
Proposed

## Context
Three copies of hadith/catalog data exist:
1. **`data-sources/`** (36.2 MB) — Canonical source for media catalogs, kids content, Tanzil Quran data
2. **`client/public/data/`** (48.7 MB) — Serving copy for web (hadith corpus + library-catalog.v1.json) — **COMMITTED TO GIT**
3. **`dist/public/data/`** (48.7 MB) — Build output copy (Vite copies `client/public/` → `dist/public/`) — **GITIGNORED**

**Problems**:
- No automated pipeline from `data-sources/` → `client/public/data/`
- `build-hadith-corpus.mjs` writes directly to `client/public/data/hadith/` (bypassing `data-sources/`)
- Library catalog (`library-catalog.v1.json`) exists only in `client/public/data/`, not in `data-sources/`
- Drift risk: `client/public/data/` can diverge from `data-sources/`

## Decision

### 1. Establish `data-sources/` as Single Source of Truth
```
data-sources/
├── hadith/           # NEW: Canonical hadith corpus (6 books, JSON)
├── kids/             # Existing: YouTube catalogs, approvals
├── media/            # Existing: Media acquisition catalogs
├── tanzil/           # Existing: Quran data
└── library/          # NEW: library-catalog.v1.json
```

### 2. Create Sync Script
`scripts/sync-data-to-serving.mjs`:
```javascript
// Copies data-sources/* → client/public/data/*
// Runs BEFORE vite build
const fs = require('node:fs');
const path = require('node:path');

const syncMap = [
  { src: 'data-sources/hadith', dest: 'client/public/data/hadith' },
  { src: 'data-sources/library/library-catalog.v1.json', dest: 'client/public/data/library-catalog.v1.json' },
  { src: 'data-sources/kids', dest: 'client/public/data/kids' },
  { src: 'data-sources/media', dest: 'client/public/data/media' },
];

for (const { src, dest } of syncMap) {
  if (fs.existsSync(src)) {
    fs.cpSync(src, dest, { recursive: true });
    console.log(`[sync] ${src} → ${dest}`);
  }
}
```

### 3. Update Build Orchestration (ADR-001)
`build-all.mjs` order:
1. Data acquisition scripts (populate `data-sources/`)
2. `sync-data-to-serving.mjs` (propagate to `client/public/data/`)
3. `vite build` (copies to `dist/public/data/`)
4. `esbuild` (server bundle)

### 4. Gitignore `client/public/data/`
```gitignore
# Generated serving data (synced from data-sources/)
client/public/data/
```

### 5. Migrate Existing Data
- Move `client/public/data/hadith/` → `data-sources/hadith/`
- Move `client/public/data/library-catalog.v1.json` → `data-sources/library/library-catalog.v1.json`
- Update `build-hadith-corpus.mjs` to write to `data-sources/hadith/`

## Consequences
- **Positive**: Single source of truth; automated propagation; no drift; `client/public/data/` becomes generated (smaller repo)
- **Negative**: Migration effort; `client/public/data/` no longer in git (requires sync step before dev)
- **Dev Workflow**: `npm run dev` should auto-sync, or add `predev` script

## Migration Checklist
- [ ] Create `data-sources/hadith/` and `data-sources/library/`
- [ ] Move hadith corpus and library catalog
- [ ] Create `sync-data-to-serving.mjs`
- [ ] Update `build-hadith-corpus.mjs` output path
- [ ] Add `client/public/data/` to `.gitignore`
- [ ] Update `build-all.mjs` (ADR-001) to include sync step
- [ ] Update CI to run sync before build
- [ ] Verify `vite build` still works (it copies whatever is in `client/public/`)

## Related
- ADR-001 (Build Orchestration) — sync step runs before vite build
- T04 — `client/public/data/hadith/` is explicit KEEP exception (becomes generated)