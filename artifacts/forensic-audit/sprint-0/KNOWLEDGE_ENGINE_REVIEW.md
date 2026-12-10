# مراجعة محرك المعرفة (Knowledge Engine Review) — Sprint 0

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**المستندات المراجعة:** 10 ملفات في `artifacts/knowledge-engine/` (غير متعقبة في Git)
**تاريخ المراجعة:** 2026-12-09
**منفذ المراجعة:** الوكيل التقني الرئيسي (KNOUX MAX)
**المنهج:** كل ادعاء يُصنَّف إلى أحد هذه الفئات: مطبق (Implemented) / موثق فقط (Documented) / مقترح (Proposed) / غير مختبر (Untested) / مسدود (Blocked) / غير begun (Not Started) / غير معروف (Unknown). ويتم التحقق من كل ادعاء مهم مقابل الكود الحقيقي في المستودع.

---

## 1. الملفات العشر التي راجعتها

| # | الملف | الغرض |
|---|---|---|
| 1 | `REALITY_AUDIT.md` | تدقيق حقيقة الحالة الفعلية للمنصة |
| 2 | `PRODUCTION_READINESS.md` | تقييم جاهزية الإنتاج |
| 3 | `DATA_COVERAGE_REPORT.md` | تغطية البيانات حسب المجال |
| 4 | `RELIGIOUS_REVIEW_QUEUE.md` | قائمة المراجعة العلمية والحوكمة |
| 5 | `SOURCE_REGISTER.md` | سجل المصادر والحقوق والإسناد |
| 6 | `INGESTION_PIPELINE.md` | خط أنابيب استقبال المحتوى |
| 7 | `CONTENT_PROVENANCE_SCHEMA.md` | مخطط توثيق المحتوى المقترح |
| 8 | `ARABIC_RETRIEVAL_EVALUATION.md` | إطار تقييم البحث العربي |
| 9 | `API_CAPABILITY_MATRIX.md` | مصفوفة إمكانيات واجهات برمجة المصادر |
| 10 | `JINA_TOOL_INVENTORY.md` | جرد أدوات Jina |

---

## 2. ما هو مطبق بالفعل (IMPLEMENTED — موجود في الكود الحقيقي)

| المجال | الدليل من الكود | الحالة |
|---|---|---|
| نص القرآن 114 سورة / 6,236 آية | `shared/quranChapters.ts` (114)، `client/src/data/quranCorpus.ts` (6,236)، Tanzil SHA-256 موثق | ✅ مطبق |
| surrogate collections talk (6 مجموعات حديث) | `shared/hadith.ts`، `server/hadith.ts`، metadata فقط `isAvailable: false` | ✅ مطبق (بيانات تعريفية فقط) |
| 4 عينات تطويرية للحديث | `client/src/data/hadithData.ts` ، مصممة صريحة كعينات غير إنتاجية | ✅ مطبق (معلن) |
| ~30 إدخال معرفة | `shared/knowledge-registry.ts`، `client/src/data/islamicContent.ts` | ✅ مطبق |
| سجل المصادر (12 موردًا) | `shared/source-registry.ts` | ✅ مطبق |
| سجل المعرفة (65 عملًا، 158 نسخة OpenITI) | `shared/knowledge-registry.ts` | ✅ مطبق (ببليوغرافي) |
| 45 قصة أطفال | `shared/kids-stories/index.ts` + الوحدات الخمس | ✅ مطبق |
| سياسات الحوكمة للأطفال | `shared/kids-media-governance.ts` (no_prophetic_depiction، platform_original) | ✅ مطبق |
| seedatabase idempotent عند كل إقلاع | `server/seed.ts` (Quran, hadith samples, knowledge) | ✅ مطبق |
| جداول الحوكمة (source_registry, rights_ledger, provider_resource_registry) | `shared/schema.ts` | ✅ مطبق |
| جسر IIIF مع Allowlist دقيق + HTTPS + حد 8MB + 3 تحويلات | `server/iiif.ts`، `shared/iiif.ts` | ✅ مطبق |
| مصدر IIIF عامل (Internet Archive / BULAC) | `server/iiif.ts` PROVIDERS يحتوي `iiif.archive.org` | ✅ مطبق (محلي) |
| مصادقة JWT HS256 + httpOnly cookie | `server/auth.ts`، `server/auth-session.ts` | ✅ مطبق |
| fail-closed على الخادم الذاتي (`routes.ts`) | `registerContentRoutes(app, { requireAuth: authenticateToken })` | ✅ موجود مسبقًا |
| write على المراجعات محمي (الخادم الذاتي) | `content-routes.ts` POST مع authenticateToken | ✅ موجود مسبقًا |
| بناء exitoso (`npm run build`) | تم التشغيل في Sprint 0 — exit 0 | ✅ مؤكّد |
| TypeScript (`npx tsc --noEmit`) | تم التشغيل في Sprint 0 — exit 0 | ✅ مؤكّد |
| P0 suite 1098/1098 | تم التشغيل في Sprint 0 — 0 فاشل | ✅ مؤكّد |

