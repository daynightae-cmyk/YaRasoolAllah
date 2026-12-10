# مؤشر الأدلة (Evidence Index) — Sprint 0

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**التاريخ:** 2026-12-09 (توقيت الخليج +0400)
**منفذ التقرير:** الوكيل التقني الرئيسي (KNOUX MAX)

هذا الملف يربط كل ادعاء في تقارير Sprint 0 بالملدلي/الأمر/البرهان الذي ثبته. لا توجد نتائج مخترعة؛ كل نتيجة مدعومة بأمر فعلي أو ملف فعلي أو probe فعلي.

---

## 1. تقارير Sprint 0 (هذه الدورة)

| # | المسار | الغرض | حالة التحقق |
|---|---|---|---|
| 1 | `SESSION_RECOVERY_AND_RECONCILIATION.md` | استعادة الجلسات والمصالحة عبر الجلسات | مؤكد من الفهرس + الملفات |
| 2 | `KNOWLEDGE_ENGINE_REVIEW.md` | مراجعة 10 وثائق محرك المعرفة مقابل الكود | مؤكد مقابل الكود الحقيقي |
| 3 | `REPOSITORY_RECOVERY_REPORT.md` | حالة Git الفعلية والعمل المحلي | مؤكد عبر أوامر Git |
| 4 | `SECURITY_REMEDIATION_REPORT.md` | إصلاح SEC-1 (مراجعات مصادقة + reviewerId من الجلسة) | مؤكد عبر التعديلات + tsc + build + P0 |
| 5 | `DEPENDENCY_SECURITY_REPORT.md` | npm audit والتحديثات (ws, cross-spawn, zod استثناء) | مؤكد عبر npm audit |
| 6 | `SECRET_FORENSICS_REPORT.md` | فحص الأسرار (بدون قيم) | مؤكد عبر grep اليدوي (gitleaks غير مثبت) |
| 7 | `PRODUCTION_READINESS_REASSESSMENT.md` | حالة Vercel/DB/الصحة | مؤكد عبر probes + الكود |
| 8 | `SPRINT_0_REPORT.md` | التقرير التنفيذي النهائي | يجمع كل ما سبق |
| 9 | `EVIDENCE_INDEX.md` | هذا الملف — مؤشر الأدلة | — |

---

## 2. أوامر التحقق التي شُغلت فعليًا (مع نتائجها)

