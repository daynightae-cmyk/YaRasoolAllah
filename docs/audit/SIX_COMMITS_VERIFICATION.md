# Six Commits Verification — `e5dceba` … `587ddee`

Audit date: 2026-12-06. Every commit below was inspected with
`git show --stat`, `git show --format=fuller`, and a presence check of its key
paths in the current `main` (SHA `587ddee`).

The previous session's report called this "five commits" in one place. The
pushed sequence is **six** commits. The correction is recorded here.

## 1. Ancestry and reachability

For all six: `git merge-base --is-ancestor <sha> main` → exit 0
(reachable from the current `main`). All six are ancestors of the remote
`587ddee`.

| # | SHA | Author | Date (local) | Subject |
| --- | --- | --- | --- | --- |
| 1 | `e5dceba` | knoux x | 2026-12-06 14:07:47 +0400 | fix(atlas,noor,routing): keep every Atlas place tappable, make the theatre honest, name the public portal |
| 2 | `26e429c` | knoux x | 2026-12-06 16:23:01 +0400 | fix(quran): keep the page corner clickable and bound every provider wait |
| 3 | `7d14a7f` | knoux x | 2026-12-06 16:23:13 +0400 | fix(seerah): cite what the record holds and restore the governed works rail |
| 4 | `97ea6d4` | knoux x | 2026-12-06 16:23:27 +0400 | feat(atlas): paint every recorded station, declare multi-place routes, walk them in order |
| 5 | `2ca4764` | knoux x | 2026-12-06 16:23:40 +0400 | test(relationships): measure the scholars map from its own registry; docs: record the wing sweep |
| 6 | `587ddee` | knoux x | 2026-12-06 16:27:47 +0400 | feat(atlas): name the station in the walk position line |

These were **direct pushes to `main`**, not PR merges: the push reported
`bf26b9d..587ddee main -> main`, and no merge commit appears in the ancestry.

## 2. Change size per commit

| SHA | Files | Insertions | Deletions |
| --- | ---: | ---: | ---: |
| `e5dceba` | 49 | 759 | 163 |
| `26e429c` | 16 | 677 | 43 |
| `7d14a7f` | 8 | 444 | 721 |
| `97ea6d4` | 22 | 999 | 104 |
| `2ca4764` | 6 | 73 | 5 |
| `587ddee` | 5 | 4 | 3 |

## 3. Not overwritten (presence check on current `main`)

Every commit's defining change is still present in the working tree at
`587ddee`:

| Commit | Marker checked | Result |
| --- | --- | --- |
| `e5dceba` | `isCanonicalPublicPath` in `client/src/visual-golden/lib/public-shell.ts` | present (line 88) |
| `e5dceba` | `MARKER_MIN_GAP_PX` in `components/atlas/atlasMarkerLayout.ts` | present (line 56) |
| `26e429c` | `PROVIDER_WAIT_MS` in `services/provider-fetch.ts` | present (line 8) |
| `26e429c` | `verseAt` in `components/quran/QuranMushafBook.tsx` | present (line 338) |
| `7d14a7f` | `data-visual="seerah-governed-works"` | present (line 347) |
| `7d14a7f` | `data-visual="seerah-event-citations"` | present (line 648) |
| `97ea6d4` | `ATLAS_COMPOSITE_ROUTES` in `services/atlas.ts` | present (line 151) |
| `97ea6d4` | `narrativeNeighbours` in `services/atlas.ts` | present (line 202) |
| `97ea6d4` | `atlasName: "خيبر"` in `data/seerah/places.ts` | present (line 145) |
| `2ca4764` | `RELATIONSHIP_PEOPLE` in `scripts/smoke-relationships.mjs` | present (line 26) |
| `587ddee` | `place.name` write-back in `pages/AtlasPage.tsx` | present (line 825) |

Deletion check: `client/src/pages/SeerahPage.tsx` (deleted by `7d14a7f`) is
absent, as intended. No other deletion in the six commits removed a mounted
route — see `docs/audit/SEERAH_CONTENT_AND_LEGACY_AUDIT.md`.

## 4. No duplicate implementation

The pushed sequence does not reimplement existing modules:

- `provider-fetch.ts` is a new single helper; the five provider services were
  refactored to call it, not duplicated.
- `atlas.ts` kept the first nine published node ids and extended the registry;
  it did not create a second atlas registry.
- The Seerah citations/works rail live on the existing
  `visual-golden/pages/SeerahPage.tsx`; no competing page was added.

## 5. Stranded work

At the start of this audit the working tree was clean (0 entries), so no
valuable work was left uncommitted. Branch-level material is accounted for in
`docs/audit/UNMERGED_UNIQUE_WORK.md`.

## 6. CI state for these commits (recorded honestly)

`bf26b9d`: Quality Gates + Visual Golden Verify **success**.
`2ca4764` and `587ddee`: both workflows **failure**.

So the six commits were pushed while the pipeline was red. The two failure
causes were found, reproduced locally, and fixed in this audit
(`lint` globals; the Atlas places deep-link reset). See
`docs/audit/ATLAS_OVERFLOW_ROOT_CAUSE.md` and
`docs/audit/FINAL_PRODUCTION_READINESS_REPORT.md`.