---

## 3. ما هو موثق فقط (DOCUMENTED — غير متأكد من تطبيقه الفعلي)

| المجال | ما ورد في وثائق KE | status في الكود |
|---|---|---|
| source_registry 28 سجلًا مع artifactSha256 | `SOURCE_REGISTER.md` §4 | الجدول موجود في `shared/schema.ts` لكن لا دليل على أن 28 سجلًا موجودين فعليًا في DB |
| rights_ledger 28 سجلًا | `SOURCE_REGISTER.md` | الجدول موجود، المليء غير مؤكد |
| provider_resource_registry 28 سجلًا | `SOURCE_REGISTER.md` | الجدول موجود، المليء غير مؤكد |
| 65 عملًا OpenITI مع 158 نسخة | `DATA_COVERAGE_REPORT.md` §5 | السجل موجود في الكود، لكن النسخ غير منتقلة إلى DB (0 في الإنتاج) |
| 158 نسخة مثبتة على commit `cfc4157a…` | `SOURCE_REGISTER.md` §4.1 | مقتبس من知識 registry، غير مؤكد عبر git submodule/pinning فعلي |
| Jina REST endpoints responders | `JINA_TOOL_INVENTORY.md` §4 | اختبار اتصال أولي فقط، ليس تكاملًا وظيفيًا في المنصة |
| تحميل Tanzil بسكريبت `scripts/ingest-tanzil-quran.ts` | `INGESTION_PIPELINE.md` §1.3 | السكربت موجود كمرجع، لم يُشغل في Sprint 0 |

---

## 4. ما هو مقترح (PROPOSED — تصميم غير منفذ)

| المجال | المقترح في وثائق KE | التنفيذ في الكود |
|---|---|---|
| خط أنابيب استقبال إنتاجي (Acquire → Verify → Transform → Validate → Load) | `INGESTION_PIPELINE.md` §2 | غير منفذ؛ يوجد فقط `seed.ts` عند الإقلاع |
| جداول `ingestion_audit` و `ingestion_dead_letter` | `INGESTION_PIPELINE.md` §5.2/§6.1 | غير موجودة في `shared/schema.ts` |
| دالة PostgreSQL `normalize_arabic()` + أعمدة `*_search` | `ARABIC_RETRIEVAL_EVALUATION.md` §3.2 | غير موجودة في الكود؛ البحث الحالي `ILIKE`/`includes` فقط |
| جدول `content_embeddings` مع pgvector (VECTOR(1024)) | `ARABIC_RETRIEVAL_EVALUATION.md` §4.3 | غير موجود |
| reranker عبر Jina مباشرة في مسار البحث | `ARABIC_RETRIEVAL_EVALUATION.md` §4.2 | غير منفذ |
| Enhanced `content_reviews` مع مؤهلات المراجع | `RELIGIOUS_REVIEW_QUEUE.md` §3.3 / `CONTENT_PROVENANCE_SCHEMA.md` §2.2 | `content_reviews` في `shared/schema.ts` بسيط (لا مؤهلات، لا دقة أطراف) |
| Source linkage FK من جداول المحتوى إلى `source_registry` | `CONTENT_PROVENANCE_SCHEMA.md` §2.2 | غير موجود؛ جداول المحتوى تستخدم حقل `source` نصي فقط |
| Text layers (SOURCE_TEXT / OCR / NORMALIZED / …) | `CONTENT_PROVENANCE_SCHEMA.md` §3 | غير منفذ |
| Children's adaptations table منفصلة | `CONTENT_PROVENANCE_SCHEMA.md` §2.2 | غير موجود؛ القصص في `knowledge_entries` |

