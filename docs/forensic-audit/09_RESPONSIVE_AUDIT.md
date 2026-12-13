# 09 — RESPONSIVE AUDIT
## القياسات، الـno-scroll، RTL/LTR، والفجوات

**التاريخ:** 2026-12-11
**الحالة العامة:** **PARTIAL / UNVERIFIED** — لا sweep جديد لكل المقاسات.

---

## 1. المقاسات المطلوبة

| العرض | الارتفاع | الفئة | الحالة |
|---|---|---|---|
| 1920 | 1080 | Desktop كبير | لم تُلتقط هذه الجلسة |
| 1440 | 900 | Desktop قياسي | مطلوب في البروتوكول؛ غير ملتقط |
| 1366 | 768 | Laptop | غير ملتقط |
| 1024 | 768 | Tablet landscape | غير ملتقط |
| 768 | 1024 | Tablet portrait | غير ملتقط |
| 430 | 932 | iPhone Pro Max | غير ملتقط |
| 390 | 844 | iPhone 13/14 | غير ملتقط |
| 375 | 812 | iPhone X/11 Pro | غير ملتقط |
| 360 | 800 | Android شائع | غير ملتقط |

**القياس الوحيد المتاح:** 1672×941 (main، 11 route) + بعض لقطات WIP.
هذا لا يكفي لإعلان responsive PASS.

## 2. قياس الـviewport الفعلي (main)

| Route | bodyH عند 1672×941 | الحكم |
|---|---|---|
| `/` | **3,080px** | يخالف «بلا سكرول» |
| `/sources` | 941px | يطابق viewport واحد |
| `/quran` | 941px | يطابق |
| `/seerah?chapter=ghazawat` | **6,047px** | يخالف |
| `/relationships` | **1,320px** | يخالف |
| بقية المسارات | لم تُقس بدقة | UNVERIFIED |

**الاستنتاج:** «بلا سكرول» ليس حالة عامة في main؛ هو تحقق في بعض المسارات
ويفشل في أخرى. WIP branch يعالج home/sources/library/kids، لكنه لم يُعتمد
بصريًا ولم يُقس على كل المقاسات.

## 3. الـbreakpoints الحالية

| النطاق | ما يحدث (نماذج) |
|---|---|
| >1280 | شبكات كاملة (hero، stats، action rail، browse deck) |
| ≤1280 | تقليل أعمدة action rail / browse deck |
| ≤1100 | عمود واحد للـbrowse deck؛ hero عمود واحد |
| ≤780 | searchDeck static؛ hero بلا min-height؛ stacks |
| prefers-reduced-motion | تعطيل transitions/transforms للعناصر المحددة |

هذه الـbreakpoints موجودة في CSS، لكنها لا تُثبت سلوك اللمس أو الـsafe-area
أو الـkeyboard على الأجهزة الحقيقية.

## 4. RTL / LTR

- العربية RTL هي الافتراضي؛ `dir` يُدار عبر `LanguageContext`.
- الإنجليزية LTR مدعومة.
- لم يُختبر تبديل اللغة على كل الشاشات، ولا انعكاس الأيقونات/الخرائط/3D.
- لا قياس `scrollWidth > innerWidth` (overflow أفقي) لكل route.

## 5. اللمس والإتاحة

| البند | الحالة |
|---|---|
| أهداف لمس 44px | في shell؛ بعض أدوات desktop تخرج عنها (موثق في CSS) |
| focus-visible | موجود في معظم الأزرار |
| axe sweep | غير مشغّل هذه الجلسة |
| contrast آلي | غير مشغّل؛ اختبارات contract تمنع حالات معروفة فقط |
| keyboard traps | غير مفحوصة |
| safe-area (notch) | غير مفحوصة |
| reduced-motion | يوجد fallback CSS؛ لم يُختبر بصريًا |

## 6. خطة الإغلاق

1. سكربت Playwright واحد يلتقط 9 مقاسات × routes الأساسية × ar/en ×
   dark/light/reduced-motion.
2. لكل لقطة: `scrollHeight`, `clientHeight`, `scrollWidth`, overflow check.
3. مقارنة no-scroll: `scrollHeight - clientHeight <= 1`.
4. فحص axe آلي + مراجعة بصرية للـfocus.
5. توثيق verdict لكل route/مقاس؛ لا «PASS» جماعي.

## 7. الحكم

- الـshell والـbreakpoints موجودة ومصممة بوعي.
- **لا يوجد دليل كافٍ** على responsive كامل أو no-scroll شامل.
- الأولوية P0: home/ghazawat/relationships، ثم kids بعد تطبيق مرجع YRA 08.
