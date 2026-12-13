# 15 — FINAL EVIDENCE INDEX
## فهرس الأدلة القابلة لإعادة التشغيل

**التاريخ:** 2026-12-11
**القاعدة:** كل صف يجيب: ما الدليل؟ أين؟ كيف يُعاد؟ ما حالته؟

---

## 1. Git والحوكمة

| ID | الدليل | المسار/الأمر | الحالة |
|---|---|---|---|
| E-G01 | HEAD = origin/main | `git rev-parse HEAD origin/main` | VERIFIED |
| E-G02 | شجرة tracked نظيفة | `git status --short --branch` | VERIFIED |
| E-G03 | لا stashes | `git stash list` | VERIFIED |
| E-G04 | الفروع البعيدة | `git ls-remote --heads origin` | VERIFIED (3) |
| E-G05 | patch-equivalence | `git cherry main <sha>` | VERIFIED (`-`) |
| E-G06 | 65 refs محفوظة | `git for-each-ref refs/review refs/recovery refs/cline refs/codex` | VERIFIED |
| E-G07 | حماية main | `gh api repos/.../branches/main/protection` | VERIFIED |
| E-G08 | لا PRs مفتوحة | `gh pr list --state open` | VERIFIED |
| E-G09 | تاريخ الكوميتات | `git log --oneline -20` | VERIFIED |
| E-G10 | الفرع المحفوظ | `git log origin/recovery/visual-noscroll-20261211` | VERIFIED (`fd29baf8`) |

## 2. الجودة

| ID | الدليل | المسار/الأمر | الحالة |
|---|---|---|---|
| E-Q01 | typecheck | `npm run check` | PASS |
| E-Q02 | P0 suites | `npm run test:p0` | PASS 1,166 |
| E-Q03 | build | `npm run build` | PASS |
| E-Q04 | lint | `npm run lint` | 0 errors/1 warning |
| E-Q05 | sources | `npm run validate:sources` | PASS |
| E-Q06 | seerah | `npm run review:seerah` | 0/206 signed |
| E-Q07 | CI quality | run `48684137153` | success |
| E-Q08 | CI visual | run `48684137187` | success |
| E-Q09 | audit | `npm audit --omit=dev` | 0 vulns (تاريخي) |

التفاصيل: `evidence/2026-12-11-quality-gates.md`.

## 3. الإنتاج

| ID | الدليل | المسار/الأمر | الحالة |
|---|---|---|---|
| E-P01 | health | GET `/api/health` | 200 · postgres |
| E-P02 | auth methods | GET `/api/auth/methods` | password/passkey/biometric؛ Google/phone false |
| E-P03 | surahs | GET `/api/content/surahs` | 114 |
| E-P04 | ayahs | GET `/api/content/surahs/1/ayahs` | 200 · نص |
| E-P05 | hadith collections | GET `/api/content/hadith/collections` | 6 |
| E-P06 | hadith status | GET `/api/content/hadith/status` | 4 samples · false |
| E-P07 | hadith search | GET `…/search?q=mercy` | `[]` |
| E-P08 | library search | GET `…/library/search?q=history` | 503→200 |
| E-P09 | knowledge | GET `/api/content/knowledge` | 11 |
| E-P10 | google | GET `/api/auth/google/start` | 501 |
| E-P11 | daily legacy | GET `/api/daily-verse` | 410 |
| E-P12 | sitemap/robots | GET `/sitemap.xml` `/robots.txt` | 200 |
| E-P13 | headers | HEAD `/` | HSTS · Vercel |
| E-P14 | deployment SHA | Vercel token | **BLOCKED** |

التفاصيل: `evidence/2026-12-11-production-probes.md`.

## 4. البيانات

| ID | الدليل | المسار | الحالة |
|---|---|---|---|
| E-D01 | 114/6,236 | `/api/content/surahs` + ayahs | LIVE |
| E-D02 | deep Quran 31/31 | `artifacts/production-audit-20261210/evidence/…E-157` | VERIFIED_READ |
| E-D03 | client hadith 34,153 | `client/public/data/hadith/index.json` | VERIFIED_READ |
| E-D04 | DB samples 4 | `hadith/status` | VERIFIED |
| E-D05 | library works 9,129 | historical audit + API | PARTIAL |
| E-D06 | seerah 206 / 0 signed | `review:seerah` | PARTIAL |
| E-D07 | sources 21/13/59/150/20 | `validate:sources` | VERIFIED |
| E-D08 | 7 GLB / 0 anim | `scripts/world-assets.test.ts` | PASS |
| E-D09 | staging 341/341 SHA | `_data-staging/00_MASTER_INDEX` | VERIFIED |
| E-D10 | media 0 cleared | `validate:sources` + registry | VERIFIED |

