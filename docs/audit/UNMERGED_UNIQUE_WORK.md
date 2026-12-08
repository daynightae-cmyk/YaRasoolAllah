# Unmerged Unique Work — Branch Audit

Audit date: 2026-12-06. Every local branch was compared to `main`
(`587ddee`) by commit count, by unique files, and — where it mattered — by file
content. No branch was deleted, merged blindly, or rewritten.

## 1. Method

For each branch:

```text
git rev-list --left-right --count main...<branch>          # ahead / behind
git log --cherry-pick --right-only --no-merges --oneline main...<branch>
git ls-tree -r --name-only <branch>  vs  <main>            # unique files
git diff --stat main <branch> -- <path>                    # content delta
```

## 2. Result per branch

| Branch | ahead | behind | Non-patch-equivalent commits | Unique files |
| --- | ---: | ---: | ---: | --- |
| `archive/batch1b-pixel-parity` | 0 | 83 | 0 | 3 |
| `archive/batch3-product-completeness` | 1 | 89 | 0 (patch already in main as `ad192ed`) | 3 |
| `feat/batch1-visual-parity` | 0 | 87 | 0 | 3 |
| `feat/batch1b-pixel-parity` | 0 | 83 | 0 | 3 |
| `feat/batch3-product-completeness` | 1 | 89 | 0 | 3 |
| `feat/education-modernization` | 0 | 34 | 0 | 3 |
| `feat/kids-reading-v2` | 2 | 41 | 2 | 10 |
| `feat/kids-story-garden` | 0 | 51 | 0 | 10 |

## 3. What the "unique" files actually are

Every branch shares the same three unique paths:

- `client/src/pages/SeerahPage.tsx` — the **retired legacy** Seerah page.
- `client/src/visual-golden/components/seerah/SeerahTimelineGallery.tsx`
- `client/src/visual-golden/components/seerah/SeerahTimelineGallery.module.css`

The two kids branches additionally carry seven throwaway probes:
`scripts/army-shot.tmp.mjs`, `mobile-landscape.tmp.mjs`, `mobile-shot.tmp.mjs`,
`shot.tmp.mjs`, `touch-fn.tmp.mjs`, `touch-one.tmp.mjs`, `touch-profile.tmp.mjs`.

### 3.1 The legacy Seerah page — deliberately retired, not lost

`client/src/pages/SeerahPage.tsx` existed in `main`'s own history (last touched
by `ad192ed`) and was deleted by `7d14a7f`. It was never mounted at `bf26b9d`:
`client/src/App.tsx` routed `/seerah` to
`@/visual-golden/pages/SeerahPage` both before and after the deletion. The
branches simply still carry the pre-deletion tree.

### 3.2 `SeerahTimelineGallery` — added to main, then replaced on purpose

History across all refs:

```text
git log main --oneline -- client/src/visual-golden/components/seerah/SeerahTimelineGallery.tsx
79329fb feat(seerah/atlas): interactive Ghazawat battle arrays + fixed atlas stage   (removal)
c7850a0 fix(backlog-7-12): six genuine client fixes + regression locks + 39/39 E2E
c68e004 feat: REF-17/REF-32 Seerah timeline gallery at /seerah                       (addition)
```

The gallery was added to `main` in `c68e004` and removed from `main` in
`79329fb`, which replaced it with the interactive Ghazawat arrays and the fixed
atlas stage. In the branches, the gallery is referenced only by the retired
legacy page (`git grep SeerahTimelineGallery feat/kids-reading-v2` → the
component, the dead page, and historical ledger JSON). `main` ships a richer
equivalent on the live page: `SeerahJourneyTheatre` over `SEERAH_JOURNEY_STOPS`
(`visual-golden/pages/SeerahPage.tsx`).

**Disposition:** superseded, not stranded. Reintroducing it would add a dead
component and a second, decorative timeline next to the interactive journey
theatre the product already presents. Preserved on its branches; not merged.

### 3.3 `feat/kids-reading-v2` — its content is already in main

The two non-patch-equivalent commits are `2c7549f` (the 45-story reading
transformation) and `6979cde` (evidence/docs). Content comparison against main:

```text
git diff --stat main feat/kids-reading-v2 -- shared/kids-stories client/.../StoryTheatre.tsx
 .../components/present/StoryTheatre.tsx | 712 ++++----   (main is newer, larger)
 1 file changed, 239 insertions(+), 473 deletions(-)
```

- `shared/kids-stories/*` (types, index, and all five story files) are
  **identical** between the branch and `main` — the 45-story corpus is already
  integrated.
- `scripts/kids-story-content.test.ts` is **identical** — the corpus test is
  already integrated.
- `client/src/visual-golden/components/present/StoryTheatre.tsx` differs only
  in that **main is the newer implementation** (the branch's copy is the
  earlier revision that main later rewrote).
- `client/.../art/stories/*.jpg` and `manifest.json` are present in `main`.

**Disposition:** fully integrated. The only branch-only material is the retired
legacy page, the superseded gallery, and seven temp probes.

## 4. Branch archive value

The historical branches are worth keeping as archaeology (they show the
pre-`79329fb` gallery and the pre-`7d14a7f` legacy page), and the rules forbid
deleting them. Nothing in them is required by the current product.

## 5. What was preserved in this audit

No branch was deleted. No history was rewritten. No force-push occurred. The
audit's own fixes were committed as new commits on `main` (see
`docs/audit/FINAL_PRODUCTION_READINESS_REPORT.md`).

## 6. Limitation

Only this machine's worktree was reachable (`git worktree list --porcelain`,
one entry). Other clones, if any exist elsewhere, could not be inspected and
are recorded as unverified rather than claimed absent.

## 7. Re-audit — 2026-12-08 (main `70f0540`)

Re-measured after the mushaf fitting work, with a stricter test than commit
counting: a branch can only strand work if it carries a path that `main` does
not have at all.

```text
git rev-list --count main..<branch>
git diff --name-status main...<branch>   # "A" rows vs. the working tree
git stash list ; git worktree list
```

| Branch | ahead of main | branch-only paths | paths missing from main |
| --- | ---: | ---: | ---: |
| `archive/batch1b-pixel-parity` | 0 | 0 | 0 |
| `archive/batch3-product-completeness` | 1 | 1 | 0 |
| `feat/batch1-visual-parity` | 0 | 0 | 0 |
| `feat/batch1b-pixel-parity` | 0 | 0 | 0 |
| `feat/batch3-product-completeness` | 1 | 1 | 0 |
| `feat/kids-reading-v2` | 2 | 124 | 0 |
| `feat/education-modernization` | 0 | 0 | 0 |
| `feat/kids-story-garden` | 0 | 0 | 0 |
| `audit/visual-responsive` | 0 | 0 | 0 |

- The single `batch3` path is `scripts/sadi-tafsir-honest-null.test.ts`, which
  already exists on `main`; its two claimed edits are to the retired
  `client/src/pages/SeerahPage.tsx` and `client/src/pages/SourcesPage.tsx`, and
  the live pages already carry the honest null state.
- All 124 branch-only paths in `feat/kids-reading-v2` exist on `main`; the
  branch's `KidsPage.tsx`/`StoryTheatre.tsx` are the earlier revisions that
  `main` later rewrote and grew, so merging it would remove working features.
- No stashes. Two worktrees: this one and
  `K:/Knoux Projects/YaRasoolAllah/ya-visual-audit`
  (`audit/visual-responsive`, merged, clean).

**Conclusion:** no branch holds unique shipping code. Nothing was merged,
deleted or force-pushed; the branches remain as archaeology.
