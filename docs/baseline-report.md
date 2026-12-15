# تقرير الحالة الأولية (Baseline Report) — Ya Rasool Allah

**التاريخ:** 2026-12-16  
**الغرض:** توثيق حالة المستودع قبل بدء تنفيذ العوالم الثمانية والنواة المشتركة.

---

## 1. المستودع والفرع (Repository & Branch)

| العنصر | القيمة |
|---|---|
| جذر المستودع | `K:\Knoux Projects\YaRasoolAllah\Base` |
| الفرع الحالي | `main` (مزامنة مع `origin/main`) |
| HEAD محلي | `e8f6612e77b9b5ffc6074df239fa67e160b79105` |
| origin/main | `e8f6612e77b9b5ffc6074df239fa67e160b79105` (متساوٍ) |
| remote | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` |

**حالة Git:** شجرة عمل نظيفة apart from untracked files under `.qoder-input-*` و `artifacts/` (أدلة وأثر سابقة، غير ملتزمة، تُحفظ ولا تُمس).

**فروع بعيدة:** العشرات من الفروع (feat/fix/recovery/perf/rescue) على `origin` — تُفحص للأعمال الفريدة ولا تُنشأ فروع جديدة.

---

## 2. المعاينة الحية (Live Preview)

| العنصر | القيمة |
|---|---|
| أمر التطوير | `npm run dev` → `cross-env NODE_ENV=development tsx server/index.ts` |
| المنفذ | `3000` — مشغول فعلياً بواسطة عملية node (PID 15456)، الخادم صحي ويستجيب |
| الصفحة `/` | Title: "يا رسول الله ﷺ"، واجهة رئيسية ببطاقة بداية، HTTP 200 |
| الصفحة `/kids` | Title: "يا رسول الله ﷺ"، واجهة أطفال ملونة ببطاقات متعددة، HTTP 200 |
| Lقطات الشاشة الأولية | محفوظة في `docs/evidence/` (baseline home + kids) |
| RTL | `lang=ar` و `dir=rtl` مستخدمان |

**لم يُبدأ أي تعديل كود قبل التقاط لقطات الأساس.**chromium خادم التطوير يُبقي على التشغيل طوال فترة التنفيذ.

---

## 3. المكدس التقني (Tech Stack)

- React 18 + TypeScript 5.6 + Vite 5 + Wouter (التوجيه)
- Framer Motion (الحركة)، Three.js (مشاهد ثلاثية الأبعاد في عوالم معينة)
- Express/Node (خادم التطوير والإنتاج)، Drizzle ORM + pg (قاعدة البيانات)
- Tailwind CSS + Radix UI (مكتبة واجهة المستخدم)
- Supabase (قاعدة سحابية) —nected عبر `SUPABASE_DATABASE_URL` في `.env.supabase` (ملف gitignured، لا يُلتزم)
- NVIDIA NIM (مساعد المنصة، `NVIDIA_API_KEY` في `.env`، لا يُلتزم)

---

## 4. النواة المشتركة الموجودة (Shared Core)

ملف: `client/src/core/kids-progress.ts`

يوجد بالفعل:
- `KIDS_LEARNING_WORlDS` = `[quran, prophets, seerah, games, creative, values, sounds, rewards]` (الثمانية عوالم)
- `KidsProgressEvent` مع حقول `id`, `world`, `activityKey`, `kind: "completed"`, `completedAt`
- تخزين محلي آمن للزائر عبر `localStorage` (مفتاح `yra-kids-progress-v1`)، مع معرّف ثابت يجعل العملية متكررة بأمان (idempotent)
- دوال `readKidsProgress`, `recordKidsActivityCompletion`, `countKidsCompletedActivities`

هذا يشكل أساساً للتقدم المحلي الذي سيُبنى عليه المزامنة مع Supabase عند تسجيل الدخول.

---

## 5. قاعدة البيانات Supabase (من baseline السابق، بدون أسرار)

| العنصر | الحالة |
|---|---|
| الاتصال | مُهيأ عبر `SUPABASE_DATABASE_URL` + `SUPABASE_CA_CERT` (TLS، READ ONLY للاستعلام) |
| الجداول | 26 جدول، 0 views، RLS مفعّل جزئياً |
| contenu الموثق | `quran_surahs=114`, `quran_ayahs=6236` (مطابقة Tanzil Uthmani-min v1.1)، `hadith_collections=7`, `knowledge_entries=11`, `library_works=9129` |
| الوسائط | `media_assets=0`, `asset_derivatives=0` — لا أصول وسائط مُرفعة بعد |
| Storage buckets | غير موجودة بعد (تُحتاج لعالم المرسم الإبداعي World 05) |
| تقدم الأطفال | Table `progress` موجود يربط `userId` بـ `contentType`/`contentId`؛ RLS يعطي `SQLSTATE 42501` للقراءة عبر دور `anon` (متوقع) |

**ملحوظة:** لا يوجد Supabase Project جديد يُنشأ؛ يُستخدم المشروع الحالي فقط.

---

## 6. الأصول والتراخيص

| العنصر | الحالة |
|---|---|
| `docs/ASSETS_LICENSES.md` | غير موجود بعد — يُنشأ خلال مرحلة البحث عن الأصول |
| `assets/ledger.json` | موجود (سجل أصول حالي) |
| `assets/licenses/licenses.json` | موجود |
| مراجع بصرية | `references/REFERENCE_PROVENANCE.md` و `references/00_MASTER_INDEX/` موجودان |

---

## 7. نتائج الاختبارات الأولية (من baseline السابق)

- `npm run test:p0`: 1297 اختبار، 1297 ناجح، 0 فاشل
- `npm run test:kids:progress`: 6 اختبار، 6 ناجح
- `tsx --test scripts/kids-games.test.ts scripts/kids-page-composition.test.ts`: 24 اختبار، 24 ناجح
- `npm run build`: exit 0 (بناء ناجح)
- Lighthouse `/kids`: Accessibility=1, Best Practices=1, SEO=1

---

## 8. الفجوات المعروفة (Gaps)

1. لا توجد جدول `child_profiles` / `progress_events` / `points_ledger` / `badges` / `child_badges` / `favorites` / `recently_played` / `daily_missions` (النواة المشتركة من القسم 5).
2. لا Supabase Storage bucket لأعمال المرسم (World 05).
3. لا ألعاب تعليمية مكتملة mechanic في World 04 (فقط بطاقات/صفحات).
4. لا صفحات تلوين / رسم حر / بطاقات في World 05.
5. لا مزامنة بين التقدم المحلي (`localStorage`) و Supabase عند تسجيل الدخول.
6. لا تقرير تراخيص أصول مكتمل (`docs/ASSETS_LICENSES.md`).
7. لا `docs/pending-integrations.md` لتسجيل العوائق الخارجية.

---

## 9. 다음 المرحلة (Next Action)

بناء النواة المشتركة (`/src/core`) أولاً: ملفات تعريف الطفل، أحداث التقدم، سجل النقاط، الشارات، المفضلة، المهام اليومية — ثم متابعة العوالم الثمانية واحدة تلو الأخرى.
