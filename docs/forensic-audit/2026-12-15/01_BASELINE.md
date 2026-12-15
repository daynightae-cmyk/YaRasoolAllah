# 01_BASELINE.md — القياسات المقيسة واللقطات
## Ya Rasool Allah · 2026-12-15T13:17:01+04:00

---

## 1. لقطات Git (Git Snapshots)

| القياس | القيمة | المصدر |
|--------|--------|--------|
| HEAD (local) | `687ea4fc3304bba24e7936b597fe3569ddceccb3` | `git rev-parse HEAD` |
| HEAD branch | `feat/ingestion-engine-20261213` | `git rev-parse --abbrev-ref HEAD` |
| origin/main | `dfb2f77e5ffa12c079855984f6104d1e52d45dfc` | `git rev-parse origin/main` |
| أHEAD ahead of origin/main | 8 commits | `rev-list --count origin/main..HEAD` |
| HEAD behind origin/main | 46 commits | `rev-list --count HEAD..origin/main` |
| commits on origin/main | 777 | `rev-list --count origin/main` |
| commits all refs | 910 | `rev-list --all --count` |
| First commit | `2026-09-23 1bfa84ae chore: import Al-Mubeen legacy baseline` | `log --reverse origin/main` |
| Last commit origin/main | `2026-12-15 dfb2f77e Merge PR #166` | `log -1 origin/main` |
| Local branches | 49 | `for-each-ref refs/heads` |
| Remote branches | 47 | `for-each-ref refs/remotes` (excl HEAD) |
| Tags | 2 | `for-each-ref refs/tags` |
| Worktrees | 8 | `worktree list --porcelain` |
| Stashes | 0 | `stash list` |
| Dirty files (tracked) | 6 modified | `status --porcelain=v2` |
| Untracked files | 153 (excl audit dir) | `ls-files --others --exclude-standard` |
| .git size | 943.6 MB | `du -sh .git` |
| Bundle size | 916.6 MB | `bundle create --all` |
| Bundle SHA256 | `7416C28408B479B00598BA818D976CB6937536D7AA1F9FE07CDC711635BFC2CC` | `Get-FileHash` |
| Bundle verify | PASS | `bundle verify` |

---

## 2. الفروع — انحراف وتصنيف (من T01/T03)

### فروع بأعمال فريدة (UniqueCommits > 0)

| الفرع | Ahead | Behind | UniqueCommits | TreeEqual | التصنيف |
|--------|-------|--------|---------------|-----------|----------|
| feat/kids-yra08-noscroll-20261212 | 8 | 49 | 8 | False | UNIQUE_COMMITS |
| seerah-universe-safety/20261214T031416Z-687ea4fc3304 | 6 | 46 | 4 | False | UNIQUE_COMMITS |
| feat/ingestion-engine-20261213 | 6 | 46 | 4 | False | UNIQUE_COMMITS |
| feat/seerah-living-rebuild-20261212 | 5 | 46 | 4 | False | UNIQUE_COMMITS |
| fix/green-production-20261213 | 4 | 43 | 4 | False | UNIQUE_COMMITS |
| feat/liberate-sources-library-anee-20261213 | 3 | 47 | 3 | False | UNIQUE_COMMITS |
| docs/preserve-audit-reference-ledgers-20261213 | 2 | 43 | 2 | False | UNIQUE_COMMITS |
| recovery/visual-noscroll-20261211 | 2 | 49 | 2 | False | UNIQUE_COMMITS |
| feat/production-parity-20261214 | 2 | 41 | 2 | False | UNIQUE_COMMITS |
| rescue/wip-one-viewport-20261211 | 1 | 49 | 1 | False | UNIQUE_COMMITS |
| recovery/kids-ref05-evidence-20261209 | 1 | 93 | 1 | False | UNIQUE_COMMITS |
| recovery/seerah-terrain-render-base-20261130 | 1 | 258 | 1 | False | UNIQUE_COMMITS |
| recovery/host-reinstall-handoff-20260926 | 1 | 591 | 1 | False | UNIQUE_COMMITS |
| recovery/seerah-terrain-render-variants-20261130 | 1 | 266 | 1 | False | UNIQUE_COMMITS |
| recovery/institution-shell-checkpoint-20261213 | 1 | 48 | 1 | False | UNIQUE_COMMITS |
| preserve/institution-shell-amended-20261214 (remote only) | 1 | 48 | 1 | False | UNIQUE_COMMITS |

