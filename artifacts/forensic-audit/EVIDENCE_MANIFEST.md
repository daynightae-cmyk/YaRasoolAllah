# فهرس الأدلة (Evidence Manifest)

**التاريخ:** 2026-12-09 · **HEAD المرجعي:** `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8`
**مبدأ الفهرسة:** كل ادّعاء في حزمة التدقيق يشير إلى ملف في هذه القائمة. hash = SHA-256 (أول 16 hex) لسلامة الملف وقت الفحص.

## 1) دليل الملفات المحلية

| # | المسار | النوع | الحجم | SHA-256 (16) | ما يثبته |
|---:|---|---|---:|---|---|
| 1 | `artifacts/visual-parity/report.json` | قياس بصري | 4.9 KB | `11eb25c87db466dd` | 12 مسارًا: meanAbsDiff/similarity/histMatch — 68.3–81.9 |
| 2 | `artifacts/reference-parity/hadith/verdict.md` | حكم مرجعي | 4.1 KB | `4c4bdf71433ed8f9` | حديث: MATERIAL PARITY SHIPPED + طريقة + فجوات معلنة |
| 3 | `artifacts/reference-parity/kids/verdict.md` | حكم مرجعي | 5.2 KB | `50ee6794327edeb9` | أطفال: Composition PASS / Material OPEN + قياسات هندسية |
| 4 | `artifacts/reference-parity/kids/interactions.json` | تفاعل | 1.3 KB | `0221befc0efe45f7` | 5/5 بواقات أطفال تفتح أسطحًا حقيقية |
| 5 | `artifacts/visual-audit/report.json` | متصفح | 65.8 KB | `a92e0cebe5fffa13` | 80 حالة: h1Count=1, dir=rtl, بلا overflow/hydration |
| 6 | `artifacts/e2e-final-sweep/visual-evidence-report.json` | متصفح | 304.5 KB | `f8d365ef686d94dd` | 119 حالة على 39 مسارًا: 0 runtime errors (عدا 9 تحذير YouTube) |
| 7 | `artifacts/e2e-final-sweep/comparison-report.json` | متصفح | 21.6 KB | `a7657a3d3a816f73` | 19 مقارنة بصرية إضافية |
| 8 | `artifacts/e2e-backlog-10-11-12/report.json` | إتاحة | 6.4 KB | `208447e073b72cc1` | axe WCAG2A/2AA على 39 حالة: 0 انتهاك، 0 إخفاق |
| 9 | `artifacts/db-persistence/report.json` | تشغيل | 0.5 KB | `128df83d16f9c15a` | حالة DB: blocked (DATABASE_URL/JWT_SECRET غائبة) |
| 10 | `artifacts/access-portal/report.json` | تشغيل | 2.8 KB | `a20c40a5664f8fe1` | اكتشاف مزوّدات الدخول + 6 لقطات |
| 11 | `artifacts/reference-registry.json` | مراجع | 13.8 KB | `585d005debdd2c4d` | 30 صورة فريدة: 20 implemented / 10 reference-only |
| 12 | `artifacts/visual-references/approved` | مراجع | 34340 KB (11 ملفات) | `caef5b8b67585dec` | 11 goldens معتمدة (مجلد) |
| 13 | `client/public/data/hadith/index.json` | بيانات | 46.0 KB | `d00358355769acad` | 6 مجموعات / 34,153 حديثًا (totals) |
| 14 | `client/public/data/library-catalog.v1.json` | بيانات | 10523.2 KB | `33d292b6a3dd6181` | 9,129 عملًا / 10,695 طبعة / 13,679 نسخة |
| 15 | `client/src/data/quranCorpus.ts` | بيانات | 1193.8 KB | `78cbac0d06057f6f` | 6,236 آية (114 سورة) — Tanzil |
| 16 | `shared/knowledge-registry.ts` | بيانات | 113.1 KB | `7c771debd1ce1504` | 72 عملًا في workRegistry + source-registry (12 موردًا) |
| 17 | `shared/kids-stories/index.ts` | بيانات | 2.1 KB | `9d6df01c57e7fa87` | تجميع 45 قصة + منع التكرار |
| 18 | `client/src/App.tsx` | مسارات | 14.6 KB | `bb1895a8c2e7f5ea` | 50 مسارًا (43 عرضًا + 7 تحويلات) |
| 19 | `client/src/visual-golden/lib/public-shell.ts` | مسارات | 2.8 KB | `e85cdf0ead919410` | 39 مسارًا بصريًا + prefixes + استثناءات |
| 20 | `server/create-app.ts` | API | 2.8 KB | `3343dac9c6bc0d5a` | سطح Express الكامل (Auth + QuranEnc + legacy) |
| 21 | `server/create-public-content-app.ts` | API | 2.1 KB | `cf41a0222d6baf95` | سطح Vercel (بدون QuranEnc/Auth) — مصدر فجوة الـ404 |
| 22 | `server/content-routes.ts` | API | 5.5 KB | `64c0400c71a1bd5d` | registerContentRoutes + default auth pass-through |
| 23 | `server/iiif.ts` | أمان | 9.0 KB | `c6e3160a463bc998` | حارس SSRF: allowlist/HTTPS/8MB/3 redirects |
| 24 | `server/auth.ts` | أمان | 4.7 KB | `fb0ed1c2d0d9f175` | scrypt + timingSafeEqual + JWT HS256 |
| 25 | `server/env.ts` | أمان | 1.6 KB | `542e33071bd81423` | fail-closed: JWT≥32 + DATABASE_URL إلزامي في الإنتاج |
| 26 | `server/auth-routes.ts` | أمان | 19.0 KB | `56a5be40148cac53` | rate limits: phone 6/d, verify 10/d, passkey 12/d |
| 27 | `api/public.ts` | نشر | 2.6 KB | `a48a4d24e16d6932` | دالة serverless + seed عند cold start |
| 28 | `vercel.json` | نشر | 0.6 KB | `b4a8b88996c283b5` | rewrites /api/content→api/public + SPA fallback |
| 29 | `.github/workflows/quality.yml` | CI | 2.5 KB | `c297827ff35b9a86` | ~120 اختبارًا + lint + build + browser smoke |
| 30 | `.github/workflows/visual-golden-verify.yml` | CI | 2.1 KB | `a2820e5513128b38` | check + governance + build + visual smoke |
| 31 | `docs/production-readiness/MASTER_EXECUTION_LEDGER.md` | سجل تاريخي | 23.7 KB | `b67d26fa4097a69d` | ادّعاءات سابقة: B1/B2، 15 عالمًا، 10 مراجع — غير مُحدَّثة |
| 32 | `docs/production-readiness/REFERENCE_ONLY_TARGETS.md` | سجل تاريخي | 2.9 KB | `5f74201108d05e6c` | الأهداف العشرة غير المنفّذة |
| 33 | `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/REFERENCE_MANIFEST.json` | مراجع | 62.7 KB | `10c9643ffd0f6a44` | 91 مدخلًا / 64 hash فريد / 27 alias |
| 34 | `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/IMPLEMENTATION_LEDGER.json` | سجل تاريخي | 104.0 KB | `03e62b53e9ef6afe` | 71 سجلًا بأقدم من HEAD (24 VERIFIED / 41 NOT_IMPLEMENTED) |
| 35 | `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/OWNER_REFERENCE_REGISTRY_20261130.md` | مراجع | 7.2 KB | `1ab670e1846cb4a7` | REF-72…81: mapped ≠ implemented |
| 36 | `K:/New Folder/00_REFERENCE_MANIFEST.csv` | مراجع | 56.3 KB | `321d8d3fec0fac0d` | 116 صفًا → 67 صورة فريدة (49 مكررًا) |
| 37 | `K:/New Folder/00_REFERENCE_CATALOG_AR.md` | مراجع | 20.3 KB | `c425109307b1f782` | كتالوج عربي لاستخدام كل مرجع |