---

## 5. ما هو غير مختبر (UNTESTED)

| العنصر | السبب |
|---|---|
| TypeScript check | لم يُنفذ في وثائق KE؛ تم تنفيذه في Sprint 0 — exit 0 |
| اختبار�ipeline الاستقبال | لا توجد اختبارات unite/integration للـpipeline المقترح |
| Arabic retrieval evaluation set (20 استعلام) | معرف في `ARABIC_RETRIEVAL_EVALUATION.md` §5 ولكن غير منشأ |
| Jina OCR مع صورة فعلية | `JINA_TOOL_INVENTORY.md` §5.2 — غير مختبر مع صورة |
| Jina `search_arxiv`, `search_ssrn`, `search_images`, `search_jina_blog`, `deduplicate_strings` | `JINA_TOOL_INVENTORY.md` §2 — غير مختبر |
| تقييم بصري PICSEL_IDENTICAL | لا يوجد؛ أقرب قياس 68.3–81.9% تشابه |

---

## 6. ما هو مسدود (BLOCKED)

| العنصر | المانع | المصدر |
|---|---|---|
| production DATABASE_URL / JWT_SECRET | غير مضبوط على Vercel | `REALITY_AUDIT.md` §8 / `PRODUCTION_READINESS.md` |
| Git push إلى origin | 403 (بريد GitHub غير مؤكد) | `BLOCKERS_20261209.md` |
| Gallica / QDL IIIF | HTTP 403 من المصدر | `server/iiif.ts` يُبلغ provider_blocked |
| Sunnah.com API | keine Key، حقوق غير مراجعة | `SOURCE_REGISTER.md` §3.1 |
| Quran Foundation API | keine OAuth2 credentials | `SOURCE_REGISTER.md` §2.3 |
| مراجعة علمية بشرية لأي محتوى | 0/206 توقيع، جميع المراجعين شاغرون | `RELIGIOUS_REVIEW_QUEUE.md` §7 |
| حديث corpus إنتاجي | 0 سجلات إنتاجية، 4 عينات فقط | `DATA_COVERAGE_REPORT.md` §3 |

---

## 7. ما هو غير begun (NOT STARTED)

| العنصر | المصدر |
|---|---|
| reviewer onboarding / calibration | `RELIGIOUS_REVIEW_QUEUE.md` §6 |
| gold-standard evaluation set создания | `RELIGIOUS_REVIEW_QUEUE.md` §4 / `ARABIC_RETRIEVAL_EVALUATION.md` §5 |
| ingestion pipeline production | `INGESTION_PIPELINE.md` §2 |
| semantic search hybrid | `ARABIC_RETRIEVAL_EVALUATION.md` §4 |
| OpenITI ingestion of 158 versions | `DATA_COVERAGE_REPORT.md` §11 |
| CSP / HSTS headers | `PRODUCTION_READINESS.md` §6 |

---

## 8. ما هو غير معروف (UNKNOWN)

| العنصر | السبب |
|---|---|
| عدد السجلات الفعلية في source_registry / rights_ledger / provider_resource_registry | غير مُستفسر من DB؛ الوثائق تزعم 28 لكل |
| هل تم تشغيل seed على بيئة اختبار فعلية | غير مؤكد؛ محليًا في-memory |
| حالة إصدارات OpenITI الـ158 في DB | مسجلة كمربوطة، غير منتقلة |
| تكامل Jina REST فعلي في مسار плаtfورم | اختبار اتصال فقط، لا استدعاء في الكود المنفذ |

---

## 9. التناقضات مع الأوديت forensic

