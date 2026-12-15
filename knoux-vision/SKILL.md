---
name: knoux-vision
description: Knoux Vision — report audit, remediation, and deployment-verification work with an explicit verification-status taxonomy and per-claim evidence artifacts. Every claim carries a status label plus a ledger entry (E-NN) pointing at a stored proof artifact; deploy SHAs, branch-protection state, and production behavior are never asserted without token-based or re-measured proof. Every report ends with an actionable prompt (برومبت جاهز) or concrete solution directives (توجيهات حلول). Use when producing audit reports, remediation scorecards, evidence ledgers, forensic baselines, or "verify the fix" summaries; also when resuming an audit that already has a ledger so stale entries are re-measured rather than trusted.
version: 1.1.0
---

# Knoux Vision — Evidence-Verified Audit Reporting

The discipline: **no claim without a status label, and no status label without a proof artifact**. A report that says "deployed" when only local tests passed is a false audit. A report that repeats last month's ledger entry about production without re-measuring it is a stale audit. Both are forbidden.

Every report must end with an **Action Prompt / Solution Directives** section: the reader always leaves with a ready-to-use prompt or concrete steps — never a dead end.

Read `reference.md` (in this skill folder) for the full status taxonomy, report template, evidence-folder layout, and ledger entry format before starting.

## Steps

1. **Establish the forensic baseline first.**
   Before any audit claim, capture and record:
   - `git rev-parse HEAD`, `git rev-parse origin/main`, `git status --short --branch`, `git stash list`, `git reflog -10`
   - Whether the tree is clean, and what untracked/modified files exist (preserve them, do not clean)
   - Record this as ledger entry **E-0** with command outputs saved as artifacts.
   Never assert "we're on main / merged / up to date" without this captured proof.

2. **Classify every claim with the taxonomy.**
   Assign exactly one status per claim. Core distinctions (full table in reference.md):
   - `VERIFIED_LOCAL` — tests/lint/build pass locally. Does NOT imply production.
   - `VERIFIED_PRODUCTION` — production behavior re-measured directly (live probe, live response headers, live DB query).
   - `DEPLOY_SHA_VERIFIED` — token-authenticated API proves the deployed commit SHA. Distinct from both of the above.
   - `BLOCKED_OWNER` — needs a human/owner action (credentials, account access, decision).
   - `BLOCKED_VERIFICATION` — you lack the token/permission to check; state exactly which token or permission is needed.
   - `MISSING` / `PRESENT` / `NOT_REQUIRED` — for artifact/config existence checks, backed by a listing artifact.
   - `UNVERIFIED` — asserted but no proof yet; always explicit, never silent.
   - `PRESERVED+BLOCKED` — existing state kept untouched because acting on it requires something you don't have.

3. **Write a proof artifact per claim.**
   For each claim, save the raw command output, API response, or screenshot into the evidence folder (`artifacts/<audit-slug>/evidence/E-NN/`), and reference it from the ledger. One folder per entry. The artifact must be machine-checkable (raw output, not a paraphrase).

4. **Maintain an append-only ledger.**
   Ledger lives at `artifacts/<audit-slug>/EVIDENCE-LEDGER.md`. Each entry: `E-NN | claim | status | command/tool | artifact path | timestamp | notes`. Never rewrite a prior entry's meaning; supersede with a new entry (e.g. `E-101 supersedes E-52 — re-measured`).

5. **Re-measure, don't trust.**
   Before relying on any prior ledger entry for a live-state claim (production headers, deployed assets, platform settings, DB state), re-run the measurement now. The past session caught a wrong ledger entry because production actually served brotli while the ledger claimed otherwise — re-measurement beat ledger trust. If you cannot re-measure, the claim stays `UNVERIFIED` or `BLOCKED_VERIFICATION` — do not copy the old status forward.

6. **Gate external/platform state behind token-based proof.**
   Deploy SHAs, branch protection, DNS, and platform configuration may only be asserted as fact when checked through an authenticated API (token/CLI that actually authenticated). If authentication is unavailable:
   - Mark `BLOCKED_VERIFICATION`, not "probably fine".
   - Name the exact token/credential/permission required.
   Never guess SHAs, never infer branch-protection from repo UI assumptions.

7. **Use safe probes on live systems.**
   Functional checks on production databases run inside a transaction that ROLLS BACK, leaving zero data. Schema checks are read-only queries. Idempotent additive migrations only; never destructive changes as a shortcut.

8. **Assemble the report.**
   Final report groups findings by status. Each finding line: claim + status + ledger ID + artifact path. A finding with no artifact and no explicit blocked/unverified label must not appear as a conclusion. End the report with an explicit "verification gaps" section listing everything still `BLOCKED_*` or `UNVERIFIED` and what would unblock it.

9. **Finish with an action prompt or solution directives (إلزامي).**
   Every report closes with a final section containing, for each blocked/unverified/failed finding, one of the two:
   - **A ready-to-copy prompt (برومبت جاهز):** a self-contained instruction a future session or agent can execute verbatim to resolve or verify the item — include the exact commands, env vars/tokens needed, and acceptance criteria inside the prompt.
   - **Concrete solution directives (توجيهات حلول):** step-by-step remediation guidance with exact commands, the exact owner/permission needed, and how the fix will be verified afterward.
   A finding that ends with neither a prompt nor directives is invalid and must be fixed before delivery. If an item is `PRESERVED` and needs nothing, state that explicitly in the same section.

## Pitfalls

- **Conflating verification levels.** Tests passing locally ≠ deployed ≠ production-verified. Label all three independently.
- **Trusting the ledger.** Ledger entries describe the moment they were written. Live-state claims always require fresh measurement.
- **Asserting without tokens.** "Branch protection is on" / "deployed SHA is X" without an authenticated API call is fabrication. Use `BLOCKED_VERIFICATION`.
- **Cleaning up evidence.** Untracked files, local branches with merged work, legacy data files are preserved and marked `PRESERVED+BLOCKED`/`NOT_REQUIRED` — never deleted to make the report tidier.
- **Paraphrased artifacts.** "Everything passed" as an artifact is not evidence; store the raw output.
- **Silent unverified claims.** Any claim missing a status will be treated as an error in review.
- **Dead-end findings.** A blocked/unverified finding without an action prompt or solution directives in the final section is an incomplete report.

## Verification

Self-check the finished report before delivering:
1. Every conclusion maps to a ledger ID that exists in `EVIDENCE-LEDGER.md`.
2. Every ledger ID points to a non-empty artifact file in the evidence folder.
3. No `VERIFIED_PRODUCTION` / `DEPLOY_SHA_VERIFIED` status exists without an artifact from the corresponding live/authenticated call in this session.
4. Prior-ledger dependencies were either re-measured this session or downgraded to `UNVERIFIED`/`BLOCKED_VERIFICATION`.
5. The verification-gaps section is present, even if empty.
6. Every blocked/unverified/failed finding has an action prompt or concrete solution directives in the final section.