## 2) أدلة الإنتاج المباشرة (probes)

| الهدف | الطلب | النتيجة | الوقت |
|---|---|---|---|
| `https://www.yarasoolallah.it.com/` | `GET /` | 200 · shell 2,526 بايت | ~1.0s |
| `https://www.yarasoolallah.it.com/api/health` | `GET /api/health` | **503** RUNTIME_CONFIG_MISSING | ~0.7s |
| `https://www.yarasoolallah.it.com/api/content/surahs` | `GET` | 200 · 114 سورة | ~0.9s |
| `https://www.yarasoolallah.it.com/api/content/surahs/1/ayahs` | `GET` | 200 · 1,540 بايت | ~0.8s |
| `https://www.yarasoolallah.it.com/api/content/hadith/collections` | `GET` | 200 · 6 مجموعات | ~0.8s |
| `https://www.yarasoolallah.it.com/api/content/hadith/bukhari/records` | `GET` | 200 · **سجلان** | ~0.8s |
| `https://www.yarasoolallah.it.com/api/content/hadith/search?q=صلاة` | `GET` | 200 · **[]** | ~0.9s |
| `https://www.yarasoolallah.it.com/api/content/hadith/status` | `GET` | 200 · fullCorpusAvailable=false | ~0.8s |
| `https://www.yarasoolallah.it.com/api/content/knowledge` | `GET` | 200 · ~12KB | ~0.9s |
| `https://www.yarasoolallah.it.com/api/content/knowledge/1` | `GET` | 200 · 1,275 بايت | ~0.8s |
| `https://www.yarasoolallah.it.com/api/content/library/search` | `GET` | 200 · metadata-only | ~0.9s |
| `https://www.yarasoolallah.it.com/api/content/library/read/work-ibn-hisham-sira` | `GET` | 200 · 8,987 بايت نص حقيقي | ~1.5s |
| `https://www.yarasoolallah.it.com/api/content/quran/tafsir?surah=1&ayah=1` | `GET` | 200 · 4,502 بايت | ~1.0s |
| `https://www.yarasoolallah.it.com/api/content/quran/translations?surah=1&language=en` | `GET` | 200 · 818 بايت | ~0.7s |
| `https://www.yarasoolallah.it.com/api/content/quran/translation?sura=1&translation=english_rwwad` | `GET` | **404** API_ROUTE_NOT_FOUND | ~0.7s |
| `https://www.yarasoolallah.it.com/api/content/audio/reciters?sura=1` | `GET` | 200 · 9,271 بايت · 9 قرّاء | ~1.0s |
| `https://www.yarasoolallah.it.com/api/content/iiif/manifest?url=…gallica…` | `GET` | **502** provider_blocked | ~2.0s |
| `https://www.yarasoolallah.it.com/api/quran/surahs` | `GET` | **404** (ليس 410 في الإنتاج) | ~0.6s |
| `https://www.yarasoolallah.it.com/api/progress` | `GET` | **503** (يحتاج جلسة/DB) | ~0.7s |
| `https://www.yarasoolallah.it.com/data/hadith/index.json` | `GET` | 200 · 47,131 بايت · totals صحيحة | ~1.1s |

