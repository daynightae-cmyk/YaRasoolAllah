# AGENT_EXECUTION_PROMPT — منصة «يا رسول الله ﷺ»
## التشغيل الشامل للوكيل التالي: أوديت إنتاجي عميق + تنفيذ P0/P1

**الإصدار:** 2.0 — شامل وموسع  
**التاريخ:** 2026-12-10  
**الأساس:**commit `a0cb18e4cdbbe81c85b573e57df4e065acb403ea` على `main == origin/main`  
**الهدف:** إنتاج أوديت إنتاجي عميق للمنصة + برومبت تنفيذ محكم للوكيل القادم، مع رفع كل شيء إلى `origin/main`، ثم بدء تنفيذ P0 (أداء `/kids`، الكتالوج، توحيد المسارات، الهويات، العالم الحي، السيرة، المكتبة، الألعاب).

---

## 1. القواعد الملزمة (عقود التنفيذ — غير قابلة للنقاش)

1. **لا عمل محلي أو غير مدفوع:** كل commit / ملف / أصل يُرفع ويُدمج نهائيًا في `origin/main`. لا فروع منسية، لا stashes، لا تعديلات معلقة في working tree عند التسليم.
2. **قراءة الأسرار محليًا فقط:** credentials تُقرأ فقط من `K:\all keys.txt` محليًا. ممنوع طباعة أو نسخ أي سر في المخرجات أو في الـartifacts أو في commits.
3. **مصفوفة الاعتماديات فقط:** التقرير النهائي لمصفوفة credentials يجب أن يحتوي فقط على حالة واحدة من: `PRESENT` / `MISSING` / `MISMATCH` / `NOT_REQUIRED` / `BLOCKED_VERIFICATION`. لا قيم فعلية للأسرار.
4. **لا migrations مدمرة، لا تدوير/حذف credentials، لا ادعاء نجاح بلا اختبار حقيقي.**
5. **كل الأقسام حقيقية، لا كتاب أو قسم فاضي:** لكل كتاب preview/embed يعمل أو حالة صادقة واضحة مع مصدر — لا أزرار ميتة.
6. **السيرة وتجربة «من هو محمد ﷺ»:** سينمائية تليق بالمقام، بلا تمثيل للنبي ﷺ، بلا محتوى مفبرك، 0/206 توقيع يحتاج إثبات علمي.
7. **أصول staging:** `K:\Knoux Projects\YaRasoolAllah\_world-experience-staging` (7 GLB + textures + manifests + RIGHTS_LEDGER) تُستخدم كـ static props فقط حاليًا (0 animations/skins). لا ادعاء rigging أو حركة skeletal. يُحفظ الأصل، لا نقل ولا حذف.
8. **أغلفة الكتب:** غلاف حقيقي عند توفر حقوق، وإلا غلاف مولّد صادق مع وسم واضح. ممنوع اختراع أغلفة أو ادعاء ملكية.
9. **المرجعيات الصور:** كل قسم يجب أن يطابق صورته المرجعية تمامًا (مرجعيات الأقسام موجودة في `"K:\Knoux Projects\YaRasoolAllah\_world-experience-staging"` أو كما يُحدّد من العميل). أي مكان يضغطه المستخدم يجب أن يكشف محتوى حقيقي، لا واجهة فارغة.
10. **لا ادعاء «RELEASED» قبل G-7.** كل Sprint ينتهي بـ commit + push + CI + دليل.

---

## 2. التقسيم الهندسي (Engineering Divisions)

على الوكيل تقطيع العمل إلى المجالات الهندسية التالية، وتنفيذ كل مجال كمجموعة مهام قابلة للاختبار والتسليم المستقل:

### 2.1 الأداء وحجم الحمولات (Performance & Bundle)
- `/kids`: إزالة chunk الوسائط الثقيل (`media-discovery` / `review-gates` ~12–13 MB) من التحميل الأولي، واستبداله بـ `lazy()` خلف زر «افتح المكتبة».
- كتالوج المكتبة: `index.json` ≤ 300KB + شظايا ≤ 500KB + تفاصيل عند الطلب؛ Brotli/Gzip؛ `immutable` للأصول المهشّرة.
- قياس فعلي عبر Playwright على `performance.getEntriesByType('resource')` قبل وبعد.

