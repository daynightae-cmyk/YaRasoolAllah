# Gitleaks History Verification

**Date:** 2026-12-10
**Tool:** Gitleaks v8.30.1 (official Windows x64 release)
**Release archive:** `gitleaks_8.30.1_windows_x64.zip`
**Archive SHA-256:** `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e` — matches `gitleaks_8.30.1_checksums.txt`
**Extracted binary SHA-256:** `17157e2ee8b76fc8b1d8bee607a250e34b8a8023c8bc81822d4b5ee4d78fcb7c` (Authenticode: `NotSigned`; normal for this Go release)
**Report:** `D:\Temp\opencode\gitleaks\history.json` (redacted)
**Status:** **PARTIAL** — working tree is clean of real secrets; history retains one low-risk CI literal.

---

## 1. Why the earlier "blocked" state changed

Sprint 0/0.1 recorded Gitleaks as unavailable because `npm install gitleaks` produced a non-executable npm stub. That is not the official scanner.

Resolution:
1. Downloaded the official Gitleaks v8.30.1 Windows binary from the GitHub release.
2. Verified the release-archive SHA-256 against the published checksum file: matched.
3. Extracted `gitleaks.exe` from the verified archive and ran it directly; `gitleaks version` → `8.30.1`.

`git log -S` results from earlier work are superseded by this scan.

---

## 2. Scan scope

| Item | Value |
|---|---|
| Repository | `K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres` |
| History | all refs, full history |
| Commits scanned | 620 |
| Data scanned | ~2.73 GB |
| Duration | 4 min 01 s |
| Rule hits | 202, all `generic-api-key` |
| Report format | JSON, redacted |

The scan reported 202 raw findings. Because Gitleaks scans Git objects as well as checked-out files, the same content is often reported under `*.tree` and `*.blob` pseudo-paths.

**De-duplication:**

| Level | Count |
|---|---:|
| Raw findings | 202 |
| Unique `commit + file + line` positions | 37 |
| Unique `file + line content` positions | 17 |
| Distinct commits with at least one hit | 10 |

Distinct commits: `1248038`, `15199c9`, `26f094d`, `497cb89`, `51d8e44`, `6bc6fcd`, `934a45c`, `d0272ac`, `db94d38`, `fb6d735`.

The 10 commits span 2026-09-23 to 2026-12-03.

---

## 3. Classification

| Category | Positions | Assessment |
|---|---:|---|
| `FP_LOCALSTORAGE_KEY` — `SEEN_KEY` / `ROUTINE_KEY` constants | 15 | False positive; browser storage key names, not credentials |
| `FP_RESEARCH_ID` — provider registry CSV slugs and research metadata | 12 | False positive; public provider identifiers |
| `FP_SHA256` — `MANIFEST_SHA256.json` hashes | 2 | False positive; integrity hashes |
| `FP_GIT_REF` — GitHub URL / 40-character commit SHA | 2 | False positive; public references |
| `TRUE_CI_LITERAL` — `JWT_SECRET: <REDACTED-CI-LITERAL, 32 chars>` | 5 | **True positive, low risk** |
| `UNRESOLVED` — merge-conflict blob containing `SEEN_KEY` | 1 | False positive after direct `git cat-file` inspection |
| **Total** | **37** | |

The 37 positions collapse to **17 unique file + line contents**; the tree/blob pseudo-paths repeat the same small set of contents across historical objects.

No hit contained any known provider token prefix: no `sk-`, `ghp_`, `github_pat_`, `AKIA`, `AIza`, `xoxb-`, `jina_`, `nvapi-`, `re_`, `BEGIN PRIVATE KEY`, `sb_secret_`, or `sb_publishable_`.

---

## 4. The one real finding

### GITLEAKS-01 — CI JWT literal committed in workflows

| Field | Value |
|---|---|
| Value | `<REDACTED-CI-LITERAL>` (32 characters) |
| Files | `.github/workflows/quality.yml`, `.github/workflows/visual-golden-verify.yml` |
| First introduced | `fb6d735` (`fix(p0): replace demo auth with signed sessions and quarantine fake APIs`) |
| Use | CI smoke server only, with `ALLOW_EPHEMERAL_PERSISTENCE=1` |
| Production use | none found |
| Severity | Low |

This is a hardcoded signing key, not a placeholder. It was used to start a throwaway CI server for browser smoke tests. It is still a credential in Git history and violates the "no committed secrets" rule even when the value is non-production.

### Remediation applied (working tree, unstaged)

Both workflows now generate a per-run key instead of committing a literal:

```yaml
env:
  ALLOW_EPHEMERAL_PERSISTENCE: "1"
run: |
  # A CI smoke server only needs a throwaway signing key. Generate it
  # per run instead of committing a literal value to the repository.
  JWT_SECRET="$(openssl rand -hex 32)"
  export JWT_SECRET
```

Verification after the fix:

| Check | Result |
|---|---|
| `gitleaks dir .github` | 0 hits |
| `gitleaks dir scripts` | 1 hit (`SEEN_KEY` test assertion — false positive) |
| `gitleaks dir client/src` | 3 hits (`SEEN_KEY` / `ROUTINE_KEY` — false positives) |
| `gitleaks dir research` | 7 hits (CSV identifiers, SHA-256 manifest, GitHub refs — all false positives) |
| Working-tree total | 11 hits, 0 true positives |

---

## 5. History residual risk

The literal remains in commit `fb6d735` and later tree objects. Removing it would require history rewriting, which is explicitly prohibited and destructive to shared history.

Residual risk is acceptable **only if**:

1. the value was never used outside the CI smoke job;
2. no real user session was ever signed with it;
3. the value is not reused in any environment.

Recommended follow-up (Sprint 1, owner decision): confirm the list above, then either accept the history finding as low risk or rotate any secret that could have reused the value. Do **not** rewrite history as part of this sprint.

---

## 6. Status

| Claim | Status |
|---|---|
| Official Gitleaks installed and checksum-verified | PASS |
| Full Git history scanned | PASS |
| 202 findings triaged | PASS |
| Working tree free of real secrets | PASS |
| History free of real secrets | **PARTIAL** (one low-risk CI literal) |
| No secret value leaked into reports | PASS |