> **لم يُنفَّذ أي POST/PUT/PATCH/DELETE على الإنتاج.** كل probes قراءة فقط.

## 3) أدلة Git وCI

| الدليل | القيمة |
|---|---|
| HEAD | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` |
| origin/main | نفس الـSHA · ahead/behind = 0/0 |
| عدد commits | 686 |
| Quality Gates | run `48341427517` · success |
| Visual Golden Verify | run `48341427617` · success |
| Check-runs على HEAD | `quality: success`, `verify: success` |
| آخر نشر | deployment `8414777447` · SHA `321ff6f0fa59` · 2026-12-09T15:53:20Z |
| Branch protection | 404 — غير مفعّلة |
| Open PRs | 0 (آخر مدموج #136) |
| GitHub Secrets/Variables | لا شيء |
| `npm audit --omit=dev` | 1 critical · 3 high · 0 moderate/low |
| `npx tsc --noEmit` | exit 0 |
| اختبار مستهدف محلي | 34/34 ناجح |
| `npm run test:p0` محليًا | **لم يُشغَّل في هذه الجلسة** (مغطّى في CI على نفس HEAD) |

## 4) مخرجات هذا التدقيق

| الملف | الحجم | SHA-256 (16) |
|---|---:|---|
| `00_EXECUTIVE_SUMMARY_AR.md` | 15.6 KB | `9c8a371a110cacf3` |
| `01_CONVERSATION_INDEX.md` | 25.4 KB | `0c4daeb55226cab5` |
| `02_TASK_LEDGER.md` | 10.7 KB | `849c31ae162beaea` |
| `03_LAST_STATE.md` | 5.8 KB | `e86401ab111ad512` |
| `04_GIT_AUDIT.md` | 7.8 KB | `b949521d89259003` |
| `05_ROUTE_INVENTORY.md` | 5.9 KB | `370a2849d2bd738e` |
| `06_REFERENCE_MATRIX.md` | 8.9 KB | `2bac7628259dec69` |
| `07_GAP_REGISTER.md` | 7.9 KB | `fb326c3b320b89f8` |
| `08_DATA_AUDIT.md` | 7.9 KB | `6ea52f145a142347` |
| `09_FUNCTIONALITY_AUDIT.md` | 6.6 KB | `57a9d100742bbdaf` |
| `10_API_AUDIT.md` | 7.0 KB | `47ea1df12c878ef0` |
| `11_CI_CD_AUDIT.md` | 4.5 KB | `eb757b06a1d1213d` |
| `12_SECURITY_AUDIT.md` | 8.7 KB | `305239004c42b44c` |
| `13_PERFORMANCE_AUDIT.md` | 5.1 KB | `23b6e48e9f99947e` |
| `14_ACCESSIBILITY_I18N_AUDIT.md` | 5.8 KB | `bf00826747b8c5ed` |
| `15_RELEASE_READINESS.md` | 5.2 KB | `2849a795e0b460d4` |
| `16_MASTER_BACKLOG.md` | 9.2 KB | `a48f0d1627b43a23` |
| `NEXT_AGENT_EXECUTION_PROMPT.md` | 6.3 KB | `e67dab33c3d5e3fd` |
| `README.md` | 9.5 KB | `fa00e21fbe81100d` |
| `data/conversations.csv` | 30.9 KB | `f8da822c6504e3fb` |
| `data/conversations.json` | 56.0 KB | `492e46bc9b15f91d` |
| `data/evidence-index.json` | 7.6 KB | `03cb92fd01027fcf` |
| `data/routes.csv` | 1.7 KB | `fdf251ebdb050342` |

## 5) أدلة غير متعقَّبة (عمل غير محفوظ — لا تُحذف)

| المسار | الحجم | SHA-256 (16) | ملاحظة |
|---|---:|---|---|
| `scripts/capture-library-detail.mjs` | 1.7 KB | `e1221eb3205a5eec` | عمل الجلسة الأخيرة |

## 6) أدلة من commit المتزامن `9826d46` (محلي، غير منشور)

| المسار | النوع | الحجم | SHA-256 (16) | ما يثبته |
|---|---|---:|---|---|
| `artifacts/reference-parity/library/verdict.md` | حكم مرجعي (محلي) | 7.5 KB | `ceda047a5f0ee4e9` | مكتبة REF-01/REF-68: قاعة + تفصيل عمل + معرض مخطوطات (مع رموز دخيلة تحتاج تنظيف) |
| `artifacts/reference-parity/library/02-after-metrics.json` | قياس | 5.7 KB | `a8707de9810fdd5e` | قياسات هندسية بعد إعادة بناء المكتبة |
| `docs/evidence/REFERENCE_PARITY_LIBRARY_20261209.md` | دليل | 4.0 KB | `41007e216e1b802c` | توثيق مرحلة parity المكتبة |
| `docs/evidence/BLOCKERS_20261209.md` | دليل | 1.4 KB | `62caaa6e5e8a1ca1` | سجل العوائق + سطر بلوك الدفع (غير محفوظ) |
| `client/src/visual-golden/services/iiif.ts` | مصدر | 6.3 KB | `d71e86c3c53e0158` | MANUSCRIPT_SOURCES: IA (live_check_required) + Gallica/QDL (provider_blocked, 403) |
| `client/src/visual-golden/components/library/LibraryWorkDetail.tsx` | مصدر | 15.8 KB | `25a175502eda2eb0` | صفحة تفصيل العمل REF-68 (411 سطرًا) |
| `scripts/iiif-reader.test.ts` | اختبار | 5.4 KB | `1a838ca33fc08b04` | الاختبار الفاشل على `9826d46` (السطر 28) |

**أدلة حيّة لهذا الـcommit (تشغيل مستقل):**

| الفحص | النتيجة |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| 16 ملف اختبار (مكتبة/IIIF/حديث) | 113 اختبارًا · 112 ناجح · **1 فاشل** (`scripts/iiif-reader.test.ts:28`) |
| `GET https://iiif.archive.org/iiif/3/MS.ARA.94/manifest.json` | 200 · 496,677 بايت · 11.6s |
| `GET http://127.0.0.1:3000/api/content/iiif/manifest?url=…iiif.archive.org…` | 200 · 188,190 بايت · `cached: true` |
| `git push origin main` | **403** (بريد GitHub غير مُتحقَّق) — كما سجّله `BLOCKERS_20261209.md` |