### فروع مدمجة/مطابقة (TreeEqual=true أو UniqueCommits=0 مع Merged=true)

| الفرع | Ahead | Behind | Merged | التصنيف |
|--------|-------|--------|--------|----------|
| main | 0 | 0 | True | TREE_IDENTICAL |
| feat/seerah-universe-p03-scene-manifest-20261215 | 0 | 0 | True | TREE_IDENTICAL |
| docs/v04-p02a-production-20261215 | 0 | 1 | True | TREE_IDENTICAL |
| feat/content-database-p02 | 0 | 30 | True | PATCH_EQUIVALENT |
| feat/content-mirror-quran-search-20261215 | 0 | 24 | True | PATCH_EQUIVALENT |
| feat/ingestion-engine-mainline-20261213 | 0 | 41 | True | PATCH_EQUIVALENT |
| feat/seerah-inline-station-mainline-20261213 | 0 | 43 | True | PATCH_EQUIVALENT |
| feat/seerah-universe-eye-p02-20261215 | 0 | 9 | True | PATCH_EQUIVALENT |
| perf/quran-search-single-roundtrip | 0 | 15 | True | PATCH_EQUIVALENT |
| perf/content-mirror-substring-index-20261215 | 0 | 19 | True | PATCH_EQUIVALENT |
| feat/seerah-universe-p01-20261214 | 0 | 36 | True | PATCH_EQUIVALENT |
| feat/seerah-universe-p02a-tour-harness-20261215 | 0 | 5 | True | PATCH_EQUIVALENT |
| feat/content-mirror-library-search-20261215 | 0 | 26 | True | PATCH_EQUIVALENT |

### فروع recovery فقط (EquivalentCommits=1، UniqueCommits=0) — عمل ممتص

| الفرع | Behind | EquivalentCommits |
|--------|--------|-------------------|
| recovery/library-localization-20260924 | 591 | 1 |
| recovery/kids-oasis-checkpoint-20261204 | 213 | 1 |
| recovery/kids-local-tools-20261203 | 224 | 1 |
| recovery/main-visual-wip-snapshot-20261205 | 211 | 1 |
| recovery/batch3-honest-tafsir-20261130 | 266 | 1 |
| recovery/daily-wing-checkpoint-20261203 | 227 | 1 |
| recovery/backlog-fixes-checkpoint-20261204 | 219 | 1 |
| fix/vercel-api-entry-extension | 68 | 1 |
| fix/prod-content-probe-secret-hygiene | 46 | 1 |
| fix/google-oauth-default-redirect | 67 | 1 |
| feat/public-pages-20261213 | 46 | 1 |
| feat/institution-shell-20261212 | 48 | 1 |
| recovery/home-hero-gate-fix-20261205 | 209 | 1 |
| docs/audit-20261214-postmerge | 40 | 1 |

---

## 3. Worktrees — تصنيف (من T02)