### 2.2 المسارات وعقود المحتوى (Routing & Public Content Contract)
- توحيد `create-app` و `create-public-content-app` عبر `public-route-contract.ts`.
- اختبار مسارات: كل مسار إعلامي عام يجب أن يستجيب على كلا المصنعَين أو يُوثق سبب الاستثناء.
- 410 endpoints (`/api/daily-verse`, `/api/prayer-times/:city`) عزل أمني مقصود، ليست أعطالًا — توثيق هذا السلوك.

### 2.3 الهويات والتخزين (Identity & Storage)
- نقل `auth-identities` من JSON file إلى جدول `auth_identities` في Postgres عبر `PgIdentityStore`.
- Migration غير مدمرة + backfill اختياري.
- قبول: إنشاء هوية → cold start / إعادة النشر → القراءة ناجحة، لا فقدان.
- ربط `phone.enabled` بـ `smsProvider`؛ إخفاء أي طريقة دخول غير فعّالة فعليًا.

### 2.4 مصادقة الدخول (Auth Entry Truth)
- Google OAuth: `google.enabled=false` في الإنتاج → `/start` 501 و `/callback` 302. إما تفعيل بعد P0-03 أو إخفاء الخيار.
- SMS/OTP إنتاجي: `smsProvider=none` (Twilio غير مضبوط) — لا إصدار OTP إنتاجي بدون مزود حقيقي.
- كل طريقة ظاهرة تعمل فعليًا؛ لا 501/503 من زر ظاهر.

### 2.5 العالم الحي (Living World & GLB)
- دمج 7 مجسمات GLB من `_world-experience-staging` ك static props في `WorldSceneRegistry.ts` (15 مشهدًا 포함 `khandaq-trench`).
- 71,020 triangles، 11,497,324B، حقوق `FULLY_CLEARED`.
- لا ادعاء rigging أو skeletal animation.

### 2.6 السيرة النبوية (Seerah)
- 8 فصول، 26 حدثًا، 206 سجلات، 15 مشهدًا.
- رحلة سينمائية孵化 (play-to-enter) مرتبطة بـ `mishkat-al-nour`.
- التوقيع العلمي: 0/206 —需要plan للتوقيع أو الإفصاح الصريح.

### 2.7 المكتبة (Library)
- 9,129 عملًا · 9,106 رقمي · 58 قابلًا للقراءة · 9,048 نص فهرسي · 23 بيانات فقط · 0 PDF/IIIF.
- معاينة كل كتاب تعمل أو حالة صادقة واضحة مع مصدر.
- `LibraryWorkDetail.tsx`: الغلاف الزخرفي → معاينة حقيقية لكل كتاب.

### 2.8 الألعاب (Kids Games)
- 3 ألعاب حقيقية بآليات فعلية (ليس وهميًا).
- बच्चों: 45 تكييفًا · 12 موضوعًا · 0 وسائط cleared — كل فيديو يجب أن يكون embeddable ومؤكد من oEmbed.

### 2.9 الحديث والقرآن والمصادر
- حديث: 34,153 total، 6 مجموعات (bukhari 7,580 · muslim 7,360 · abudawud 5,272 · tirmidhi 3,924 · nasai 5,679 · ibnmajah 4,338).
- القرآن: 114 surahs، 6236 verses.
- المصادر: treasury، vault، كل collection كتب حقيقية وأرقام تضاف.

---

## 3. التقسيم الكودي (Code Divisions)

### 3.1 الملامح الأساسية
- `client/src/visual-golden/pages/KidsPage.tsx` — lazy + Suspense + بوابة المكتبة + teatro.
- `client/src/visual-golden/services/kids-media/catalog.ts` — وحدة runtime خفيفة، لا تستورد السجل 13MB.
- `scripts/build-kids-video-catalog.ts` — deriving catalog data.
- `server/create-app.ts` و `server/create-public-content-app.ts` — توحيد المسارات.
- `server/static-json.ts` — `compressedDataJson` يعمل في self-hosted فقط؛ Vercel يخدم static بلا ضغط.
- `server/auth-identities.ts` — переход من JSON إلى Postgres.
- `client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts` — دمج GLB.
- `client/src/visual-golden/pages/WhoIsMuhammadPage.tsx` — قارئ 12 فصلًا + مشكاة النور.
- `client/src/visual-golden/components/library/LibraryWorkDetail.tsx` — معاينة كل كتاب.