## 7) كيف تتحقق من هذه الأدلة

```powershell
cd 'K:\Knoux Projects\YaRasoolAllah\Base'
Get-FileHash -Algorithm SHA256 '<path>' | Select-Object Hash
git rev-parse HEAD; git rev-list --left-right --count origin/main...HEAD
gh run view 48341427517 --json conclusion,headSha
curl.exe -s -o NUL -w "%{http_code}" https://www.yarasoolallah.it.com/api/health
```

**حدود:** hashes تثبت سلامة الملف وقت الفحص، لا صحته. صحته مثبتة بما يفحصه الملف (التقرير نفسه يذكر القيود).

**تنبيه حول الأرقام المتغيّرة:** `origin/main` = `321ff6f0…` عند كل probes الإنتاج في §2 (الإنتاج لم يتغيّر). أما `HEAD` المحلي فراح يتحرك أثناء التدقيق (`9826d46` ← `4f2e54a` ← `4504093`)، وكل قياسات §6 تمّت على `9826d46` و`4504093` **محليًا فقط**. لا تخلط بين القياسين.

---

## 8) مخرجات Sprint 0 (2026-12-09) — الوكيل التقني الرئيسي (KNOUX MAX)

### 8.1 التقارير التسعة

| # | المسار | الغرض | حالة التحقق |
|---|---|---|---|
| 1 | `artifacts/forensic-audit/sprint-0/SESSION_RECOVERY_AND_RECONCILIATION.md` | استعادة الجلستين الأساسية + الجلسات ذات الصلة + المصالحة | مؤكد من الفهرس + الملفات |
| 2 | `artifacts/forensic-audit/sprint-0/KNOWLEDGE_ENGINE_REVIEW.md` | مراجعة 10 وثائق محرك معرفة مقابل الكود الحقيقي | مؤكد مقابل الكود |
| 3 | `artifacts/forensic-audit/sprint-0/REPOSITORY_RECOVERY_REPORT.md` | حالة Git الفعلية والعمل المحلي + manع النشر | مؤكد عبر أوامر Git |
| 4 | `artifacts/forensic-audit/sprint-0/SECURITY_REMEDIATION_REPORT.md` | إصلاح SEC-1 (مراجعات مصادقة + reviewerId من الجلسة) | مؤكد عبر التعديلات + tsc + build + P0 |
| 5 | `artifacts/forensic-audit/sprint-0/DEPENDENCY_SECURITY_REPORT.md` | npm audit والتحديثات (ws, cross-spawn, zod استثناء آمن) | مؤكد عبر npm audit |
| 6 | `artifacts/forensic-audit/sprint-0/SECRET_FORENSICS_REPORT.md` | فحص الأسرار (بدون قيم) | مؤكد عبر grep اليدوي (gitleaks غير مثبت) |
| 7 | `artifacts/forensic-audit/sprint-0/PRODUCTION_READINESS_REASSESSMENT.md` | حالة Vercel / DB / الصحة | مؤكد عبر probes + الكود |
| 8 | `artifacts/forensic-audit/sprint-0/SPRINT_0_REPORT.md` | التقرير التنفيذي النهائي (أقسام A–O) | يجمع ما سبق |
| 9 | `artifacts/forensic-audit/sprint-0/EVIDENCE_INDEX.md` | مؤشر كل الأدلة والاختبارات والأوامر | — |