| # | الأمر | المخرج | حالة |
|---|---|---|---|
| 1 | `git rev-parse --show-toplevel` | `K:/Knoux Projects/YaRasoolAllah/Base` | ✅ |
| 2 | `git status --short --branch` | `## main...origin/main [ahead 3]` | ✅ |
| 3 | `git rev-parse HEAD` | `4504093acd52314ed7d827cef44cd1c51343a0b4` | ✅ |
| 4 | `git rev-parse origin/main` | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` | ✅ |
| 5 | `git rev-list --left-right --count origin/main...HEAD` | `0 3` | ✅ |
| 6 | `git log origin/main..HEAD --oneline --decorate` | 3 commits: 9826d46, 4f2e54a, 4504093 | ✅ |
| 7 | `git branch -avv` | main محلي + origin/main بعيد | ✅ |
| 8 | `git worktree list --porcelain` | worktree واحد (الجذر) | ✅ |
| 9 | `git stash list` | فارغ | ✅ |
| 10 | `git diff --stat` / `git diff --cached --stat` | 5 ملفات معدلّة | ✅ |
| 11 | `git ls-files --others --exclude-standard` | artifacts/forensic-audit/, artifacts/knowledge-engine/, scripts/capture-library-detail.mjs | ✅ |
| 12 | `git remote -v` | origin = github.com/daynightae-cmyk/YaRasoolAllah.git | ✅ |
| 13 | `node --version` / `npm --version` | v24.21.0 / 11.19.0 | ✅ |
| 14 | `npm audit --omit=dev` (أول) | 1 Critical (cross-spawn) + 3 High (ws, zod, zod-validation-error) | ✅ |
| 15 | `npm install ws@^8.22.3 --save` | succeeded → ws ^8.23.1 | ✅ |
| 16 | `npm install cross-spawn@^7.1.1 --save-dev` | succeeded → cross-spawn ^7.1.2 | ✅ |
| 17 | `npm audit --omit=dev` (بعد) | فقط zod + zod-validation-error (2 High، استثناء آمن) | ✅ |
| 18 | `npx tsc --noEmit` | exit 0 | ✅ |
| 19 | `npx tsx --test scripts/iiif-reader.test.ts` | tests 8 · pass 8 · fail 0 | ✅ |
| 20 | `npm run build` | vite build + esbuild successo — dist prodotto | ✅ |
| 21 | `npm run test:p0` | tests 1098 · suites 138 · pass 1098 · fail 0 · skipped 0 | ✅ |
| 22 | `which gitleaks` / `gitleaks --version` | غير مثبت (الأمر غير معروف) | ✅ (مسجل كحدود) |
| 23 | `grep` لأنماط مفاتيح (`sk-`, `oc_sk_`, `AKIA`, `JINA_API_KEY`, `jina_...`) | JINA_API_KEY في REALITY_AUDIT.md:242 فقط | ✅ |

---

## 3. الملفات المعدلة في Sprint 0 (الجزء التنفيذي)

| المسار | نوع التغيير | الغرض | 덮ى بالتقرير |
|---|---|---|---|
| `server/content-routes.ts` | تعديل | fail-closed افتراضي + reviewerId من الجلسة فقط | SECURITY_REMEDIATION_REPORT.md |
| `server/create-public-content-app.ts` | تعديل | تمرير requireAuth إلى registerContentRoutes | SECURITY_REMEDIATION_REPORT.md |
| `scripts/iiif-reader.test.ts` | تعديل | توحيد gallica مع الحالة الفعلية (provider_blocked) | SECURITY_REMEDIATION_REPORT.md / KNOWLEDGE_ENGINE_REVIEW.md |
| `package.json` | تعديل | ws ^8.23.1 + cross-spawn ^7.1.2 (dev) | DEPENDENCY_SECURITY_REPORT.md |
| `package-lock.json` | تعديل | تزامن القفل تبعًا للتعديلات أعلاه | DEPENDENCY_SECURITY_REPORT.md |

---

## 4. الملفات غير المتعقبة التي تم الحفاظ عليها (لم تُلمس)

| المسار | النوع | الملاحظة |
|---|---|---|
| `artifacts/forensic-audit/` | مخرجات التدقيق (19 تقرير + data/) | غير متعقبة؛ محفوظة كما هي |
| `artifacts/knowledge-engine/` | مخرجات محرك المعرفة (10 وثائق) | غير متعقبة؛ مراجعة في KNOWLEDGE_ENGINE_REVIEW.md |
| `scripts/capture-library-detail.mjs` | سكربت تفاصيل المكتبة | غير متعقب؛ عمل الجلسة الأخيرة |
| `artifacts/reference-parity/` (إن وُجدت) | لقطات مرجعية | غير متعقبة؛ غير متأثرة |

---

## 5. نتائج الاختبارات (أدلة التشغيل)

| حزمة اختبار | الأمر | النتيجة | ملف التقرير |
|---|---|---|---|
| P0 كاملة | `npm run test:p0` | 1098/1098 ناجح، 0 فاشل، 0 متخطٍ | SPRINT_0_REPORT §G |
| IIIF المستهدف | `npx tsx --test scripts/iiif-reader.test.ts` | 8/8 ناجح | SPRINT_0_REPORT §G |
| TypeScript | `npx tsc --noEmit` | exit 0 | SPRINT_0_REPORT §K |
| بناء | `npm run build` | successo (تحذير حجوم كبيرة فقط) | SPRINT_0_REPORT §K |
| npm audit (إنتاج) | `npm audit --omit=dev` | 2 High فقط (zod، استثناء آمن) | DEPENDENCY_SECURITY_REPORT.md |

---

## 6. أدلة الإنتاج (probes) — من التدقيق السابق (لم تُعاد في Sprint 0 لأن لا وصول لإنتاجية scrittura)

| الهدف | الطلب | النتيجة | المصدر |
|---|---|---|---|
| واجهة الإنتاج | `GET https://www.yarasoolallah.it.com/` | 200 (shell 2,526 بايت) | EVIDENCE_MANIFEST.md §2 |
| صحة الإنتاج | `GET …/api/health` | **503 RUNTIME_CONFIG_MISSING** | EVIDENCE_MANIFEST.md §2 |
| سور القرآن | `GET …/api/content/surahs` | 200 · 114 سورة | EVIDENCE_MANIFEST.md §2 |
| آيات | `GET …/api/content/surahs/1/ayahs` | 200 · 1,540 بايت | EVIDENCE_MANIFEST.md §2 |
| مجموعات حديث | `GET …/api/content/hadith/collections` | 200 · 6 مجموعات | EVIDENCE_MANIFEST.md §2 |
| سجلات حديث | `GET …/api/content/hadith/bukhari/records` | 200 · سجلان | EVIDENCE_MANIFEST.md §2 |
| بحث حديث | `GET …/api/content/hadith/search?q=صلاة` | 200 · `[]` | EVIDENCE_MANIFEST.md §2 |
| حالة حديث | `GET …/api/content/hadith/status` | 200 · fullCorpusAvailable=false | EVIDENCE_MANIFEST.md §2 |
| معرفة | `GET …/api/content/knowledge` | 200 · ~12KB | EVIDENCE_MANIFEST.md §2 |
| مكتبة بحث | `GET …/api/content/library/search` | 200 · metadata-only | EVIDENCE_MANIFEST.md §2 |
| مكتبة قراءة | `GET …/api/content/library/read/work-ibn-hisham-sira` | 200 · 8,987 بايت نص حقيقي | EVIDENCE_MANIFEST.md §2 |
| تفسير | `GET …/api/content/quran/tafsir?surah=1&ayah=1` | 200 · 4,502 بايت | EVIDENCE_MANIFEST.md §2 |
| ترجمة | `GET …/api/content/quran/translations?surah=1&language=en` | 200 · 818 بايت | EVIDENCE_MANIFEST.md §2 |
| تلاوات | `GET …/api/content/audio/reciters?sura=1` | 200 · 9 قراء | EVIDENCE_MANIFEST.md §2 |
| IIIF Gallica إنتاج | `GET …/api/content/iiif/manifest?url=…gallica…` | **502 provider_blocked** | EVIDENCE_MANIFEST.md §2 |
| IIIF Internet Archive محلي | `GET http://127.0.0.1:3000/api/content/iiif/manifest?url=…iiif.archive.org…` | **200** · 188,190 بايت | REPOSITORY_RECOVERY_REPORT.md §5 |

