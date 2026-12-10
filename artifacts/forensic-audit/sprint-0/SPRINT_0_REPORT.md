# تقرير سبرينت 0 التنفيذي النهائي (Sprint 0 Report) — YaRasoolAllah

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**الإنتاج:** `https://www.yarasoolallah.it.com` (Vercel)
**التاريخ:** 2026-12-09 (توقيت الخليج +0400)
**منفذ التقرير:** الوكيل التقني الرئيسي (KNOUX MAX)
**النطاق:** Phase -1 → Phase 12 من عقد Sprint 0 (الاستعادة، التدقيق، الأمن، المستودع، التقارير)

---

## A. الملخص التنفيذي (Executive Summary)

حالة المنصة الحقيقية:

- **منصة حقيقية، منشورة، ومحتواها واسع:** واجهة عامة ومحتوى عام يعملان في الإنتاج على Vercel. القرآن 114 سورة / 6,236 آية (Tanzil SHA-verified)، الحديث (6 مجموعات بيانات تعريفية + 4 عينات تطويرية معلنة)، المكتبة 9,129 عملًا، السيرة، الأطفال 45 قصة، المعرفة، المصادر، التلاوات، التفسير (Al-Muyassar).
- **الطبقة الشخصية معطّلة في الإنتاج وتفشل مغلقًا:** `/api/health` يعيد **503 RUNTIME_CONFIG_MISSING** لأن `DATABASE_URL` و `JWT_SECRET` غير مضبوطين على Vercel. هذا إعداد بيئة، لا كسر كود.
- **الثغرة الأمنية SEC-1 تم تأكيدها وإصلاحها:** `POST /api/content/reviews` كان يُسجل في تطبيق Vercel العام (`create-public-content-app.ts`) بدون `requireAuth`، وكان يقبل `reviewerId` من العميل. تم إصلاح الكود: `requireAuth` مفروض على كلا التطبيقين، و`reviewerId` يُؤخذ من الجلسة الموثقة فقط.
- **اختبار P0 IIIF تم إصلاحه:** `gallica` Maintenant `provider_blocked` وفقًا للحقيقة (403 من المصدر)، والاختبار 8/8 ناجح.
- **حزمة P0 كاملة ناجحة:** 1098 اختبارًا، 138 سويته، 0 فاشل، 0 متخطٍ.
- **TypeScript ناجح:** `npx tsc --noEmit` exit 0.
- **بناء ناجح:** `npm run build` prodotto `dist/` سليماً.
- **أمان التبعيات:** `ws` تم إصلاحه (^8.23.1)، `cross-spawn` تم إصلاحه (^7.1.2 dev). متبقٍ `zod` + `zod-validation-error` (يحتاجان Major إلى 4.6.7 — استثناء آمن موثق).
- **سر مكشوف:** `JINA_API_KEY` ظاهر نصيًا في `artifacts/knowledge-engine/REALITY_AUDIT.md:242` — غير في Git (الملف غير متعقب)، يحتاج تدوير وإزالة (إجراء المالك).
- **النشر إلى GitHub محظور:** `git push origin main` يرجع 403 (بريد حساب `daynightae-cmyk` غير مؤكد). 3 commits محلية فنية سليمة غير منشورة.

**الحكم:** Sprint 0 مكتمل من الناحية التقنية لكل ما يمكن إنجازه بأمان دون صلاحية المالك. 남은 مانعان خارجيان: تأكيد بريد GitHub للنشر، وضبط أسرار Vercel (DB/JWT) للطبقة الشخصية.

---

## B. استعادة الجلسات (Session Recovery)

### الجلسة أ — وكيل محرك المعرفة (`ses_da411a3b7ffejPwDS9aGztYMNa`)

- **الحالة:** غير قابلة للوصول — المعرف غير موجود في فهرس 128 جلسة محليًا (`artifacts/forensic-audit/01_CONVERSATION_INDEX.md`).
- **ما استُعيد:** مخرجات الجلسة محفوظة كمستندات في `artifacts/knowledge-engine/` (10 وثائق، غير متعقبة). لم تُستعد محادثة الجلسة الأصلية (رسائل + Tool Calls + نتائج).
- **التوثيق:** انظر `SESSION_RECOVERY_AND_RECONCILIATION.md` §1 و `KNOWLEDGE_ENGINE_REVIEW.md`.

### الجلسة ب — وكيل التدقيق الجنائي (`ses_da44e1fc5ffe…`، الجلسة #127)