| worktree | المسار | الفرع | HEAD | Dirty | Untracked | ملاحظات |
|----------|--------|-------|------|-------|-----------|---------|
| base (main) | `K:\Knoux Projects\YaRasoolAllah\Base` | feat/ingestion-engine-20261213 | 687ea4fc | 6 mod | 153 | العمل الحالي |
| audit-recovery | `...\_worktrees\audit-recovery` | docs/preserve-audit-reference-ledgers-20261213 | d3f5dd84 | 0 | 0 | نظيف |
| green-production | `...\_worktrees\green-production` | fix/green-production-20261213 | 539994a9 | 3 | 11 | عمل غير مرتكب |
| ingestion-mainline | `...\_worktrees\ingestion-mainline` | docs/p02e-quran-search-roundtrip-evidence-20261215 | 298323cb | 0 | 0 | **على فرع docs!** |
| main-verification | `...\_worktrees\main-verification-20261213` | feat/seerah-universe-p03-scene-manifest-20261215 | dfb2f77e | 8 | 6 | حذف كبير في WorldSceneRegistry |
| public-pages | `...\_worktrees\public-pages` | feat/public-pages-20261213 | d177d2ec | 0 | 0 | نظيف |
| seerah-inline-mainline | `...\_worktrees\seerah-inline-mainline` | feat/seerah-inline-station-mainline-20261213 | f6c550ab | 0 | 0 | نظيف |
| seerah-universe-p01 | `...\_worktrees\seerah-universe-p01-20261214` | feat/seerah-universe-p01-20261214 | 318621b8 | 0 | 0 | نظيف |

---

## 4. قرص — أحجام المجلدات (من T04)

| المجلد | الحجم (MB) | الفئة | الإجراء |
|--------|------------|--------|---------|
| node_modules | 500.1 | CACHE | SAFE_DELETE |
| dist | 233.2 | BUILD_OUTPUT | SAFE_DELETE |
| artifacts | 717.2 | EVIDENCE | REVIEW |
| .cache | 0 | CACHE | SAFE_DELETE |
| .qoder-input-files | 2.4 | DATA_SOURCE | KEEP |
| .qoder-input-images | 3.9 | DATA_SOURCE | KEEP |
| client/public/data/hadith/ | N/A | DATA_SOURCE | KEEP_EXPLICIT |
| _data-staging/ | N/A | DATA_SOURCE | KEEP_EXPLICIT |
| YRA_ULTIMATE_MULTIPLATFORM_PACK/ | N/A | BACKUP | KEEP_EXPLICIT |
| .git | 943.6 | BACKUP | KEEP (needs gc) |
| coverage | 0 | EVIDENCE | NOT_FOUND |
| playwright-report | 0 | EVIDENCE | NOT_FOUND |
| test-results | 0 | EVIDENCE | NOT_FOUND |
| _worktrees | 0 | BACKUP | NOT_FOUND (mounted elsewhere) |
| _recovery | 0 | BACKUP | NOT_FOUND (mounted elsewhere) |

**إجمالي قابل للاسترداد آمن:** 733.3 MB  
**يتطلب مراجعة قبل الحذف:** 1,660.8 MB

---

## 5. البناء والاختبارات (من T05/T06/T07)

| الأمر | Exit Code | المدة | النتيجة |
|--------|-----------|-------|---------|
| npm run check | 0 | 17s | PASS |
| npm run lint | 0 | 27s | PASS (1 warning فقط) |
| npm run test:p0 | 1 | 75s | FAIL (1 fail / 1180 pass / 0 skipped) |
| npm run build | 0 | 95s | PASS (233 MB dist، 4 chunks > 500KB) |

### أكبر 5 chunks في البناء

| الملف | الحجم (KB) | gzip (KB) |
|--------|------------|-----------|
| review-gates-CBJ5B0Af.js | 12,033 | 806 |
| index-3tfjB68L.js | 3,668 | 316 |
| quranCorpus-7utK-eAh.js | 1,169 | 267 |
| draco_decoder-fzg4nYZr.js | 703 | N/A |
| KidsTVRoom-BAdhhA0l.js | 469 | 63 |

---

## 6. الأمن (من T11) — ملخص إشارات حمراء

| # | الإشارة | التصنيف |
|---|---------|----------|
| 1 | NVIDIA Assistant rate-limit مفقود | P0 |
| 2 | JWT بلا إبطال (revocation) | P0 |
| 3 | RLS معطّل في PostgreSQL | P0 |
| 4 | SSRF محتمل في ingestion | P0 |
| 5 | لا CSRF صريح للمسارات المعتمدة على الكوكي | P1 |
| 6 | ثغرات High في tar/vite (dev/build فقط) | P1 |

