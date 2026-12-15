# 07_CONFLICTS.md — التعارضات وقراراتها
## Ya Rasool Allah · 2026-12-15

---

## 1. تعارضات كود (Merge Conflicts متوقعة)

| # | الملف | الفروع المتعارضة | طبيعة التعارض | القرار المقترح | MergeOrder |
|---|--------|------------------|----------------|----------------|------------|
| C-001 | `client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts` | feat/ingestion-engine-20261213, feat/seerah-living-rebuild-20261212, seerah-universe-safety/..., fix/green-production-20261213 | **4 فروع تعدل نفس الملف** (حذف 194 سطر في safety، تغييرات في غيرهم) | دمج safety branch أولاً (حذف متعمد)، ثم تطبيق تغييرات ingestion/seerah-living كـ patches فوق النسخة المنظفة | 1 |
| C-002 | `client/src/visual-golden/components/seerah/world/world-types.ts` | نفس 4 فروع أعلاه | تعديلات نوعية متوافقة غالباً | دمج مع C-001؛ مراجعة types بعد الحذف | 1 |
| C-003 | `client/src/visual-golden/lib/seerah/universe-shell.ts` | نفس 4 فروع | تغييرات في shell runtime | دمج مع C-001؛ اختبار تكامل 3D | 1 |
| C-004 | `client/src/visual-golden/pages/SeerahWorldPage.tsx` | feat/ingestion-engine, seerah-living, safety, green-production, base (HEAD) | **5 مصادر** تعدل الصفحة الرئيسية | قاعدة: safety branch (الحذف) → green-production (إصلاحات بصري) → ingestion/seerah-living (ميزات) → base (تعديلات حالية) | 1 |
| C-005 | `client/src/components/kids/NoScrollProvider.tsx` | feat/kids-yra08-noscroll-20261212, recovery/visual-noscroll-20261211 | تنفيذان مختلفان لنفس الميزة | اعتماد kids-yra08 (أحدث، 8 commits) كـ source of truth؛ recovery للأرشفة فقط | 16 |
| C-006 | `client/src/pages/KidsPage.tsx` | نفس الفرعين أعلاه | تكامل no-scroll في الصفحة | نفس قرار C-005 | 16 |
| C-007 | `vercel.json` | fix/green-production-20261213, feat/production-parity-20261214 | إعدادات production متداخلة | دمج يدوي: headers/security من green-production، rewrites من parity | 4 |
| C-008 | `server/routes.ts` / `server/health.ts` | fix/green-production, feat/production-parity, ingestion-engine | مسارات API وصحة السيرفر | دمج تسلسلي: health.ts أولاً، ثم routes مع اختبار contracts | 4 |

---

## 2. تعارضات بيانات (Data Conflicts)

| # | المورد | النسخ المتعارضة | القرار |
|---|--------|----------------|--------|
| CD-001 | Hadith corpus | 1) `_data-staging/18_IMPORT_PACKAGES/hadith/` (manifested, SHA)<br>2) `client/public/data/hadith/index.json` (34,153 records, committed)<br>3) `dist/public/data/hadith/` (build output, gitignored) | **Canonical = _data-staging** (manifested, versioned).<br>Build step: `_data-staging` → `client/public/data` (committed for serving).<br>Delete dist copy (regenerable). |
| CD-002 | Quran corpus | 1) `_data-staging/18_IMPORT_PACKAGES/quran/quran_corpus_import.json` (Tanzil, cleared)<br>2) `client/public/data/quran/` (serving copy) | Same as CD-001. Canonical = staging. |
| CD-003 | Seerah records | 1) `_data-staging/18_IMPORT_PACKAGES/seerah/seerah_complete_import.json` (206 records)<br>2) DB seeds (migrations 0002) — 4 samples only | Canonical = staging. DB seed يجب أن يستورد من staging مع editorial review. |
| CD-004 | Library works | 1) `_data-staging/18_IMPORT_PACKAGES/library/classical_works_import.json` (9,129 works)<br>2) `client/public/data/library/` (if exists) | Canonical = staging. Metadata-only 선언. |

---

## 3. تعارضات وثائق (Documentation Conflicts)