| # | الادعاء في KE | ما يظهره الأوديت / الكود |
|---|---|---|
| 1 | `REALITY_AUDIT.md` يذكر Jina API key Present | مؤكد في السطر 242 — لكن **القيمة مكشوفة نصيًا** في المستند نفسه (سر يحتاج تدوير) |
| 2 | `PRODUCTION_READINESS.md` يدّعي Security «JWT HS256 ✅، httpOnly ✅» | صحيح للخادم الذاتي، لكن `create-public-content-app.ts` كان يُسجل content routes **بدون requireAuth** — ثغرة أُصلحت في Sprint 0 |
| 3 | `DATA_COVERAGE_REPORT.md` يذكر OpenITI 158 نسخة «cleared» | صحيح في السجل، لكن **0 في DB** — لا ingestion |
| 4 | `RELIGIOUS_REVIEW_QUEUE.md` §2.1 classement Quran surahs/ayahs كـ `verified` | सही للنص (Tanzil SHA)، لكن الترجمات/التفسير `pending_review` — صادق |
| 5 | `API_CAPABILITY_MATRIX.md` يُدرج `POST /api/content/reviews` JWT ✅ | صحيح للخادم الذاتي، **غير صحيح** للـ public Vercel app قبل Sprint 0 |

---

## 10. التناقضات مع الكود

| # | وثيقة KE | الكود الفعلي |
|---|---|---|
| 1 | `INGESTION_PIPELINE.md` يصف pipeline خمس مراحل مع gates | الكود يحتوي فقط `seed.ts` عند الإقلاع (idempotent upserts) — لا pipeline، لا DLQ، لا audit |
| 2 | `ARABIC_RETRIEVAL_EVALUATION.md` يصف `normalize_arabic()` SQL + tsvector + pg_trgm | غير موجود؛ البحث الحالي `ilike(...%query%)` على `textAr` الخام |
| 3 | `CONTENT_PROVENANCE_SCHEMA.md` يصف FK من `quran_ayahs.source_id` → `source_registry` | الكود: `quran_ayahs.source` نصي افتراضي `"tanzil"`، لا FK |
| 4 | `RELIGIOUS_REVIEW_QUEUE.md` §3.3 `ContentReviewDecision` مع مؤهلات مراجع | `content_reviews` في `shared/schema.ts`: `reviewer_id`، `decision`، `decision_note` فقط — لا مؤهلات، لا دقة أطراف |

---

## 11. التناقضات مع قاعدة البيانات (بما يمكن استنتاجه)

- جداول الحوكمة (`source_registry`, `rights_ledger`, `provider_resource_registry`) موجودة في `shared/schema.ts`، لكن لا يوجد دليل على أنها م-populated بـ 28 سجلًا كما تزعم الوثائق (لا seed function لها في `seed.ts`).
- جدول `content_reviews` فارغ (0 سجلات) حسب `REALITY_AUDIT.md` §3 — يتوافق مع `RELIGIOUS_REVIEW_QUEUE.md` (0 مراجعات).
- جداول المحتوى (`quran_surahs`, `quran_ayahs`, `hadith_records`, `knowledge_entries`) لا تحتوي `source_id` FK ولا `content_sha256` ولا text layers — معاكس تمامًا لما يقترحه `CONTENT_PROVENANCE_SCHEMA.md`.

---

## 12. حالة مصادر المحتوى وحقوقها

| المصدر |権限 | الإنتاج جاهز؟ | ملاحظة |
|---|---|---|---|
| Tanzil Uthmani-min v1.1 | Cleared (CC BY 3.0) | ✅ نعم | SHA-256 موثق، النص الوحيد المستخدم |
| AlQuran Cloud (3 ترجمات) | api_only | ✅ نعم (live) | no caching |
| QuranEnc (2 ترجمة + الميسر) | cleared / api_only | ✅ نعم (live لل التفسير) | translations cacheable |
| MP3Quran | Cleared streaming | ✅ نعم | مزود واحد فقط |
| OpenITI 158 نسخة | Cleared public domain | ❌ غير منتقلة إلى DB | reader budget 32MiB |
| Sunnah.com | needs_review + keine Key | ❌ مسدود | لا corpus إنتاجي |
| Quran Foundation | needs_review + keine OAuth2 | ❌ مسدود | |
| Gallica / QDL IIIF | item_by_item_review | ❌ 403/502 | Internet Archive/BULAC عامل بديل |
| قصص الأطفال 45 | editorial_review_pending + scholarly_review_pending | ❌ غير مراجعة | platform_original، no_prophetic_depiction |

---

## 13. حالة البحث العربي