---

## 7. البيانات (من T12) — ملخص فجوات حرجة

| المورد | الحالة | الفجوة |
|---------|--------|--------|
| Quran Arabic | VERIFIED | — |
| Quran Translations (QuranEnc) | PARTIAL | NOT_ACQUIRED |
| Tafsir | NOT_VERIFIED | لا import |
| Hadith Collections | VERIFIED_READ | — |
| Hadith Records (client) | PARTIAL | 34,153 local-only، DB empty |
| Hadith Samples (DB) | VERIFIED | 4 فقط، blocker=editorial_review |
| Seerah Records | PARTIAL | 0/206 توقيع بشري |
| Library Works | PARTIAL | metadata-only، 0 PDF/IIIF |
| Manuscripts/IIIF | BLOCKED | 403/502 historical |
| Children Stories | PARTIAL | 0 media rights-cleared |
| Audio/Recitation | PARTIAL | streaming-only |
| Media/Noor | PARTIAL | candidate only |
| Rights Ledger | 13 entries | **0 assets cleared** |

---

## 8. CI/CD والإنتاج (من T14)

| العنصر | القيمة | الحالة |
|--------|--------|--------|
| آخر CI أخضر على origin/main | run 48684137153 (2026-12-11) | SUCCESS |
| CI على HEAD المحلي (687ea4fc) | NOT RUN | BLOCKED |
| آخر deployment موثق | `dpl_Gz1uYjQE3LeAFQM8qwyKYoneeG7x` على `666ab7b1` | HISTORICAL |
| production SHA الحالي | **غير قابل للتحقق** | BLOCKED_VERIFICATION |
| إنتاج يخدم | نعم (جميع endpoints 200) | HEALTHY |
| Vercel token متاح | لا | MISSING |

---

## 9. الوثائق (من T15) — Baselines منقضية

| الملف | الادعاء | الواقع | التصنيف |
|--------|---------|--------|----------|
| MASTER_EXECUTION_PROMPT.md | HEAD=6654aa3b | HEAD=687ea4fc | **STALE P0** |
| MASTER_EXECUTION_PROMPT.md | origin/main=same | origin/main=dfb2f77e | **STALE P0** |
| MASTER_EXECUTION_PROMPT.md | tree clean | 6 mod + 153 untracked | **STALE P0** |
| MASTER_EXECUTION_PROMPT.md | CI على HEAD أخضر | CI على HEAD لم يُشغل | **STALE P0** |
| 01_MASTER_AUDIT_REPORT.md | نفس البيانات | نفس البيانات القديمة | **STALE P0** |
| docs/v04-* / owner-decision-register-p02d | موجودة | في remote branches فقط | MISSING |

---

## 10. توحيد المستودع (من T16)

| البند | الحالة | ملاحظات |
|--------|--------|---------|
| Lockfile | single (package-lock.json) | OK |
| tsconfig | single (root) | OK |
| Build entry points | 6 | Web/Android/Desktop/Vercel/Content/Ingestion |
| Deploy targets | 3 | Vercel + Android + Desktop |
| Data duplication | **3 copies** | data-sources/ + client/public/data/ + dist/public/data/ |
| Script duplication | 7 build scripts + 50+ smoke scripts | لا منسق |
| Artifacts in build path | YES | artifacts/ not fully gitignored |
| ADRs proposed | 4 | Build orchestration, Artifacts policy, Data flow, Desktop separation |

---

## 11. بيئة التشغيل

| المكون | الإصدار |
|----------|---------|
| Node.js | v24.21.0 |
| npm | 11.19.0 |
| Git | 2.56.0.windows.2 |
| OS | Windows 10/11 (DESKTOP-VQKU9P8) |
| Disk K: free | 4.56 GB |
| Disk D: free | 7.38 GB |