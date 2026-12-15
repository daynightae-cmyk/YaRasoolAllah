# Knoux Vision — Evidence-Verified Audit Reporting Reference

Companion to `SKILL.md`. Full status taxonomy, report template, evidence layout, ledger format, action-prompt format.

## 1. Status Taxonomy

| Status | Meaning | Proof requirement |
|---|---|---|
| `VERIFIED_LOCAL` | Code, tests, lint, build pass on the working tree | Raw output of the test/build command, this session |
| `VERIFIED_PRODUCTION` | Production behavior re-measured directly (live probe, live headers, live DB query) | Raw output of the live probe, this session |
| `DEPLOY_SHA_VERIFIED` | Token-authenticated API/CLI proves the deployed commit SHA | Authenticated API response showing the SHA, this session |
| `BLOCKED_OWNER` | Requires a human/owner action (credentials, account access, decision) | Statement of exactly what is needed and who must act |
| `BLOCKED_VERIFICATION` | No token/permission to check; not assumed either way | Statement of the exact token/permission required |
| `MISSING` | A required artifact/config/table/file does not exist | Listing artifact (dir listing, SQL catalog query, API 404) |
| `PRESENT` | A required artifact/config/table/file exists | Listing artifact showing it, this session |
| `NOT_REQUIRED` | Item checked and determined unnecessary | Artifact of the check that establishes why |
| `UNVERIFIED` | Asserted but not proven yet | Must be labeled explicitly; counts as a verification gap |
| `PRESERVED+BLOCKED` | Existing state deliberately left untouched; acting needs something unavailable | Baseline artifact + note of what blocks acting |
| `PRESERVED` | Existing state deliberately left untouched and still valid | Baseline artifact + reason |

Rules:
- One status per claim. Composite claims are split into one claim per verifiable fact.
- `VERIFIED_LOCAL` never upgrades to `VERIFIED_PRODUCTION` or `DEPLOY_SHA_VERIFIED` without the corresponding artifact.
- Two local branches / untracked files / legacy data that are merged or obsolete but untouched: `PRESERVED` or `PRESERVED+BLOCKED`, never "cleaned up".

## 2. Evidence Folder Layout

```
artifacts/<audit-slug>/
├── EVIDENCE-LEDGER.md
├── baseline/                  # E-0 forensic baseline outputs
├── evidence/
│   ├── E-90/
│   │   ├── command.txt        # exact command(s) run
│   │   ├── output.txt         # raw output (machine-checkable)
│   │   └── notes.md           # optional interpretation
│   ├── E-91/
│   └── ...
└── REPORT.md                  # final report (see template)
```

`<audit-slug>` convention: `<topic>-<YYYYMMDD>` (e.g. `production-audit-20261210`). Reuse the existing slug when resuming an audit; create a new slug only for a new audit scope or date.

## 3. Ledger Entry Format

```markdown
| ID | Claim | Status | Command/Tool | Artifact | Timestamp (UTC) | Notes |
|----|-------|--------|--------------|----------|-----------------|-------|
| E-90 | auth_identities table exists with RLS | PRESENT | supabase execute_sql | evidence/E-90/output.txt | 2026-12-10T21:40Z | 5 indexes, zero anon grants |
| E-101 | prod serves brotli | VERIFIED_PRODUCTION | curl -sI | evidence/E-101/output.txt | 2026-12-10T22:05Z | supersedes E-52 (was wrong) |
```

Append-only. To correct a prior entry, add a new entry whose Notes begin with `supersedes E-NN`. Never edit or delete an old row.

## 4. Report Template