## 5. البصريات

| ID | الدليل | المسار | الحالة |
|---|---|---|---|
| E-V01 | 11 approved | `artifacts/visual-references/approved/` | VERIFIED |
| E-V02 | 01–10 byte match | RAR + `K:\New Folder` | VERIFIED |
| E-V03 | 11 provenance | OWNER_PACK `08_children` | VERIFIED (MAD 0.0) |
| E-V04 | YRA 08 target | `D4A33543…` | VERIFIED |
| E-V05 | kids conflict | MAD 76.03 | VERIFIED |
| E-V06 | main parity | `artifacts/visual-parity-main-20261211/report.json` | PARTIAL |
| E-V07 | bodyH | `artifacts/preview/before-report.json` | VERIFIED |
| E-V08 | WIP after | `artifacts/preview/after-*` | PRESERVED |

## 6. العمل الفريد

| ID | الدليل | المسار | الحالة |
|---|---|---|---|
| E-U01 | recovery branch | `origin/recovery/visual-noscroll-20261211` | PRESERVED_PUSHED_GREEN |
| E-U02 | PR-25 remnants | `_recovery/PR-25-base44-20261210/` | PRESERVED_BLOCKED |
| E-U03 | PR-67 metadata | `_recovery/PR-67-openiti-20261210/` | RIGHTS_BLOCKED |
| E-U04 | PR refs | `_recovery/pr-refs-20261210/` | PRESERVED |
| E-U05 | staging | `_data-staging/` | PRESERVED |
| E-U06 | worlds | `_world-experience-staging/` | PRESERVED |
| E-U07 | NVIDIA eval | `YRA_INTERNAL_NVIDIA_EVAL/` | PRESERVED |
| E-U08 | owner pack | `YRA_ULTIMATE_MULTIPLATFORM_PACK/` | PRESERVED |

## 7. المحادثات

| ID | الدليل | المسار | الحالة |
|---|---|---|---|
| E-C01 | Export A | `C:\Users\day night\OneDrive\Desktop\chat_2026-12-11_22-02.md` | READ |
| E-C02 | Export B | `…\تصميم_قسم_عظيم_2026-12-11_22-02.md` | READ |
| E-C03 | Qoder export | `.qoder-input-files/4ebc…md` | READ |
| E-C04 | MiniMax master | `.qwenwork/.../pasted_1796952287443_nc0padr.txt` | READ |
| E-C05 | Continuation | `.qwenwork/.../pasted_1796949352811_owrf869.txt` | READ |
| E-C06 | Handoff | `.qwenwork/.../pasted_1796948220686_ijwpenh.txt` | READ |
| E-C07 | Final prompt | `.qoder-input-files/f03d…txt` | READ |

## 8. الحزم والأحجام

| ID | الدليل | القيمة |
|---|---|---|
| E-B01 | review-gates | 10,540.62KB / 805.61KB gzip |
| E-B02 | index | 565.38KB / 182.26KB gzip |
| E-B03 | quranCorpus | 668.14KB / 266.63KB gzip |
| E-B04 | three-runtime | 762.39KB / 195.86KB gzip |
| E-B05 | KidsTVRoom | 629.44KB / 79.29KB gzip |
| E-B06 | LivingSeerahWorld | 353.54KB / 113.86KB gzip |

## 9. ما ليس في الفهرس (لأنه غير موجود)

- تقرير Vercel deployment حقيقي لهذه الجلسة.
- صور mobile/RTL/LTR/light.
- Lighthouse/Web Vitals.
- تقرير axe.
- توقيع سيرة بشري.
- سجل حقوق وسائط.
- فحص gitleaks كامل.
- build Android/Desktop.

**هذه ليست قائمة «سيُفعل لاحقًا»؛ هي قائمة «لا يُدّعى الآن».**