| # | الملف | الادعاءات المتعارضة | الواقع | القرار |
|---|--------|---------------------|--------|--------|
| DC-001 | MASTER_EXECUTION_PROMPT.md | `HEAD=6654aa3b`, `origin/main=same`, `tree clean` | `HEAD=687ea4fc`, `origin/main=dfb2f77e`, `6 mod + 153 untracked` | **تحديث فوري** للbaseline قبل أي جلسة عمل. أرشفة النسخة القديمة. |
| DC-002 | 01_MASTER_AUDIT_REPORT.md | نفس البيانات القديمة | نفس الواقع | تحديث أو أرشفة مع رابط للتدقيق الحالي (2026-12-15). |
| DC-003 | 10_SECURITY_AUDIT.md | "CSP/frame-ancestors/Permissions-Policy missing" | مسبار 2026-12-15: **جميعها موجودة** | وسم كـ "Historical - Fixed". تحديث أو إضافة ملاحظة تصحيح. |
| DC-004 | SCORECARD-living-k-20261210-clean.md | بطاقة تقييم KNOUX STORE | ملف مشروع آخر في repo YRA | **نقل/حذف**. موثق في T15 كـ MISFILED (U-20). |
| DC-005 | docs/v04-* / owner-decision-register-p02d | موثقة في remote branches | **مفقودة من worktree الحالي** | Checkout إلى worktree الحالي أو توثيق غيابها صراحة في 01_BASELINE. |

---

## 4. تعارضات صلاحيات/حقوق (Rights Conflicts)

| # | المورد | الترخيص | التعارض | القرار |
|---|--------|---------|----------|--------|
| RC-001 | OpenITI metadata (PR-67) | CC BY-NC-SA 4.0 | 9,539 works / 14,107 editions في `_recovery` | **RIGHTS_BLOCKED**. لا نص كامل. فقط metadata للمؤلفات ≤1900 (public domain). Item-level clearance مطلوب. |
| RC-002 | MP3Quran audio | Streaming only | Rehost forbidden | API proxy فقط. لا caching لا offline. |
| RC-003 | QuranEnc translations | Republication terms | Cache مسموح لكن API terms | اتباع shariah-terms لكل إصدار. |
| RC-004 | Hadith (fawazahmed0) | Unlicense (public domain) | Client corpus 34k غير موثق إنتاجيًا | استيراد مع attribution؛ وسم source بوضوح. |

---

## 5. قرارات ملزمة للإصلاح (Binding Decisions)

| القرار | الوصف | السند |
|---------|--------|--------|
| **DEC-001** | دمج safety branch أولاً (WorldSceneRegistry الحذف) | C-001: الحذف متعمد ومختبر محليًا |
| **DEC-002** | kids-yra08-noscroll هو source of truth للـ no-scroll | C-005: 8 commits فريدة؛ recovery أرشفة فقط |
| **DEC-003** | `_data-staging` هو المصدر القانوني الوحيد للبيانات | CD-001..004: manifested مع SHA؛ حقوق موثقة |
| **DEC-004** | MASTER_EXECUTION_PROMPT يجب تحديثه قبل أي إصلاح | DC-001: baseline كاذب = خطر تشغيلي P0 |
| **DEC-005** | لا merge لأي فرع recovery/* دون مراجعة حقوق/مراجعة | RC-001, T03-006: OpenITI CC BY-NC-SA محجوب |
| **DEC-006** | artifacts/ يُضاف إلى .gitignore (باستثناء evidence موثقة) | T04-004, T16-004: 717 MB خطر دخول التاريخ |
| **DEC-007** | Production deploy فقط بعد `HEAD == origin/main` + CI green + Vercel proof | T14-001..003: فجوة تحقق حرجة |
| **DEC-008** | Security P0s (NVIDIA rate-limit, JWT revocation, RLS, SSRF) = gate للإصلاح | T11-001..004, T13-001..004: مخاطر حرجة مكشوفة |

---

## 6. مصفوفة حل التعارضات (Resolution Matrix)

| الملف | استراتيجية الدمج | المسؤول | الاختبار |
|--------|------------------|---------|----------|
| WorldSceneRegistry.ts | Safety branch base → patches | WP-01 (MergeOrder 1) | `npm run test:p0` + visual parity |
| world-types.ts | Same as above | WP-01 | TypeScript check |
| universe-shell.ts | Same as above | WP-01 | 3D scene load test |
| SeerahWorldPage.tsx | Layered: safety → green-prod → features | WP-01 | Visual regression |
| NoScrollProvider.tsx | kids-yra08 wins | WP-01 (MergeOrder 16) | No-scroll test + a11y |
| vercel.json | Manual merge | WP-02 | `vercel deploy --dry-run` |
| Hadith corpus | Staging → serving copy (script) | WP-R2 | `npm run validate:sources` |
| MASTER_EXECUTION_PROMPT | Rewrite from 01_BASELINE | WP-R4 | Manual review |