- **الحالة:** مستعادة جزئيًا — الفهرس يسجل 17 رسالة / 18 أداة، وآخر مخرج هو نية البدء في جمع الأدلة فقط. المحادثة الكاملة غير متوفرة عبر البيئة الحالية.
- **مصدر الحقيقة للتدقيق:** مخرجات التدقيق نفسها في `artifacts/forensic-audit/` (19 تقرير + data/).
- **التوثيق:** انظر `SESSION_RECOVERY_AND_RECONCILIATION.md` §2.

### الجلسات الأخرى المراجعة

- تمت مراجعة فهرس 128 جلسة بالكامل (العناوين، التواريخ، المحاور، العدادات).
- first priority sessions revisited: #124 (آخر جلسة تطوير، أوقفت عند IIIF 502)، #127 (بداية التدقيق)، #66 (دمج واسع)، #88 (التنفيذ الذاتي)، #90 (تحليل ملف مرفق)، #91 (سيرة وأطلس)، #95/#106 (حديث)، #100 (مكتبة)، #117/#118 (تحليل حلل)، #119/#120/#121 (بناء).
- جلسات الأمن والمفاتيح: #20, #21, #26 (مفاتيح sk/oc_sk مكشوفة تاريخيًا).
- **لا توجد جلسة تعتمد على عنوانها فقط** — تم استخدام المخرجات والملفات المرتبطة where available.

---

## C. المتطلبات الأصلية للمستخدم (المستنتجة)

من trailing السجل والتدقيق والمستندات (بما أن الجلسة أ غير متاحة):

1. منصة إسلامية شاملة (قرآن، حديث، تفسير، سيرة، مكتبة، أطفال، معرفة) مع مرجعية بصرية معتمدة (REF targets).
2. محرك معرفة مع مصادر موثقة، سجل حقوق، توثيق نصوص ومصادر، Ingestion Pipeline، بحث عربي، Jina، Embeddings، Reranking، OCR، حوكمة محتوى إسلامي، مراجعة علمية.
3. نشر على Vercel مع إنتاج حي على `https://www.yarasoolallah.it.com`.
4. أمان: مصادقة على الكتابات الحساسة، fail-closed، حماية SSRF، إدارة أسرار.
5. الحفاظ على كل العمل المنفّذ وعدم فقدان أي تسجيل أو Commit.

---

## D. تقييم محرك المعرفة (Knowledge Engine Assessment)

رُجعت 10 وثائق في `artifacts/knowledge-engine/` ومُقابلة بالكود الحقيقي. التصنيف:

| التصنيف | المحتوى |
|---|---|
| **مطبق فعليًا (في الكود)** | Quran 114/6236 (Tanzil SHA)، hadith metadata 6، 4 عينات تطويرية معلنة، ~30 معرفة، 45 قصة أطفال مع حوكمة، source-registry structure، knowledge-registry structure، جداول الحوكمة (source_registry/rights_ledger/provider_resource_registry)، جسر IIIF مع Allowlist دقيق، مصادقة JWT + httpOnly، بناء ناجح، tsc ناجح، P0 ناجح |
| **موثق فقط** | 28 سجل source/rights/provider (الجداول موجودة، المليء غير مؤكد)، 158 نسخة OpenITI (مسجلة، غير منتقلة إلى DB)، Jina REST responders (اتصال أولي فقط) |
| **مقترح (غير منفذ)** | Ingestion Pipeline production (Acquire→Verify→Transform→Validate→Load)، جداول ingestion_audit/DLQ، normalize_arabic + pg_trgm، content_embeddings + pgvector، reranker، enhanced content_reviews مع مؤهلات مراجع، source linkage FK، text layers، children_adaptations table |
| **غير مختبر** | تقييم البحث العربي (20 استعلام، غير منشأ)، Jina OCR مع صورة فعلية، أدوات Jina غير المختبرة (5 أدوات) |
| **مسدود** | DB/JWT على Vercel، Git push 403، Gallica/QDL 403، Sunnah.com بدون Key، Quran Foundation بدون OAuth2، مراجعة علمية 0/206، حديث إنتاجي 0 سجل |
| **غير begun** | مراجعون ومعايرة، مجموعة معيار ذهبي، OpenITI ingestion، بحث دلالي هجين، رؤوس أمان (CSP/HSTS) |