```markdown
# <Audit Title> — <date>

## 1. Baseline
<one-paragraph baseline summary, ref E-0>

## 2. Verified
- <claim> — VERIFIED_LOCAL — E-91 (evidence/E-91/output.txt)
- <claim> — VERIFIED_PRODUCTION — E-95
- <claim> — DEPLOY_SHA_VERIFIED — E-97

## 3. Presence checks
- <item> — PRESENT — E-100
- <item> — MISSING — E-102

## 4. Blocked / Unverified
- <claim> — BLOCKED_VERIFICATION — requires <exact token/permission> — E-103
- <claim> — BLOCKED_OWNER — needs owner to <action> — E-104
- <claim> — UNVERIFIED — not yet measurable — E-105

## 5. Preserved
- <file/branch/data> — PRESERVED(+BLOCKED) — reason — E-106

## 6. Verification gaps
- <everything still blocked/unverified + what unblocks it>

## 7. Action prompts / solution directives
- E-103: PROMPT — "Use <token>. Run <command>. Acceptance: <criteria>."
- E-104: DIRECTIVES — 1) owner <action>, 2) then re-run <command>, 3) verify via <artifact pattern>.
```

A conclusion appearing in section 2–3 without a ledger ID + artifact is invalid and must be fixed before delivery. A finding in sections 4–6 without a matching entry in section 7 is invalid and must be fixed before delivery.

## 5. Proof-Gate Patterns

### Git baseline (E-0)
```
git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git fetch origin --quiet; git rev-parse origin/main
git status --short --branch; git stash list; git branch -a; git worktree list; git log --oneline -10; git reflog -10
```
Claim `HEAD == origin/main == <sha>` only from this combined output.

### Platform state (deploy SHA, branch protection)
Only via authenticated CLI/API (e.g. `gh api repos/{owner}/{repo}/branches/main --jq .protection`, deploy-platform API with token). If the token is absent → `BLOCKED_VERIFICATION`, naming the credential.

### Production behavior (headers, responses)
```
curl -sSI <production-url> | Select-String -Pattern "content-encoding|cache-control"
```
Save raw output. Re-run even if an earlier ledger entry already recorded it.

### Live database checks
- Schema: read-only catalog queries (`pg_class`, `pg_indexes`, `information_schema.role_table_grants`).
- Functional: single transaction that INSERTs probe rows and ROLLS BACK — zero persisted data.
- Migrations: additive + idempotent (`CREATE TABLE IF NOT EXISTS`, `CREATE UNIQUE INDEX IF NOT EXISTS`); never alter/drop existing tables as an audit shortcut.

## 6. Action Prompt / Solution Directives Format

Section 7 of the report. Two allowed forms per finding:

**Prompt form (برومبت جاهز)** — self-contained and executable verbatim by a future session:
```
[P-E103] Goal: verify branch protection on <repo>.
Context: <one-line ledger summary, artifact path>.
Steps: <exact commands / API calls, in order>.
Required: <token or permission name, where it comes from>.
Acceptance: <what output proves the item is resolved/verified>.
On completion: append ledger entry E-1xx supersedes E-103 with raw output artifact.
```

**Directives form (توجيهات حلول)** — numbered, concrete, no vague advice:
```
[D-E104] Resolve <claim>:
1. <exact action, by whom, with what credential>
2. <exact command/config change>
3. Verification: <command + expected artifact>
```

Rules:
- Every blocked/unverified/failed finding gets exactly one entry (prompt or directives).
- `PRESERVED` items with nothing needed get one line: "E-1xx — no action required; preserved by design."
- A prompt must not reference conversation context ("as we discussed") — it must be self-contained.

## 7. Anti-Patterns (real failures this discipline prevents)

1. **Stale-audit propagation** — a ledger entry claimed "no brotli in production"; re-measurement showed production served brotli. Trusting the ledger would have propagated a false finding. Fix: entry superseded by a fresh measurement.
2. **Deploy-SHA overclaim** — reporting "deployed commit X is live" from local inference instead of an authenticated platform API. Fix: `DEPLOY_SHA_VERIFIED` only with token proof.
3. **Test-pass = deployed conflation** — "tests green" reported as "fix is live". Fix: three separate statuses, three separate artifacts.
4. **Tidiness deletion** — removing untracked files or merged local branches to make `git status` clean. Fix: `PRESERVED` / `PRESERVED+BLOCKED`.
5. **Dead-end findings** — report ends at "BLOCKED" with no prompt or directives. Fix: section 7 is mandatory.