### 3.2 الاختبارات (test:p0)
جميع الاختبارات في `package.json` تحت `test:p0` يجب أن تمر (1120 اختبار في التشغيل الأخير). أي إضافة جديدة يجب أن تُضاف لنفس القائمة وتُنجح.

### 3.3 الجودة
- `npm run check` (tsc) يجب أن يمر.
- `npm run build` يجب أن يمر.
- `npm run lint` يجب أن يكون 0 errors (تحذيرات قديمة مقبولة إذا كانت توثيقية).

---

## 4. التقسيم البصري (Visual Divisions)

### 4.1 المرجعيات الصور (Reference Images)
- لكل قسم في المنصة صورة مرجعية (العميل فرّز صورًا جديدة لكل قسم).
- الوكيل يجب أن يطابق كل قسم لصورته المرجعية تمامًا: التخطيط، الألوان، الخطوط، direction RTL، الأيقونات، المسافات.
- أي قسم لا يوجد له مرجع موثق يُعَلّم كـ `NEEDS_REFERENCE` في الدليل ولا يُدعى مكتملًا.

### 4.2 اكتشاف المحتوى عند الضغط (Click-to-Discover)
- أي عنصر يضغطه المستخدم (بطاقة، أيقونة، مسار، مشهد) يجب أن يكشف محتوى حقيقي مرتبط، لا شاشة فارغة، لا زر ميت.
- أقسام الأطفال: «مكتبة الفيديو»، «مسرح النور»، «قصص الأنبياء»، «القرآن للأطفال» — جميعها تعمل عند الضغط.

### 4.3 السيرة السينمائية
- تصميم تليق بالمقام، ألوان داكنة فخمة، خطوط عربية واضحة، اتجاه RTL.
- لا تمثيل للنبي ﷺ، فقط مناظر ومشاهد Schematic، شهادات.Source attribution واضحة.

---

## 5. حزمة التنفيذ P0 (الأولوية الفورية)

| الرقم | المهمة | معايير القبول |
|-------|--------|--------------|
| P0-01 | إنهاء chunk الـ12MB على `/kids` | `/kids` ≤ 350KB gzip JS (هدف)، لا `review-gates` في موارد الصفحة الأولية، `/media-review` يعمل، Playwright يثبت غياب chunk عند الدخول ووجوده بعد الضغط. |
| P0-02 | كتالوج المكتبة 10.7MB بلا ضغط/كاش | أول تحميل `/library` ≤ 1MB مضغوط، `Content-Encoding` موجود، `max-age` ليس 0، التحقق عبر `curl -H 'Accept-Encoding: br,gzip'` + Playwright. |
| P0-03 | هويات الدخول إلى Postgres | جدول `auth_identities` + `PgIdentityStore` + migration غير مدمرة + backfill اختياري، إنشاء هوية → cold start → القراءة ناجحة. |
| P0-04 | صدق طرق الدخول (Google/SMS) | كل طريقة ظاهرة تعمل فعليًا، لا 501/503، `/api/auth/methods` يُقرّر الحالة reales. |
| P0-05 | توحيد `create-app` و `create-public-content-app` | عبر `public-route-contract.ts` + اختبار مسارات على كلا المصنعَين. |
| P0-06 | بوابات الإصدار (Release Gates) | CI أخضر، `main == origin/main`، دليل في `01_EVIDENCE_LEDGER.md`. |
| P0-07 | دليل الإصدار والتدقيق | `artifacts/production-audit-20261210/` محدثة، لا أسرار في artifacts. |
| P0-08 | دمج GLB للعالم الحي | 7 مجسمات ك static props في `WorldSceneRegistry.ts`، لا ادعاء rigging/skins، هاشات كاملة توثيقها في `07_LIVING_WORLD_ASSET_CONTRACT.md`. |
| P0-09 | رحلة السيرة | 8 فصول، 26 حدثًا، 15 مشهدًا، مشكاة النور، 0/206 توقيع موثق أو خطة إسقاط. |
| P0-10 | مشكاة النور + معاينة كل كتاب + 3 ألعاب | مشكاة النور تعمل، كل كتاب له Preview صادق، 3 ألعاب بآليات فعلية. |

---

## 6. مصفوفة الاعتماديات (Credentials Matrix)

يجب على الوكيل فحص (وليس طبعًا/نسخًا) المصادقات التالية وقراءة قيمها فقط من `K:\all keys.txt`:

| المكون | المفتاح المتوقع | الحالة (واحدة من) | ملاحظات |
|--------|----------------|------------------|---------|
| Google OAuth Client ID | `GOOGLE_CLIENT_ID` | PRESENT/MISSING/MISMATCH/NOT_REQUIRED/BLOCKED_VERIFICATION | إنتاجيًا `google.enabled=false` |
| Google OAuth Client Secret | `GOOGLE_CLIENT_SECRET` | ... | |
| Twilio SMS | `TWILIO_*` | ... | `smsProvider=none` حاليًا |
| Vercel Token | `VERCEL_TOKEN` | ... | غير موجود في الجلسة |
| Supabase | `SUPABASE_*` | ... | ref `vlecleuquyblgyjzspqj` |
| GitHub Token (CI) | `GH_TOKEN` / `GITHUB_TOKEN` | ... | branch protection 404 |
| Any other secret | كما في `K:\all keys.txt` | ... | |

**مخرج المصفوفة:** جدول فقط بالحالات أعلاه. لا أي قيمة سرية في أي ملف مُلتزم.

---

## 7. الانضباط في Git والنشر (Git Discipline & Deployment)

1. الفرع العامل: `main` فقط.
2. قبل أي commit: `git status --short` يجب أن يُظهر فقط الملفات المقصودة للرزمة.
3. كل commit يُرفق برسالة عربية/إنجليزية واضحة تربط المهمة برقمها (P0-01، P0-02، إلخ).
4. push إلى `origin/main` فور الانتهاء من كل sprint.
5. التحقق: `git rev-parse HEAD` == `git rev-parse origin/main`.
6. CI يجب أن تكون خضراء على نفس SHA قبل الإعلان عن الإنجاز.
7. ممنوع `git gc/prune/clean/reset` على main. عند الفشل يُستخدم revert commit.
8. 30 commit و173 git object غير reachable + 19 reflog-only محفوظة — لا تُمس.

---

## 8. الدليل المطلوب (Evidence)

لكل مهمة منجزة يجب إرفاق:
- لقطات شاشة (PNG/JPG) للمسارات المتأثرة (مثلاً `/kids` قبل وبعد، المكتبة بعد الفتح، مشكاة النور، كل قسم مرجعي).
- قياسات أداء (transferSize، encodedBodySize، decodedBodySize، LCP).
- مخرج اختبارات `npm run test:p0` (全数 pass).
- مخرج `npm run check` و `npm run build` و `npm run lint`.
- تقرير مصفوفة الاعتماديات بالحالات فقط.
- تحديث `01_EVIDENCE_LEDGER.md` داخل حزمة الأوديت.

모든 الأدلة تُوضع في: `artifacts/production-audit-20261210/evidence/`

---

## 9. تعريف الإنجاز (Definition of Done)

لكل بند:
- [ ] مغلق بدليل في `01_EVIDENCE_LEDGER.md`.
- [ ] الاختبارات/البناء/اللقطات مرفقة.
- [ ] `main == origin/main` بعد الدمج.
- [ ] CI أخضر على نفس SHA.
- [ ] لا أسرار/بيانات مستخدم في الـartifacts.
- [ ] تم تحديث `06_RELEASE_BACKLOG.md` و `README.md` إن تغيّر النطاق.
- [ ] لا ادعاء «RELEASED» قبل G-7.

---

## 10. الممنوعات (Forbidden)

- طباعة أو نسخ أي سر من `K:\all keys.txt` أو أي مصدر آخر.
- ترك أي تعديل محلي غير مدفوع في نهاية العمل.
- ادعاء أن قسمًا أو كتابًا يعمل دون اختبار حقيقي.
- أزرار ميتة أو أقسام فارغة أو محتوى مفبرك في السيرة.
- ادعاء rigging أو حركة skeletal لـ GLB staging (static props فقط).
- `git reset --hard` على main أو حذف فروع أرشيفية معتمدة.
- نشر أي ادعاء إنتاجي دون إثبات SHA النشر على Vercel.

---

> **تسليم الوكيل الحالي:** هذا البرومبت فقط. لا تنفيذ كود جديد حتى يتم مراجعة البرومبت واعتماده من صاحب المنصة، ثم يبدأ الوكيل التالي بالتنفيذ طبقًا للأرقام P0-01 إلى P0-10 sopra.
