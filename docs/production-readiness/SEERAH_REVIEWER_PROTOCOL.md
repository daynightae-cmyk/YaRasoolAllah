# Seerah scholarly review — reviewer protocol & sign-off intake

Status: **SPEC** (awaiting named human reviewers). This document defines who may
sign, on what evidence, in exactly what format, and how a sign-off is recorded —
so that `review:seerah` moves past **0/206** the moment real, named humans sign.
It changes nothing by itself: the gate stays hard-closed until a human fills the
fields. Agents never sign.

## 1. What is being reviewed

`npm run review:seerah` builds a per-record technical *preflight* (never an
approval) over the Seerah database and writes
`artifacts/seerah/review-checklist.json` + `review-checklist-summary.md`.

| Record type | Count |
| --- | ---: |
| Events | 101 |
| People | 58 |
| Places | 32 |
| Sources | 15 |
| **Total** | **206** |

Every record carries two **human** gates that only a person can close:

- `human-scholarly-review` — the record's content (sirāh/hadith) is sound.
- `edition-review` — an approved published edition / English translation exists.

Today both are `open` on all 206; `signed = 0`, `pending = 206`. This is locked
by `scripts/seerah-review-checklist.test.ts` **by design**.

## 2. Who may sign

Signing is a **named human scholarly act**, not a technical step. A signer must:

- be a **named person** (real identity, not a role account or an agent), and
- declare a **role/credential** (e.g. «مراجع في السيرة والحديث», an edition/verification editor), and
- record a **date** and a **written decision**.

Minimum viable commissioning: **one qualified reviewer** for the *scholarly*
gate plus **one edition/verification editor** for the *edition* gate. More
reviewers may each sign different record subsets; every sign-off names its own
reviewer, so coverage is always attributable.

## 3. What a reviewer receives

- `artifacts/seerah/review-checklist.json` — per-record, bilingual checklist with
  evidence for every item (identity, sources resolve, Qur'an text matches the
  local Tanzil corpus, hadith provenance, date precision, certainty, place,
  atlas link, people, symbolic art, encoding).
- `artifacts/seerah/review-checklist-summary.md` — the rollup.

**Known technical openings a reviewer should weigh (non-human, factual):**
`recordsWithOpenTechnicalItems = 47` — `atlas-link: 27`, `atlas-mapping: 20`.
These are honest gaps (places with no schematic atlas node), not defects; a
reviewer may sign *with notes* rather than hold the record.

## 4. The sign-off record (exact format)

A sign-off is a committed row. Schema:

```json
{
  "recordId": "event:…",
  "gate": "scholarly",
  "reviewer": "…full name…",
  "reviewerRole": "…credential / role…",
  "reviewedAt": "2026-12-07",
  "decision": "approve",
  "noteAr": "…optional, ≤ ~400 chars…"
}
```

- `gate` ∈ `scholarly` | `edition`.
- `decision` ∈ `approve` | `approve_with_notes` | `request_changes` | `reject`.
  Only `approve` / `approve_with_notes` **close** the gate; the others record a
  rejection that keeps it open and is visible.
- A row missing `reviewer`, `reviewerRole`, or a valid ISO `reviewedAt` is
  **ignored** (fail-closed).

## 5. How sign-offs are recorded (fail-safe intake)

Proposed governed store: `artifacts/seerah/review-signoffs.json` = 
`{ "version": …, "signoffs": [] }` (ships **empty**).

The checklist builder merges valid rows: a record with a valid `scholarly`
approval sets `humanReview.reviewer/reviewerRole/reviewedAt/decision`, closes the
`human-scholarly-review` item, and increments `summary.humanReview.signed`; the
`edition` gate is closed independently. With an empty store the output is
**identical** to today (0/206) and every lock in
`seerah-review-checklist.test.ts` holds. When real sign-offs land, the locked
expectations are updated to the true signed count — the gate working as intended,
never weakened.

## 6. Workflow

1. Commission reviewer(s) (§2).
2. Reviewer works through the checklist (`artifacts/seerah/review-checklist.json`),
   record by record.
3. The reviewer's decisions are entered as sign-off rows (§4) and committed.
4. `npm run review:seerah` regenerates the artifact; `signed / 206` moves.
5. Gates re-run; the checklist test's signed/pending expectations are bumped to
   the new truth in the same change.

## 7. Boundaries (never relaxed)

- **No auto-approval** (`SEERAH_REVIEW_POLICY.autoApproval === false`), ever.
- **No agent sign-off** — an agent may transcribe a human's decision into a row,
  but the `reviewer`/`reviewerRole` must be the real named human.
- **Sacred depiction forbidden** (`sacredDepictionForbidden === true`).
- A record with no valid sign-off stays `pending_review` with empty human fields.

## 8. Status

| Item | Status |
| --- | --- |
| Technical preflight (206 records, bilingual evidence) | DELIVERED |
| Human scholarly review | **0 / 206 — OUTSTANDING (named humans required)** |
| Sign-off intake plumbing | buildable now (child), fail-safe, empty by default |
| Production DB persistence | **BLOCKED** (unchanged) |