> ملاحظة: لم يُنفَّذ أي POST/PUT/PATCH/DELETE على الإنتاج في Sprint 0 (أمان).

---

## 7. أدلة Git و CI (من التدقيق السابق)

| البند | القيمة | المصدر |
|---|---|---|
| HEAD | `4504093acd52314ed7d827cef44cd1c51343a0b4` | `git rev-parse HEAD` (هذا Sprint) |
| origin/main | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` | `git rev-parse origin/main` |
| ahead/behind | `3 / 0` | `git rev-list --left-right --count` |
| عدد commits محليًا | 689 | `04_GIT_AUDIT.md` |
| Quality Gates CI | run `48341427517` · success | `04_GIT_AUDIT.md` §7 |
| Visual Golden Verify CI | run `48341427617` · success | `04_GIT_AUDIT.md` §7 |
| آخر نشر إنتاج | deployment `8414777447` · SHA `321ff6f0fa59` · 2026-12-09T15:53:20Z | `04_GIT_AUDIT.md` §6 |
| حماية فرع main | 404 — غير مفعّلة | `04_GIT_AUDIT.md` §5 |
| Pull Requests مفتوحة | 0 (آخر مدموج #136) | `04_GIT_AUDIT.md` §5 |
| GitHub Secrets/Variables | لا شيء | `04_GIT_AUDIT.md` §5 |
| `git push origin main` | **403** (بريد غير مؤكد) | `04_GIT_AUDIT.md` §5 + هذا Sprint |

---

## 8. أدلة秘密 (بدون قيم)

| السر المكشوف | الخدمة | المسار | السطر | إجراء مطلوب |
|---|---|---|---|---|
| `JINA_API_KEY` (قيمة ظاهرة نصيًا) | Jina AI API | `artifacts/knowledge-engine/REALITY_AUDIT.md` | 242 | تدوير المفتاح + إزالة القيمة من المستند + تحديث Vercel |
| مفاتيح `sk-`/`oc_sk_` في تاريخ Git القديم | غير معروف | غير ممكن الفحص بدون gitleaks | — | تثبيت gitleaks + فحص تاريخي + إبطال أي مفتاح |

---

## 9. ملفات الأوديت الأصلية التي تُراجعت (لم تُعدَل)

| الملف | الغرض |
|---|---|
| `artifacts/forensic-audit/README.md` | نطاق ومنهج التدقيق |
| `artifacts/forensic-audit/00_EXECUTIVE_SUMMARY_AR.md` | الملخص التنفيذي |
| `artifacts/forensic-audit/01_CONVERSATION_INDEX.md` | فهرس 128 جلسة |
| `artifacts/forensic-audit/02_TASK_LEDGER.md` | سجل المهام الموحّد |
| `artifacts/forensic-audit/03_LAST_STATE.md` | آخر نقطة توقف |
| `artifacts/forensic-audit/04_GIT_AUDIT.md` | تدقيق Git والنشر |
| `artifacts/forensic-audit/05_ROUTE_INVENTORY.md` | 50 مسارًا |
| `artifacts/forensic-audit/06_REFERENCE_MATRIX.md` | مصفوفة المراجع |
| `artifacts/forensic-audit/07_GAP_REGISTER.md` | سجل الفجوات |
| `artifacts/forensic-audit/08_DATA_AUDIT.md` | تدقيق البيانات |
| `artifacts/forensic-audit/09_FUNCTIONALITY_AUDIT.md` | تدقيق الوظائف |
| `artifacts/forensic-audit/10_API_AUDIT.md` | 55 Endpoint |
| `artifacts/forensic-audit/11_CI_CD_AUDIT.md` | تدقيق CI/CD |
| `artifacts/forensic-audit/12_SECURITY_AUDIT.md` | تدقيق الأمن |
| `artifacts/forensic-audit/13_PERFORMANCE_AUDIT.md` | تدقيق الأداء |
| `artifacts/forensic-audit/14_ACCESSIBILITY_I18N_AUDIT.md` | تدقيق الإتاحة |
| `artifacts/forensic-audit/15_RELEASE_READINESS.md` | جاهزية الإصدار |
| `artifacts/forensic-audit/16_MASTER_BACKLOG.md` | سجل المهام الرئيسي |
| `artifacts/forensic-audit/EVIDENCE_MANIFEST.md` | فهرس الأدلة (الأوديت) |
| `artifacts/forensic-audit/NEXT_AGENT_EXECUTION_PROMPT.md` | برومبت الوكيل التالي |
| `artifacts/forensic-audit/data/conversations.csv` + `.json` | بيانات الجلسات |
| `artifacts/forensic-audit/data/task-ledger.csv` | بيانات المهام |
| `artifacts/forensic-audit/data/routes.csv` | بيانات المسارات |
| `artifacts/forensic-audit/data/gap-register.csv` | بيانات الفجوات |
| `artifacts/forensic-audit/data/evidence-index.json` | فهرس الأدلة |
| `artifacts/forensic-audit/data/evidence-index-concurrent.json` | فهرس الأدلة المتزامن |

---

## 10. ملفات محرك المعرفة التي تم مراجعتها (لم تُعدَل)

| الملف | التصنيف في KNOWLEDGE_ENGINE_REVIEW.md |
|---|---|
| `REALITY_AUDIT.md` | واقع系统 — سر JINA مكشوف نصيًا (s242) |
| `PRODUCTION_READINESS.md` | جاهزية الإنتاج — NO-GO (16%) |
| `DATA_COVERAGE_REPORT.md` | تغطية البيانات — حقيقي، ليس وهميًا |
| `RELIGIOUS_REVIEW_QUEUE.md` | مراجعة علمية — 0/206 مكتملة |
| `SOURCE_REGISTER.md` | سجل المصادر والحقوق |
| `INGESTION_PIPELINE.md` | خط الاستقبال — مقترح، غير منفذ |
| `CONTENT_PROVENANCE_SCHEMA.md` | مخطط التوثيق — مقترح، غير مطبق في DB |
| `ARABIC_RETRIEVAL_EVALUATION.md` | تقييم البحث العربي — إطار غير منفذ |
| `API_CAPABILITY_MATRIX.md` | مصفوفة واجهات المصادر |
| `JINA_TOOL_INVENTORY.md` | جرد أدوات Jina — 3 من 9 مختبرة |

---

## 11. خاتمة

كل نتيجة في تقارير Sprint 0 لها مسار دليل واحد على الأقل من الجداول أعلاه (أمر Git، أمر npm، أمر tsx/tsc/tsx --test، ملف كود فعلي، أو probe إنتاج مسجل). لا توجد نتائج مخترعة، ولا نسب تطابق بكسل مفترضة، ولا ادعاءات أمان غير مختبرة.

---