**التناقضات الرئيسية مع الكود:** جداول المحتوى لا تحتوي `source_id` FK ولا `content_sha256` ولا text layers (معاكس لـ `CONTENT_PROVENANCE_SCHEMA.md`); البحث الحالي `ILIKE`/`includes` بدون تطبيع عربي (معاكس لـ `ARABIC_RETRIEVAL_EVALUATION.md`); `content_reviews` بسيط لا مؤهلات (معاكس لـ `RELIGIOUS_REVIEW_QUEUE.md` §3.3).

**سر مكشوف:** `JINA_API_KEY` ظاهر نصيًا في REALITY_AUDIT.md:242 (انظر SECRET_FORENSICS_REPORT.md).

---

## E. استعادة المستودع (Git Recovery)

| البند | القيمة |
|---|---|
| Starting HEAD | `4504093acd52314ed7d827cef44cd1c51343a0b4` (لم يتغير أثناء Sprint 0) |
| Final HEAD | `4504093acd52314ed7d827cef44cd1c51343a0b4` |
| origin/main | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` |
| ahead / behind | `3 / 0` |
| commits محلية غير منشورة | `9826d46` (مكتبة + IIIF Internet Archive)، `4f2e54a` (مصادر)، `4504093` (قرآن) |
| untracked files (محفوظة) | `artifacts/forensic-audit/`، `artifacts/knowledge-engine/`، `scripts/capture-library-detail.mjs` |
| العمل الفريد المحفوظ | كل ما سبق — لا عمل مفقود |
|GitHub publishing blocker | 403 (بريد `daynightae-cmyk` غير مؤكد) — يتطلب إجراء المالك |
| تعديلات هذا الوكيل (Sprint 0) | `server/content-routes.ts`، `server/create-public-content-app.ts`، `scripts/iiif-reader.test.ts`، `package.json`، `package-lock.json` |

---

## F. إصلاح الأمن (SEC-1)

| معيار القبول | الحالة | الدليل |
|---|---|---|
| POST بدون مصادقة → 401/403 | ✅ | `authenticateToken` يُعيد 401 عند عدم وجود توكن |
| POST بمستخدم موثق → نجاح | ✅ | `reviewerId` من `req.user.userId` |
| reviewerId مزور من العميل → يُتجاهل | ✅ | `void body`، القيمة من الجلسة فقط |
| مراجعة مرتبطة بمستخدم حقيقي → هوية صحيحة | ✅ | `authedReq.user?.userId` |
| GET عام يظل يعمل | ✅ | مسارات GET غير متغيرة |
| جلسة منتهية → رفض | ✅ | `expired_token` → 403 |
| JWT غير صالح → رفض | ✅ | `invalid_token` → 403 |
| fail-closed الافتراضي | ✅ | غياب requireAuth → 401 |
| P0 الاختبارات الأمنية ناجحة | ✅ | 1098/1098 כולל auth/iiif/security |
| TypeScript ناجح | ✅ | exit 0 |
| Build ناجح | ✅ | dist prodotto |

---

## G. اختبارات P0

| المقياس | القيمة |
|---|---|
| الأمر المنفذ | `npm run test:p0` |
| عدد الاختبارات | 1098 |
| عدد السווites | 138 |
| نجح | 1098 |
| فشل | 0 |
| متخطٍ (skipped) | 0 |
| ملغي | 0 |
| المدة | ~69.4 ثانية |
| اختبار IIIF المستهدف | 8/8 ناجح (gallica = provider_blocked) |
| حالة عامة | ✅ أخضر بالكامل، لا اختبار معطل أو متخطٍ لإظهار النجاح |

---

## H. أمان التبعيات (Dependency Security)

| الحزمة | قبل | بعد | الخطورة | ملاحظة |
|---|---|---|---|---|
| `ws` | `^8.18.0` | `^8.23.1` | High → تم الإصلاح | Minor، متوافق |
| `cross-spawn` (transitive) | `7.0.6` | `^7.1.2` (dev) | Critical → تم الإصلاح | Minor، عبر cross-env/eslint/others |
| `zod` | `^3.24.2` | لم يتغير | High → استثناء آمن | يحتاج Major إلى 4.6.7 (كسر) — لم تُنفذ في Sprint 0 |
| `zod-validation-error` | `<=4.0.0-beta.2` | لم يتغير | High (via zod) | مرتبطة بترقية zod |

**النتيجة:** `npm audit --omit=dev` يُظهر الآن فقط `zod` + `zod-validation-error` (2 High، مرتبطان بـ Major). لا Critical متبقٍ. لا High في تبعيات الإنتاج باستثناء الزوج الموثق.

---

## I. فحص الأسرار (Secret Forensics)

| البند | النتيجة |
|---|---|
| أداة الفحص | `gitleaks` غير مثبت — فحص يدوي (grep) فقط |
|secret مكشوف | `JINA_API_KEY` في `artifacts/knowledge-engine/REALITY_AUDIT.md:242` |
| النوع | مفتاح Jina AI API |
| في Git؟ | لا — الملف غير متعقب |
| قيمة السر مطبوعة في التقرير؟ | لا (ممنوع) |
| حالة التدوير | لم يُدوّر — يتطلب إجراء المالك |
| إجراء المالك | تدوير المفتاح على منصة Jina، إزالة القيمة من المستند، تحديث Vercel، التحقق من عدم وجوده في ملفات أخرى |

---

## J. قاعدة البيانات والإنتاج (Database & Production)

| البند | الحالة | الدليل |
|---|---|---|
| Vercel project | مرتبط بـ `daynightae-cmyk/YaRasoolAllah` | `04_GIT_AUDIT.md` |
| إنتاج حي | `https://www.yarasoolallah.it.com` | `README.md` للتدقيق |
| أحدث Deployment | `8414777447` على SHA `321ff6f0fa59` | `04_GIT_AUDIT.md` §6 |
| `/api/health` إنتاج | 503 RUNTIME_CONFIG_MISSING | probe مباشر (EVIDENCE_MANIFEST.md §2) |
| `/api/health` تطوير محلي | 200 | `03_LAST_STATE.md` §4 |
| `DATABASE_URL` على Vercel | غير مضبوط | يؤدي إلى وضع memory و 503 إنتاجًا |
| `JWT_SECRET` على Vercel | غير مضبوط | يؤدي إلى فشل المصادقة |
| `JINA_API_KEY` على Vercel | غير مضبوط | موجود محليًا فقط |
| DB على الإنتاج | In-memory فقط (مفقود عند إعادة التشغيل) | `server/env.ts` `getPersistenceMode()` |
| migrations على إنتاج | ممنوع في Sprint 0 | عقد Sprint 0 |
| إجراء المالك | ضبط DATABASE_URL + JWT_SECRET (+ JINA_API_KEY إن لزم) على Vercel، ثم إعادة probe |

