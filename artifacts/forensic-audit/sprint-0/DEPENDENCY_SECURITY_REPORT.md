# تقرير أمان التبعيات (Dependency Security Report) — Sprint 0

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**التاريخ:** 2026-12-09
**منفذ التقرير:** الوكيل التقني الرئيسي (KNOUX MAX)
**إصدار Node:** v24.21.0 · **إصدار npm:** 11.19.0

---

## 1. نقطة البداية (`npm audit --omit=dev` قبل أي تعديل)

| الحزمة | الإصدار الحالي | الثغرة | الخطورة | الإصلاح المتاح |
|---|---|---|---|---|
| `cross-spawn` (transitive) | `7.0.0` - `7.1.0` | Command injection on Windows (GHSA-ghv9-86vm-4v8m، GHSA-m6qr-m48x-3xhh، GHSA-w3gc-668g-rf8f) | **Critical** | `npm audit fix` |
| `ws` | `^8.18.0` | Memory exhaustion DoS via unbounded automatic pong responses (GHSA-37g9-w4hg-h9qr) | **High** | `^8.22.3+` |
| `zod` | `^3.24.2` | Memory exhaustion while validating oversized constrained collections (GHSA-mrhx-c7xc-m3w5) | **High** | `4.6.7+` (breaking change — Major) |
| `zod-validation-error` | `<=4.0.0-beta.2` | Depends on vulnerable `zod` | **High** (via zod) | tied to zod fix |

**الإجمالي:** 1 Critical + 3 High (في `npm audit --omit=dev` الأولي).

---

## 2. التحديثات التي نُفذت

### 2.1 `ws` — تم التحديث (متوافق، Minor)

```powershell
npm install ws@^8.22.3 --save
```
النتيجة: `ws` أصبح `^8.23.1` في `package.json`. تم إصلاح الثغرة High الخاصة به.

### 2.2 `cross-spawn` — تم التحديث (متوافق، Minor/Patch، devDependency)

```powershell
npm install cross-spawn@^7.1.1 --save-dev
```
النتيجة: `cross-spawn` أصبح `^7.1.2` في devDependencies. تم إصلاح الثغرات Critical الثلاث الخاصة به. هذه حزمة 전역ية تستخدمها `cross-env` / `eslint` / `@capacitor/cli` / `electron-builder` — كلها أدوات بناء وتطوير، ليس وقت تشغيل الإنتاج، لكن التحديث أُجري للاطمئنان.

### 2.3 `zod` — لم يتم التحديث (استثناء آمن)

السبب: الاقتراح المتاح هو `zod@4.6.7`، وهو **ترقية Major (breaking change)**据说它会導致 كسور في API (v4 تواجه تغييرات كاسرة كبيرة). وفقًا لعقد Sprint 0: "لا تنفذ ترقية Major عشوائية" و"إذا كانت إحدى الثغرات بلا إصلاح متوافق: لا تفرض تحديثًا يكسر التطبيق. سجل الإصدار والمخاطر. حدد مسار الحل الآمن. لا تدّعِ أن الثغرة أُغلقت."

بما أن الترقية إلى v4 تحتاج تقييم توافق شامل لكل استخدامات zod في المproject (schemas، middlewares، validations) وهو خارج نطاق Sprint 0 الآمن(decision reversible)، تم **ترك zod على ^3.24.2** وتسجيله كاستثناء موثق.

نفس الشيء ينطبق على `zod-validation-error` الذي يعتمد على zod الضعيف — يتم معالجته كجزء من مسار zod.

---

## 3. حالة ما بعد التحديث (`npm audit --omit=dev`)

```
zod  <4.6.6
Severity: high
Will install zod@4.6.7, which is a breaking change
node_modules/zod
  zod-validation-error  <=4.0.0-beta.2
    Depends on vulnerable versions of zod
2 high severity vulnerabilities
```

**المتبقّي:** 2 High فقط (`zod` + `zod-validation-error` عبره)، وكلاهما مربوطان بالترقية Major المحجوزة.

**المحذوفة:** `cross-spawn` Critical و `ws` High — لم تعد تظهر في التقرير.

---

## 4. الاستثناءات الموثقة (EXCEPTIONS)

| الحزمة | الإصدار | الثغرة | الخطورة | سبب الاستثناء | مسار الحل الآمن |
|---|---|---|---|---|---|
| `zod` | `^3.24.2` | Memory exhaustion على constrained collections ضخمة | High | الإصلاح المتاح (4.6.7) هو Major كاسر؛ الترقية العشوائية قد تكسر تطبيقًا معقدًا يستخدم zod في schemas والمسارات | تقييم توافق zod v4 في Sprint لاحق (مع تشغيل P0 + tsc + build بعد الترقية) ، أو تبني تخفيف على مستوى التطبيق (التحقق من الأحجام قبل تمريرها لـ zod schemas) |
| `zod-validation-error` | `<=4.0.0-beta.2` | تعتمد على zod الضعيف | High | مرتبطة مباشرة بـ zod السابق | تُحل تلقائيًا عند ترقية zod |

**لا يوجد أي Critical متبقٍ.** لا يوجد أي High في تبعيات الإنتاج ما عدا الزوج المرتبط بـ zod Major.

---

## 5. التحقق بعد كل تحديث (تم تنفيذه)

| الخطوة | الناتج |
|---|---|
| تثبيت `ws@^8.23.1` | succeeded |
| تثبيت `cross-spawn@^7.1.2` (dev) | succeeded |
| `npm audit --omit=dev` |显示 فقط zod/zod-validation-error (2 high) |
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | 성공 |
| `npm run test:p0` | 1098/1098 ناجح |

---

## 6. backport / قفل الإصدارات

- `package-lock.json` تم تحديثه ليعكس `ws` و `cross-spawn` الجديدين.
- لم يُ forz إغلاق إصدارات (`--force`) لأن ذلك قد يجرح التبعيات الأخرى.
- `zod` و `zod-validation-error` لم يُلمسَا (للتزام بعقد عدم كسر Major في Sprint 0).

---

## 7. acceptances

| المعيار | الحالة |
|---|---|
| صفر Critical في تبعيات الإنتاج | ✅ (cross-spawn تم إصلاحه) |
| صفر High في تبعيات الإنتاج (ما عدا الاستثناء الموثق) | ✅ (ws تم إصلاحه؛ المتبقي فقط zod/zod-validation-error المرتبطة بـ Major) |
| كل تحديث متبوع بـ tsc + test + build + audit | ✅ |
| الاستثناء موثق مع دليل ومبرر ومسار آمن | ✅ (هذا التقرير) |

---

## 8. الإجراء الموصى به لـ Sprint تالٍ

ترقية `zod` إلى `4.6.7+` + `zod-validation-error` إلى التوافق، مع تشغيل:
1. `npm install zod@^4.6.7 zod-validation-error@^5`
2. `npx tsc --noEmit`
3. `npm run test:p0`
4. `npm run build`
5. `npm audit --omit=dev` → توقع 0 critical/high

إذا ظهرت كسور API في zod v4، تُعالج بشكل Sprint مخصص قبل أي نشر إنتاج.

---