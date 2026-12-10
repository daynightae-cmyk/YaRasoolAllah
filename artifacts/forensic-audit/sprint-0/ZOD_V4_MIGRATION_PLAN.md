# خطة توافق Zod v4 — Migration Plan (مستقلة، غير مطبقة على الإنتاج في Sprint 0.1)

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**التاريخ:** 2026-12-10
**الغرض:** تخطيط ترقية zod من `^3.24.2` إلى `^4.6.7+` (إصلاح ثغرة High GHSA-mrhx-c7xc-m3w5) دون كسر الإنتاج.
**الحالة:** مخططة فقط — غير مطبقة (ترقية Major كاسرة، تحتاج إثبات توافق أولًا).

---

## 1. جرد استخدامات Zod في الكود

الملفات التي تستورد `zod` بشكل مباشر (حقيقي، غير False-positive):

| الملف | الاستعمال |
|---|---|
| `server/routes.ts` | `z.object({...})` لسchemas التسجيل/الدخول/تعديل الملف الشخصي |
| `server/auth-routes.ts` |Schemas المصادقة (الهاتف، passkey، جوجل) |
| `server/iiif.ts` | `z.string().url().max(800)` لرابط المانيفست |
| `server/mp3quran-catalog.ts` | Schema فهرس MP3Quran |
| `server/open-library.ts` | Schema مكتبة مفتوحة |
| `server/openiti-reader.ts` | Schema قارئ OpenITI |
| `server/quran-tafsir.ts` | Schema التفسبر |
| `server/quran-translations.ts` | Schema ترجمات القرآن |
| `server/quranenc-translations.ts` | Schema QuranEnc |
| `server/assistant.ts` | Schema المساعد |
| `shared/schema.ts` | `createInsertSchema` من `drizzle-zod` + `z` لجميع جداول DB |
| `shared/evidence-contract.ts` | عقد الأدلة |
| `shared/source-governance.ts` | تقييم استخدام الموارد (evaluateResourceUsage) |

ملاحظة: `zod-validation-error` يُستخدم لتحويل أخطاء Zod إلى رسائل صديقة (على الأرجح في `routes.ts` أو middlewares). يعتمد على zod v3 مباشرة.

**لا استخدامات zod في:** `client/` (الـ false positives في `draco_decoder.js` و`media-discovery.generated.ts` هي نصوص URLs تحتوي على substring "zod"، ليست مكتبة).

---

## 2. توافق zod-validation-error

| الحزمة | الإصدار الحالي | الاعتماد على zod | ملاحظة |
|---|---|---|---|
| `zod` | `^3.24.2` | — | الثغرة High |
| `zod-validation-error` | `^3.4.0` | يعتمد على zod v3 مباشرة | عند ترقية zod إلى v4، يُحتاج ترقية zod-validation-error إلى v5+ (أو ما يدعم zod v4) |

**مسار الترقية:** zod v4 + zod-validation-error v5 معًا، في نفس PR، مع اختبار جميعSchemas.

---

## 3. التغييرات الكاسرة المتوقعة في zod v4 (لتقييم)

| المجال | zod v3 | zod v4 (المتوقع) | الأثر على YaRasoolAllah |
|---|---|---|---|
| `.nonnull()` | مدعوم | مُزال؛ استخدم `.nullable().nullish()` أو `.optional()` | قد يؤثر على حقول schema اختيارية |
| `.strict()` | سلوك معين | تغيير في معالجة المفاتيح غير المعروفة |わり على schemas الإدخال |
| `.parse()` | يُرجع القيمة | تغييرات في أنواع الإرجاع | على مسارات API |
| `ZodType` hierarchy | — | إعادة هيكلة الأنواع الداخلية | على تخصيصات schema إن وُجدت |
| error format | `ZodError` | تغيير في هيكل الأخطاء | على zod-validation-error و middlewares |
| `.refine`, `.superRefine` | مدعوم | معظمه محفوظ | 낮은 الأثر |

**قرارك:** لا تُطبّق الترقية على الإنتاج حتى يتم إثبات التوافق عبر الاختبارات التجريبية أدناه.

---

## 4. اختبارات تجريبية معزولة (مسار الإثبات)

يُنفّذ في بيئة معزولة (لا touches الإنتاج، لا يُنشر):

1. إنشاء فرع محلي منفصل (مثل `zod-v4-eval`) من `main` الحالية.
2. `npm install zod@^4.6.7 zod-validation-error@^5` في ذلك الفرع فقط.
3. `npx tsc --noEmit` — رصد أخطاء الأنواع الناتجة عن تغييرات zod.
4. تشغيل اختبارات الوحدة المرتبطة: `server/auth.test.ts`, `server/security-http.test.ts`, `server/routes.ts` schemas، أي اختبار يُستدعي `insert*Schema.parse`.
5. `npm run test:p0` كاملة — التحقق من عدم انحدار.
6. `npm run build` — التحقق من نجاح البناء.
7. توثيق كل كسر وكيف تم إصلاحه.

**معيار النجاح:** tsc exit 0 + p0 1098/1098 + build 성공 على zod v4.

---

## 5. استثناء High المتبقي (موثق)

حتى اكتمال خطة zod v4 أعلاه وإثبات التوافق، يظل الاستثناء التالي ساريًا:

| الحزمة | الإصدار | الثغرة | الخطورة | سبب الاستثناء | مسار الحل |
|---|---|---|---|---|---|
| `zod` | `^3.24.2` | GHSA-mrhx-c7xc-m3w5 (memory exhaustion على constrained collections ضخمة) | High | الإصلاح المتاح (v4.6.7) هو Major كاسرة؛ الترقية العشوائية قد تكسر جميعSchemas validation في المنصة | خطة Zod v4 أعلاه؛ ترقية مع zod-validation-error v5 في PR منفصل بعد إثبات التوافق |
| `zod-validation-error` | `^3.4.0` | يعتمد على zod الضعيف | High (via zod) | تُحل تلقائيًا عند ترقية zod | مع خطة zod v4 |

**لا يوجد أي Critical متبقٍ.** لا يوجد أي High في تبعيات الإنتاج ما عدا الزوج أعلاه (مرتبط بـ Major مؤجل).

---

## 6. ما لا يُفعل في Sprint 0.1

- لا ترقية Major لـ zod في مسار الإنتاج.
- لا تغيير في `package.json` لـ zod (يبقى `^3.24.2`).
- لا ادعاء بأن ثغرة zod أُغلقت.

---