### 8.2 أوامر التحقق التي شُغلت فعليًا في Sprint 0

| الأمر | المخرج |
|---|---|
| `git status --short --branch` | `## main...origin/main [ahead 3]` |
| `git rev-parse HEAD` | `4504093acd52314ed7d827cef44cd1c51343a0b4` |
| `git rev-list --left-right --count origin/main...HEAD` | `0 3` |
| `npm audit --omit=dev` (قبل) | 1 Critical + 3 High |
| `npm install ws@^8.22.3 --save` | succeeded → `ws ^8.23.1` |
| `npm install cross-spawn@^7.1.1 --save-dev` | succeeded → `cross-spawn ^7.1.2` |
| `npm audit --omit=dev` (بعد) | 2 High فقط (zod، استثناء آمن موثق) |
| `npx tsc --noEmit` | exit 0 |
| `npx tsx --test scripts/iiif-reader.test.ts` | 8/8 ناجح |
| `npm run build` | successo (تحذير حجوم كبيرة فقط) |
| `npm run test:p0` | 1098/1098 ناجح، 0 فاشل، 0 متخطٍ |

### 8.3 الملفات المعدلة في Sprint 0

| الملف | الغرض |
|---|---|
| `server/content-routes.ts` | fail-closed افتراضي + reviewerId من الجلسة فقط |
| `server/create-public-content-app.ts` | تمرير `requireAuth` إلى registerContentRoutes |
| `scripts/iiif-reader.test.ts` | توحيد gallica مع الحالة الفعلية |
| `package.json` / `package-lock.json` | ws و cross-spawn محدثان |

### 8.4 الملفات غير المتعقبة التي تم الحفاظ عليها (لم تُلمس)

`artifacts/forensic-audit/` بالكامل، `artifacts/knowledge-engine/` بالكامل، `scripts/capture-library-detail.mjs`، `artifacts/reference-parity/` (إن وُجدت).

---

**حدود Sprint 0:** لم يُنفَّذ أي write على إنتاج (لا POST/PUT/PATCH/DELETE)، ولا migration علىproduction، ولا publish/deploy. كل ما يتطلب صلاحية المالك (تأكيد بريد GitHub، ضبط أسرار Vercel، تركيب gitleaks، تدوير JINA_API_KEY) مسجل في `SPRINT_0_REPORT.md` sección Owner Actions.
