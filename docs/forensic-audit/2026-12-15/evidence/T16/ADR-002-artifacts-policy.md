# ADR-002: Artifacts Directory Policy

## Status
Proposed

## Context
The `artifacts/` directory at the repository root has grown to **717 MB** with 50+ subdirectories containing:
- Visual parity evidence (screenshots, diffs)
- Test evidence (smoke runs, E2E results)
- Composition test outputs
- Audit reports

**Critical Issue**: `artifacts/` is **NOT in `.gitignore`**, meaning:
1. It will be committed to git history (bloating `.git` to 944 MB)
2. Every CI run uploads artifacts to GitHub Actions (already configured in `quality.yml`)
3. No retention policy — artifacts accumulate indefinitely

## Decision

### 1. Immediate: Add to `.gitignore`
```gitignore
# Test evidence artifacts (generated, uploaded to CI)
artifacts/
```

### 2. Clean Git History (if already committed)
```bash
git rm -r --cached artifacts/
git commit -m "chore: stop tracking artifacts/ directory"
git gc --aggressive --prune=now
```

### 3. Retention Policy
| Artifact Type | Retention | Cleanup Trigger |
|---------------|-----------|-----------------|
| Visual parity (golden) | Permanent (versioned) | Manual review only |
| Smoke test evidence | Last 3 runs per suite | Post-CI script |
| E2E test evidence | Last 3 runs | Post-CI script |
| Audit reports | Last 5 runs | Post-CI script |
| Preview/comparison | Last 1 run | Post-CI script |

### 4. CI Integration (Already Exists)
`quality.yml` already uploads evidence to GitHub Actions artifacts:
```yaml
- name: Upload library smoke evidence
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: library-reading-smoke
    path: artifacts/library-reading-smoke
    retention-days: 14
```
**Action**: Extend this pattern to ALL smoke/test scripts — each should upload its `artifacts/<suite>/` and clean up locally.

### 5. Local Cleanup Script
Create `scripts/clean-artifacts.mjs`:
```javascript
// Retain last N runs per suite based on directory mtime
const RETENTION = 3;
const artifactsDir = 'artifacts';

for (const suite of fs.readdirSync(artifactsDir)) {
  const suitePath = path.join(artifactsDir, suite);
  if (!fs.statSync(suitePath).isDirectory()) continue;
  
  const runs = fs.readdirSync(suitePath)
    .map(d => ({ name: d, mtime: fs.statSync(path.join(suitePath, d)).mtime }))
    .sort((a, b) => b.mtime - a.mtime)
    .slice(RETENTION);
  
  for (const run of runs) {
    fs.rmSync(path.join(suitePath, run.name), { recursive: true });
  }
}
```
Run via `npm run clean:artifacts` and add to CI `post` steps.

## Consequences
- **Positive**: Prevents repo bloat; CI artifacts become source of truth; local disk savings
- **Negative**: Local evidence lost after N runs (mitigated by CI retention)
- **Risk**: If CI fails to upload, evidence lost — ensure `if: always()` on upload steps

## Related
- T04 Disk Hygiene — `artifacts/` is the largest deletable directory (717 MB)