---

## K. البناء و TypeScript (Build & TypeScript)

| الفحص | الأمر | النتيجة |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | exit 0 (ناجح) |
| البناء | `npm run build` | 성공 — vite 2502 module + esbuild dist 3.6MB |
| تحذير البناء | حجوم كبيرة (index-CuQtVM7l.js 1.3MB، review-gates 10.5MB) | معروف من التدقيق — أمر أداء، ليس كسر بناء |

---

## L. اختبار الانحدار (Regression Testing)

모든 المسارات العامة remained تعمل (GET /api/content/* جميعها 200 في الاختبارات والتدقيق).
المسارات المحمية تظل محمية (requireAuth على `POST /api/content/reviews` في كلا التطبيقين).
P0 suite 1098/1098 ناجح — بما في ذلك اختبارات المصادقة (auth.test.ts, auth-access.test.ts)، الأمان (security-http.test.ts)، IIIF (iiif.test.ts, iiif-mount.test.ts, iiif-reader.test.ts)، CORS (public-content-cors.test.ts)، والمسارات (vercel-main-api.test.ts).
لا انحدار في الصفحات العامة، القراءة، أو المكتبة.

---

## M. سجل المهام (Backlog)

المهام التي أُغلقت في Sprint 0 (بدليل):

- **B-00 (fix p0 suite):** `scripts/iiif-reader.test.ts` مصلح؛ P0 1098/1098؛ tsc exit 0؛ build ناجح. — **مغلق** (ما عدا النشر المحظور 403).
- **SEC-1 / B-02 (Authenticated Review Writes):** تم إصلاح الكود على كلا التطبيقين؛ reviewerId من الجلسة فقط. — **مغلق على مستوى الكود** (نشر محظور 403).
- **B-03 (Dependency security):** `ws` و `cross-spawn` تم إصلاحهما؛ `zod` استثناء آمن موثق. — **مغلق جزئيًا** (استثناء zod مفتوح لسprint لاحق).

المهام المفتوحة (تحتاج إجراء المالك أو Sprint لاحق):

- **B-01 (ضبط إنتاجية):** DATABASE_URL + JWT_SECRET على Vercel → `/api/health` 200. — **مفتوح** (بانتظار المالك).
- **تأكيد بريد GitHub + push:** — **مفتوح** (بانتظار المالك).
- **ترقية zod إلى 4.6.7:** — **مفتوح** ( Sprint لاحق، تقييم توافق).
- **gitleaks على التاريخ الكامل:** — **مفتوح** (أداة غير مثبتة).
- **مراجعة علمية 0/206:** — **مفتوح** (غير تقني، يحتاج مراجعين).
- **تدوير JINA_API_KEY:** — **مفتوح** (بانتظار المالك).

---

## N. إجراءات المالك (Owner Actions) — قائمة واحدة في النهاية

جميع الإجراءات التي تتطلب تدخل المالك فقط، مجمعة هنا:

1. **تأكيد بريد حساب GitHub** (`daynightae-cmyk`) → تمكين `git push origin main` → CI أخضر → نشر.
2. **منح صلاحية Vercel** لهذا الوكيل (أو تنفيذ الضبط من المالك) لضبط متغيرات البيئة.
3. **ضبط `DATABASE_URL` على Vercel** (Neon production branch) → تفعيل `persistence: "postgres"`.
4. **ضبط `JWT_SECRET` على Vercel** (≥32 حرف، غير محظور) → تفعيل المصادقة.
5. **ضبط `JINA_API_KEY` على Vercel إنتاجًا** (إن دعت الحاجة).
6. **تشغيل migrations على Production DB** مرة واحدة (بعد ضبط DATABASE_URL) — **ممنوع في Sprint 0، يُنفذ بعد موافقة المالك**.
7. **تثبيت `gitleaks`** وتشغيل `gitleaks detect --log-opts="--all"` على التاريخ الكامل → إبطال أي مفتاح مسرّب وتوثيقه.
8. **تدوير `JINA_API_KEY`** على منصة Jina → إزالة القيمة النصية من `artifacts/knowledge-engine/REALITY_AUDIT.md:242` → تحديث Vercel → التحقق من عدم وجود القيمة في ملفات أخرى.
9. **إعادة probe `/api/health`** → توقع 200 مع `persistence: "postgres"`.
10. **مراجعة علمية بشرية** للمحتوى (0/206 توقيع حاليًا) — غير تقني، يحتاج مراجعين مؤهلين.

---

## O. توصية سبринق تالي (Next Sprint Recommendation)

بناءً على الأدلة، Sprint 1 يجب أن يركز على:

1. **التشغيل (P0):** ضبط `DATABASE_URL` + `JWT_SECRET` (+ `JINA_API_KEY`) على Vercel، تشغيل migration مرة واحدة، تأكيد `/api/health` = 200، إثبات رحلة تسجيل→جلسة→تقدّم→إشارات→إعدادات صلاة.
2. **النشر:** push الـ3 commits المحلية بعد تأكيد بريد GitHub، ومراقبة CI.
3. **أمان التبعيات:** تقييم توافق zod v4.6.7 وترقيته مع zod-validation-error، ثم إعادة tsc/test/build/audit.
4. **فحص الأسرار التاريخي:** تثبيت gitleaks وتشغيل فحص على التاريخ الكامل.
5. **المحتوى:** البدء في مراجعة علمية بشرية لمجموعة MVP محدودة (معرفة، أطفال، ترجمات).

لا يُبدأ أي من Sprint 1 تلقائيًا — ينتظر توجيه المالك بعد استلام هذا التقرير.

---

## نهاية التقرير

جميع الأدلة والتقارير द씩ة في:
`artifacts/forensic-audit/sprint-0/`

- `SESSION_RECOVERY_AND_RECONCILIATION.md`
- `KNOWLEDGE_ENGINE_REVIEW.md`
- `REPOSITORY_RECOVERY_REPORT.md`
- `SECURITY_REMEDIATION_REPORT.md`
- `DEPENDENCY_SECURITY_REPORT.md`
- `SECRET_FORENSICS_REPORT.md`
- `PRODUCTION_READINESS_REASSESSMENT.md`
- `SPRINT_0_REPORT.md` (هذا الملف)
- `EVIDENCE_INDEX.md` (مؤشر الأدلة)

---