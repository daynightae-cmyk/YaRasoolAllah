# Post-push Git Reality — YaRasoolAllah

Audit date: 2026-12-06 (local machine `K:\Knoux Projects\YaRasoolAllah\Base`).
Every value below was read from the repository, not from a previous report.

## 1. Remote truth (full 40-character SHA)

```text
git ls-remote origin refs/heads/main
587ddee388394de22af4f12eb1c8d774b597f49f  refs/heads/main
```

| Ref | SHA |
| --- | --- |
| `HEAD` | `587ddee388394de22af4f12eb1c8d774b597f49f` |
| `main` | `587ddee388394de22af4f12eb1c8d774b597f49f` |
| `origin/main` | `587ddee388394de22af4f12eb1c8d774b597f49f` |
| `origin/HEAD` | → `origin/main` |

`git status --porcelain=v2 --branch` reported:

```text
# branch.oid 587ddee388394de22af4f12eb1c8d774b597f49f
# branch.head main
# branch.upstream origin/main
# branch.ab +0 -0
```

So: local and remote are identical, and no new commit appeared after `587ddee`
at the start of this audit.

## 2. Working tree, worktrees, stash

| Check | Result |
| --- | --- |
| `git status` | clean (0 entries) |
| `git worktree list --porcelain` | one worktree: this one, HEAD `587ddee`, branch `main` |
| `git stash list` | empty |
| `git rev-parse --show-toplevel` | `K:/Knoux Projects/YaRasoolAllah/Base` |
| `git rev-parse --git-common-dir` | `.git` |

No other clone or linked worktree was reachable from this machine. That is a
recorded limitation, not a claim that none exist.

## 3. Commit ancestry

```text
* 587ddee (HEAD -> main, origin/main, origin/HEAD) feat(atlas): name the station in the walk position line
* 2ca4764 test(relationships): measure the scholars map from its own registry; docs: record the wing sweep
* 97ea6d4 feat(atlas): paint every recorded station, declare multi-place routes, walk them in order
* 7d14a7f fix(seerah): cite what the record holds and restore the governed works rail
* 26e429c fix(quran): keep the page corner clickable and bound every provider wait
* e5dceba fix(atlas,noor,routing): keep every Atlas place tappable, make the theatre honest, name the public portal
* bf26b9d fix(terrain): keep observer out of scenery and lock every stage to one viewport
```

`e5dceba` is the first commit after the historical baseline `bf26b9d`; the six
commits above it are the pushed sequence. All were pushed directly to `main`
(`bf26b9d..587ddee main -> main`); none of them came through a pull request.

## 4. Branch inventory (local + remote)

| Branch | ahead of main | behind main | Unique files vs main |
| --- | ---: | ---: | --- |
| `archive/batch1b-pixel-parity` | 0 | 83 | legacy Seerah page + gallery (3) |
| `archive/batch3-product-completeness` | 1 | 89 | legacy Seerah page + gallery (3) |
| `feat/batch1-visual-parity` | 0 | 87 | legacy Seerah page + gallery (3) |
| `feat/batch1b-pixel-parity` | 0 | 83 | legacy Seerah page + gallery (3) |
| `feat/batch3-product-completeness` | 1 | 89 | legacy Seerah page + gallery (3) |
| `feat/education-modernization` | 0 | 34 | legacy Seerah page + gallery (3) |
| `feat/kids-reading-v2` | 2 | 41 | same 3 + 7 throwaway `*.tmp.mjs` probes |
| `feat/kids-story-garden` | 0 | 51 | same 3 + 7 throwaway `*.tmp.mjs` probes |

`git log --cherry-pick --right-only --no-merges main...<branch>` found unique
commits only on `feat/kids-reading-v2` (2). `archive/batch3-product-completeness`
is one commit ahead by count but patch-equivalent: its change is already in
`main` as `ad192ed`.

Disposition of that "unique" material is recorded in
`docs/audit/UNMERGED_UNIQUE_WORK.md`. No branch was deleted or rewritten.

## 5. CI reality (GitHub Actions)

`gh run list` for the pushed SHAs:

| Workflow | SHA | Conclusion |
| --- | --- | --- |
| Quality Gates | `bf26b9d` | **success** |
| Visual Golden Verify | `bf26b9d` | **success** |
| Quality Gates | `2ca4764` | **failure** |
| Visual Golden Verify | `2ca4764` | **failure** |
| Quality Gates | `587ddee` | **failure** |
| Visual Golden Verify | `587ddee` | **failure** |

The push succeeded while CI was **red**. Root causes (both real, both fixed in
this audit — see `docs/audit/FINAL_PRODUCTION_READINESS_REPORT.md`):

1. **Quality Gates** — `npm run lint` failed on
   `scripts/capture-atlas-narrative-walk.mjs:30,51`: `document` and
   `innerWidth` are used inside `page.evaluate` without ESLint globals.
2. **Visual Golden Verify** — `smoke-visual-golden.mjs` timed out waiting for
   the linked Atlas place. Root cause was a product defect, not a flaky
   harness: the Atlas places map selected `places[0]` on every mount-time
   reset, so the Seerah → Atlas deep link `/atlas?place=<node>` landed on
   مكة المكرمة with a rewritten address.

## 6. Deployment reality

| Probe | Result |
| --- | --- |
| `https://yarasoolallah.it.com` | `308` → `https://www.yarasoolallah.it.com` |
| `https://www.yarasoolallah.it.com` | `200` (2,526 bytes shell) |
| `https://www.yarasoolallah.it.com/api/health` | `503` |
| `https://www.yarasoolallah.it.com/api/content/hadith/status` | `200` (913 bytes) |

The static client and the governed public-content API are live. The main API
answers the documented `RUNTIME_CONFIG_MISSING` 503 because `DATABASE_URL` and
`JWT_SECRET` are not configured in the production environment. Detail in
`docs/audit/SECURITY_AND_DEPLOYMENT_READINESS.md`.

## 7. Evidence

- Commands and outputs are reproduced in the commits and in
  `docs/audit/SIX_COMMITS_VERIFICATION.md`.
- CI runs: `47649390553` (Quality, 587ddee), `47649390588` (Visual Golden,
  587ddee), `47649143912` / `47649143908` (2ca4764), and the green baseline
  runs for `bf26b9d`.