- **الحال الحالي:** بحث بالـ `ILIKE` / `.includes()` على النص الخام، بدون تطبيع عربي (حركات، همزات، ياء/ألف مقصورة، تاء مربوطة، تطويل).
- **المقترح في KE:** دالة `normalize_arabic()` PostgreSQL + أعمدة `*_search` + pg_trgm indexes (غير منفذ).
- **المقترح المتقدم:** Jina embeddings (1024D) + reranker + hybrid RRF (غير منفذ).
- **التقييم:** لا يوجد بحث عربي مواكب للمتطلبات الإنتاجية؛ كل ما هو موثق في `ARABIC_RETRIEVAL_EVALUATION.md` هو إطار غير منفذ ولا غير مختبر.

---

## 14. حالة Jina

| الأداة | الحالة في KE | الحالة الفعلية |
|---|---|---|
| `search_web` | ✅ Working | تم اختبار اتصال أولي عبر MCP |
| `read_url` | ✅ Working | تم اختبار اتصال أولي |
| `capture_screenshot_url` | ✅ Available | غير مستدعى |
| `sort_by_relevance` | ✅ Working | تم اختبار rerank الأولي |
|其他 6 أدوات | ⚠️ Not tested | غير مختبرة |
| REST embeddings | ✅ Connectivity test passed | 1024D، اختبار عربي أولي فقط |
| REST rerank | ⚠️ Not directly tested | عبر MCP فقط |
| REST OCR (jina-ocr-v1) | ⚠️ Not tested with image | Page-level فقط |
| **التقييم العام:** الاتصال الأولي نجح، لكن **لا تكامل وظيفي في المنصة** (لا استدعاءات Jina في الكود المنفذ)، ولا اختبار لمعدل 429/التimeouts في سياق حقيقي. |

---

## 15. ما يمكن الاحتفاظ به واعتماده

1. السجلات البيانات الحقيقية: Quran 114/6236 (Tanzil SHA)، hadith metadata 6، 4 عينات تطويرية معلنة، ~30 معرفة، 45 قصة أطفال مع حوكمة، source-registry structure، knowledge-registry structure.
2. جداول الحوكمة (`source_registry`, `rights_ledger`, `provider_resource_registry`) — هيكل جيد يُبنى عليه.
3. جسر IIIF مع Allowlist دقيق — آمن ومطبق؛ مصدر Internet Archive/BULAC عامل محليًا.
4. مصادقة JWT + httpOnly + fail-closed على الخادم الذاتي — Applied and hardened in Sprint 0.
5. Build + tsc + P0 suite — جميعها أخضر في Sprint 0.

---

## 16. ما يجب استكماله

1. **إزالة سر JINA_API_KEY المكشوف** من `REALITY_AUDIT.md:242` وتدوير المفتاح (إجراء المالك).
2. **تفعيل requireAuth على `create-public-content-app.ts`** — تم في Sprint 0.
3. **بناء Ingestion Pipeline production** مع جداول `ingestion_audit` / `ingestion_dead_letter`.
4. **تطبيع عربي + pg_trgm** على جداول المحتوى.
5. **ربط جداول المحتوى FK بـ `source_registry`** وإضافة `content_sha256` + text layers (مسار migration متعدد مراحل).
6. **OpenITI ingestion** لـ 158 نسخة (بعد تفعيل DB).
7. **مراجعة علمية بشرية** لكل المحتوى المعرض للإنتاج (0/206 حاليًا).
8. **تقييم Jina وظيفيًا** (429 handling، timeouts، OCR مع صورة فعلية، reranker 직접).

---

## 17. توصيات التنفيذ المستقبلية (بدون بدء تلقائي)

- Sprint T1: تفعيل DB + secrets على Vercel، تشغيل seed idempotent، تأكيد `/api/health` = 200 `persistence: "postgres"`.
- Sprint T2: Migration Content Provenance Phase 1 (إضافة source_id/resource_id/content_sha256 nullable)، backfill، ثم NOT NULL.
- Sprint T3: Arabic normalization + pg_trgm indexes + تحديث Endpoints للبحث.
- Sprint T4: OpenITI ingestion أول دفعة (أعمال Seerah/Tafsir الأصغر من 32MiB).
- Sprint T5: مراجعة علمية أولية على MVP (10 معرفة + 10 أطفال + ترجمات Quran).
- تكرار zod v4.6.7 بعد تقييم تأثير الكسر (major upgrade) — غير مضمّن في Sprint 0.

---