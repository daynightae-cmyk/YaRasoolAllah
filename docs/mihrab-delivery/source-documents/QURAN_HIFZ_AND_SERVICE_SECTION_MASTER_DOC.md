# وثيقة التنفيذ الكبرى — قسم «محراب النور»
## حفظ القرآن + التحصين بالأذكار + خدمة الناس في دينهم — Ya Rasool Allah
### (ملحق تنفيذي للوكيل البرمجي: يُنفَّذ تباعًا حتى النهاية)

---

# فهرس الوثيقة

- **الباب 0** — كيف يستخدم الوكيل هذه الوثيقة (ترتيب التنفيذ، شروط الإنجاز)
- **الباب 1** — الميثاق الشرعي والتربوي للقسم (خطوط حمراء + مراجعة علمية)
- **الباب 2** — المعمارية Full-Stack والبيانات (Schema، RLS، Ingestion، Embeddings، Offline)
- **الباب 3** — نظام التصميم والهوية البصرية للقسم
- **الباب 4** — إعادة ابتكار الـ Splash (شاشة الافتتاح)
- **الباب 5** — إعادة ابتكار صفحات التحميل (Loading) لكل قسم
- **الباب 6** — فروع الحفظ (B01–B08)
- **الباب 7** — فرع التحصين بالأذكار والرقية الشرعية (B09–B10)
- **الباب 8** — فروع خدمة الناس في دينهم (B11–B19)
- **الباب 9** — سير عمل الصور المرجعية (Image-Reference Loop) + Prompts مجمّعة
- **الباب 10** — بروتوكول الجودة والتحقق
- **الباب 11** — خطة التنفيذ المرحلية والتقرير النهائي

> **قاعدة قراءة الكود في هذه الوثيقة:** كل مقطع كود هو **مثال مرجعي مختصر** يوضح البنية والمنطق. على الوكيل ضبطه على Stack المشروع الفعلي (بعد فحصه) وعدم نسخه آليًا إن تعارض مع الموجود.
> **قاعدة النصوص الدينية:** لا تحتوي هذه الوثيقة نصوص آيات ولا أحاديث ولا أدعية. كل نص ديني **يُستورد من مصدر موثوق** ويُتحقق منه آليًا (انظر الباب 1 و2). أي نص في الكود هنا مجرد مفتاح/رقم.

---

# الباب 0 — كيف يستخدم الوكيل هذه الوثيقة

## 0.1 العلاقة مع التوجيه الرئيسي
هذه الوثيقة **تكمل** `MASTER EXECUTION PROMPT — YA RASOOL ALLAH` ولا تلغيه. تسري هنا كل قواعده: الفحص قبل التعديل، حفظ العمل السابق، الأسرار، الأصول المرخصة، منع التجسيد، لا Mock، لا ادعاء نجاح بلا دليل.

إذا تعارض نص هنا مع الميثاق الشرعي (الباب 1): **الميثاق يغلب**.

## 0.2 اسم القسم وموقعه
القسم الجديد **«محراب النور»** يُبنى كعالم كبير داخل العوالم الحالية، ويوسّع **World 01 (القرآن)** و**World 07 (الأذكار)** ويربط بـ **World 08 (المكافآت)**. قبل إنشاء أي مسار: افحص الموجود وادمج ولا تكرر.

## 0.3 ترتيب التنفيذ الإلزامي
```
المرحلة 0: فحص المشروع الحالي + لقطات Baseline + فحص Supabase (حسب التوجيه الرئيسي)
المرحلة 1: الميثاق الشرعي + نظام المراجعة العلمية للمحتوى (الباب 1)
المرحلة 2: Schema + RLS + Migrations (الباب 2)
المرحلة 3: Ingestion للنص القرآني + التحقق الآلي من مطابقته (لا يُبنى شيء على نص غير مُتحقَّق)
المرحلة 4: نظام التصميم + الصور المرجعية (الباب 3 + 9)
المرحلة 5: Splash + Loaders (الباب 4 + 5)
المرحلة 6: فروع الحفظ B01→B08 بالترتيب
المرحلة 7: فرع التحصين B09→B10
المرحلة 8: فروع الخدمة B11→B18
المرحلة 9: Embeddings + البحث الدلالي + حزمة Offline
المرحلة 10: Verification & Playability Audit كامل (الباب 10)
المرحلة 11: Git/PR/CI/التقرير النهائي (الباب 11)
```
لا تنتقل لمرحلة قبل إغلاق سابقتها بمعايير قبولها. إن تعذر جزء بسبب مورد خارجي: **اعزله ووثّقه وأكمل**.

## 0.4 تعريف «تم الإنجاز» لأي فرع
يُعتبر الفرع منجزًا فقط إذا تحقق **كل** ما يلي:
1. بياناته في Supabase (لا مصفوفات مدفونة) ومُدخَلة بـ Pipeline قابل للإعادة.
2. واجهته تطابق الصورة المرجعية (الباب 9) بتقريب بصري موثق.
3. آلية اللعب/التفاعل الأساسية تعمل فعليًا (E2E).
4. التقدم يُحفظ ويُقرأ مرة أخرى.
5. يعمل RTL وعلى الهاتف والتابلت، وباللمس والكيبورد.
6. لا تجسيد ولا نص ديني غير موثّق (اختبارات آلية + مراجعة).
7. له بطاقة في سجل المحتوى (`content_registry`) بحالته (Verified…).

## 0.5 مبادئ الإبداع
- **الحفظ الحقيقي أولًا**: كل ميزة بصرية تخدم التكرار والفهم والمراجعة، لا زينة منفصلة.
- **التعلم من معلم مؤهل** أصل في القرآن (التلقّي والمشافهة). التطبيق **مساعد** للحفظ والمراجعة ومعين للمعلم، وليس بديلًا عنه، ويقول ذلك صراحة للأسرة (انظر B08).
- **السكينة**: لا إيقاعات ألعاب صاخبة أثناء القرآن. المرح مكانه الألعاب المرافقة، أما التلاوة والحفظ فبوقار.

---

# الباب 1 — الميثاق الشرعي والتربوي للقسم

## 1.1 الخطوط الحمراء (لا استثناء لها)

### أ) النص القرآني
- مصدر واحد معتمد للنص (مثل Tanzil أو مجموعة بيانات من جهة قرآنية معروفة) مع **تسجيل الإصدار والترخيص وشروط النسبة**، وفق ما يقتضيه ترخيص المصدر (بعض المصادر تشترط عدم تعديل النص وذكر المصدر؛ التزم بذلك حرفيًا وتحقق من الشروط الحالية على موقع المصدر وقت التنفيذ).
- لا تعدّل حرفًا. لا تنقّح. لا «تحسّن». لا تُعِد تشكيلًا.
- أي واجهة تعرض آية تعرض معها: اسم السورة + رقم الآية.
- **الخط:** استخدم خطًا قرآنيًا بترخيص مفتوح واضح (مثل Amiri Quran أو Scheherazade New بترخيص OFL — تحقق من الترخيص) ولا تستخدم خطوطًا ذات ترخيص غير واضح. تأكد أن التشكيل والعلامات لا تُقص ولا تتداخل.
- لا تعتمد على صور صفحات مصحف مطبوعة محمية بالحقوق. اعرض **نصًا** بتخطيط أسطر.

### ب) التلاوات
- لا تستخدم تلاوة إلا بترخيص/إذن موثق. سجّل في `recitations`: القارئ، الرواية، المصدر، الترخيص، شروط النسبة.
- إذا لم تجد ترخيصًا واضحًا: **لا تُدخل التلاوة**، وسجّلها في «العوائق» بدقة.

### ج) التجسيد
- لا تصوير للأنبياء ولا للنبي ﷺ ولا للصحابة ولا للملائكة بأي شكل.
- في هذا القسم تحديدًا: **لا صور لقارئ/شيخ حقيقي** كأيقونة تلاوة، ولا أطفال حقيقيين. استخدم **أيقونات خطية/زخرفية** للقراء (حرف أول بالخط، أو شعار زخرفي).
- في فروع التحصين: **لا تصوير للجن ولا للشياطين** في أي واجهة أو مشهد، لا بشكل مخيف ولا كرتوني. التمثيل البصري للتحصين يكون عبر **النور والدروع الهندسية والأبواب والحصون** رموزًا مجردة فقط.

### د) التحصين والرقية (ميثاق خاص)
1. المحتوى **حصريًا** من الأذكار والرقى الصحيحة الثابتة (القرآن والسنة)، مأخوذة من مرجع محقق (مثل «حصن المسلم» أو مجموعات حديثية مخرَّجة) مع **رقم الحديث/الكتاب/درجة الصحة** إن توفرت. ما لا يثبت لا يدخل.
2. **لا تمائم ولا أحجبة ولا أسماء غير شرعية ولا طلاسم ولا أرقام سحرية ولا «مخطوطات»** ولا حروف مقطّعة بوصفها قوة مستقلة. لا شيء يُعلَّق أو يُكتب على الجسد.
3. **لا ادعاء علاجي**: لا تقل «هذا يعالج المس/السحر/العين». قل: «من أذكار الحفظ الثابتة التي كان النبي ﷺ يحافظ عليها/أرشد إليها» مع المصدر، والاعتماد على الله وحده.
4. **لا تشخيص**: ممنوع أي اختبار أو استبيان يحكم على شخص بأنه «ممسوس/مسحور/محسود». لا «قياس نسبة الجن». لا فحوص خرافية.
5. **لا ترهيب للأطفال**: واجهة الصغار مطمئنة: «نبدأ يومنا بذكر الله فنكون في حفظه». لا قصص مخيفة عن الجن.
6. **الحالات الصحية والنفسية**: في ركن الكبار، نص ثابت وواضح: الأعراض الجسدية والنفسية تُعرض على طبيب مختص، والأذكار لا تغني عن العلاج الطبي، ومن أشكل عليه أمر فليسأل عالمًا موثوقًا. أضف روابط/إشارات لجهات رسمية للفتوى حسب بلد المستخدم (دليل جهات وليس فتاوى مولّدة).
7. **لا رقية بالإنابة داخل التطبيق** ولا خدمات «رقية مدفوعة» ولا بيع ماء/زيت/أشياء. لا تجارة بالتحصين.
8. **لا عدّاد ثواب مضمون** ولا وعود غير ثابتة. لا «اقرأها 41 مرة لتحصل على كذا» دون ثبوت.

### هـ) الفتوى والأحكام
- **لا يولّد التطبيق فتاوى.** لا LLM يُصدر حكمًا شرعيًا. الأحكام المعروضة (زكاة، صلاة…) تأتي من محتوى مراجَع **مع بيان المذهب/الجهة**، وعند الخلاف تُعرض الأقوال المعتبرة مع التنبيه، وتُوجِّه إلى جهة الفتوى الرسمية.
- أدوات الحساب (زكاة…) **تعرض مدخلاتها وافتراضاتها** وتنبّه أنها معين حسابي وليست فتوى.

### و) التربية
- لا توبيخ. لا حرمان من المحتوى بسبب الخطأ. لا مقارنة علنية. لا «خسرت» في القرآن؛ تقول «لنراجع معًا».
- لا ألعاب «تنافسية» على نص القرآن بما يقلل وقاره (لا مؤقتات ضاغطة، لا أصوات استهجان).
- حماية الطفل: لا لوحات صدارة عامة، لا محادثات مفتوحة، لا مشاركة بيانات.

## 1.2 تصنيف حالة المحتوى (Content Grading)
كل عنصر معرفي في الجداول يحمل `status`:
| الحالة | المعنى | يُعرض للطفل؟ |
|---|---|---|
| `verified` | تم التحقق من المصدر آليًا/بشريًا | نعم |
| `licensed_asset` | أصل مرخّص موثق | نعم |
| `original_reviewed` | محتوى أصلي راجعه مراجع | نعم |
| `needs_review` | محتوى ينتظر مراجعة | **لا** |
| `source_required` | بلا مصدر | **لا** |
| `rejected` | سبب الرفض موثق | **لا** |

قاعدة بيانات الوصول: `RLS` يمنع قراءة غير `verified/licensed/original_reviewed` من واجهة الأطفال.

## 1.3 سير المراجعة العلمية (Scholarly Review Workflow)
```
Ingest → auto-checks → status=needs_review → مراجع بشري (دور reviewer) → verified
```
- دور `reviewer` و`scholar_admin` في جدول الأدوار؛ لا يستطيع الوكيل ولا أي عميل رفع حالة `verified` يدويًا إلا عبر مسار المراجعة أو التحقق الآلي المحدد (للنص القرآني فقط بعد نجاح المطابقة).
- أنشئ صفحة إدارة بسيطة (محمية) لعرض `needs_review` مع المصدر ليراجعها المشرف.
- سجّل `reviewed_by`, `reviewed_at`, `review_notes`.

```sql
create type content_status as enum
 ('verified','licensed_asset','original_reviewed','needs_review','source_required','rejected');

create table content_registry (
  id uuid primary key default gen_random_uuid(),
  kind text not null,            -- 'ayah','dua','hadith_ref','lesson','asset'...
  ref_table text not null,
  ref_id uuid not null,
  status content_status not null default 'needs_review',
  source_name text, source_ref text, license text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz, review_notes text,
  unique (ref_table, ref_id)
);
```

## 1.4 اختبارات الميثاق الآلية (CI Gates)
يضيف الوكيل اختبارات تفشل البناء عند:
1. اختلاف نص أي آية في القاعدة عن ملف المصدر المحفوظ (checksum + مقارنة).
2. عدد آيات سورة ≠ المرجع.
3. وجود أصل صورة يحمل وسم `has_human_figure=true` في مسارات مشاهد الأطفال.
4. وجود دعاء/ذكر بلا `source_ref`.
5. وجود كلمات محظورة في نصوص الواجهة (قائمة: «علاج المس»، «اختبر إن كنت ممسوسًا»، «تميمة»…) — اختبار نصي على ملفات الـ i18n والمحتوى.

```ts
// tests/sharia/guards.test.ts (مرجعي)
import { describe, it, expect } from 'vitest';
const BANNED = [/علاج\s+المس/, /اختبر.*ممسوس/, /تميمة|حجاب\s+لل/, /نسبة\s+الجن/];
describe('no banned claims in UI strings', () => {
  it('passes', async () => {
    const strings = await loadAllUiStringsAndContent();   // من i18n + جداول المحتوى
    for (const s of strings) for (const re of BANNED) expect(s).not.toMatch(re);
  });
});
describe('quran text integrity', () => {
  it('matches source checksum', async () => {
    expect(await dbQuranChecksum()).toBe(await sourceQuranChecksum());
  });
});
```


---

# الباب 2 — المعمارية Full-Stack والبيانات

## 2.1 خريطة المنظومة

```
┌────────────────────────── Client (PWA, RTL) ──────────────────────────┐
│ React/Next (الموجود)  •  Framer Motion  •  Web Audio  •  Canvas/SVG   │
│ IndexedDB (Dexie) للـ Offline + طابور مزامنة                         │
└───────────────┬───────────────────────────────────────────────────────┘
                │ supabase-js (anon key + RLS)
┌───────────────▼───────────────────────────────────────────────────────┐
│ Supabase: Postgres + RLS + RPC + Edge Functions + Storage + pgvector  │
│  • quran_*  • adhkar_*  • hifz_*  • services_*  • content_registry     │
└───────────────┬───────────────────────────────────────────────────────┘
                │ (خادم/CI فقط: service role)
┌───────────────▼───────────────────────────────────────────────────────┐
│ scripts/ingest/*  → التحقق → content_registry → embeddings → offline  │
└───────────────────────────────────────────────────────────────────────┘
```

## 2.2 هيكل المجلدات المقترح (طابقه على المشروع)
```
/src/features/mihrab/            # قسم محراب النور
  /hifz/        (B01..B05)
  /tajweed/     (B05)
  /tafsir/      (B06)
  /circle/      (B07..B08)
  /hisn/        (B09..B10)
  /services/    (B11..B18)
  /shared/      (design tokens, audio, hooks)
/src/core/                        # النواة المشتركة من التوجيه الرئيسي
/scripts/ingest/                  # quran.ts, adhkar.ts, services.ts, embeddings.ts
/content/sources/                 # ملفات المصدر الخام (+ checksums)
/public/assets/mihrab/            # أصول مرخّصة
/docs/design-refs/                # الصور المرجعية المولّدة (الباب 9)
/docs/evidence/                   # Screenshots واختبارات
/supabase/migrations/             # Migrations
```

## 2.3 Schema القرآن (مرجعي — وسّع الموجود أولًا)

```sql
create table quran_surahs (
  number int primary key,
  name_ar text not null, name_translit text,
  revelation_place text check (revelation_place in ('meccan','medinan')),
  ayah_count int not null,
  juz_start int, page_start int
);

create table quran_ayahs (
  id uuid primary key default gen_random_uuid(),
  surah int not null references quran_surahs(number),
  ayah int not null,
  text_uthmani text not null,          -- من المصدر حرفيًا
  text_simple text,                    -- للبحث فقط، من المصدر نفسه
  juz int, hizb_quarter int, page int, line_hint int,
  source text not null, source_version text not null,
  sha256 text not null,                -- بصمة النص للتحقق
  unique (surah, ayah)
);

create table quran_words (
  id uuid primary key default gen_random_uuid(),
  ayah_id uuid not null references quran_ayahs(id) on delete cascade,
  pos int not null,
  text_uthmani text not null,
  translit text, meaning_ar_simple text,   -- معاني الكلمات: مصدر موثق، status لاحقًا
  unique (ayah_id, pos)
);

create table recitations (
  id uuid primary key default gen_random_uuid(),
  reciter_name text not null, riwaya text default 'hafs',
  source_url text not null, license text not null, attribution text,
  style text check (style in ('murattal','muallim','mujawwad')),   -- المعلّم مناسب للحفظ
  allowed boolean not null default false     -- لا يُستخدم إلا إذا true
);

create table recitation_ayah_audio (
  recitation_id uuid references recitations(id) on delete cascade,
  ayah_id uuid references quran_ayahs(id) on delete cascade,
  audio_url text not null, duration_ms int,
  primary key (recitation_id, ayah_id)
);

create table recitation_word_segments (   -- توقيتات الكلمات للـ Karaoke
  recitation_id uuid, ayah_id uuid, word_pos int,
  start_ms int not null, end_ms int not null,
  primary key (recitation_id, ayah_id, word_pos)
);

create table quran_mutashabihat (        -- أطلس المتشابهات
  id uuid primary key default gen_random_uuid(),
  group_key text not null,               -- يجمع الآيات المتشابهة
  ayah_id uuid not null references quran_ayahs(id),
  shared_phrase text,                    -- العبارة المشتركة (مستخرجة من النص)
  diff_note_kid text,                    -- فرق مبسّط (يراجع قبل العرض)
  status content_status default 'needs_review'
);

create table tajweed_marks (             -- تلوين التجويد إن توفر مصدر مرخّص
  ayah_id uuid references quran_ayahs(id) on delete cascade,
  start_idx int, end_idx int, rule text, -- 'ghunna','madd','qalqala',...
  source text not null,
  primary key (ayah_id, start_idx)
);

create table tafsir_entries (            -- تفسير ميسّر: مصدر مرخّص فقط
  id uuid primary key default gen_random_uuid(),
  ayah_id uuid references quran_ayahs(id) on delete cascade,
  work text not null,                    -- اسم الكتاب
  text_ar text not null, source_url text, license text,
  age_band text default '10-12',
  status content_status default 'needs_review'
);
```

## 2.4 Schema الحفظ والمراجعة

```sql
create table hifz_plans (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references child_profiles(id) on delete cascade,
  title text not null,
  from_surah int, from_ayah int, to_surah int, to_ayah int,
  daily_new_ayahs int default 3,           -- «السبق»
  started_on date default current_date,
  teacher_id uuid references auth.users(id)  -- اختياري (B08)
);

create table hifz_items (                  -- وحدة المراجعة: آية أو مقطع
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references child_profiles(id) on delete cascade,
  surah int not null, ayah_from int not null, ayah_to int not null,
  stage text not null default 'learning'
        check (stage in ('learning','sabqi','manzil','mastered')),
  ease numeric default 2.3, interval_days int default 0,
  repetitions int default 0, lapses int default 0,
  strength numeric default 0,              -- 0..1 لقوة الحفظ (تُظهر «تشقق القلعة»)
  last_reviewed timestamptz, due_at timestamptz default now(),
  teacher_verified_at timestamptz,         -- تسميع المعلم (B08)
  unique (child_id, surah, ayah_from, ayah_to)
);

create table hifz_reviews (                -- سجل لا يُعدَّل
  id bigint generated always as identity primary key,
  item_id uuid not null references hifz_items(id) on delete cascade,
  child_id uuid not null,
  mode text,                               -- 'listen','fill','order','recite_self','teacher'
  quality int check (quality between 0 and 5),
  hints_used int default 0, duration_s int,
  created_at timestamptz default now()
);
```

## 2.5 Schema الأذكار والتحصين

```sql
create table adhkar_sources (
  id uuid primary key default gen_random_uuid(),
  work text not null,                 -- «حصن المسلم»، «صحيح البخاري»...
  edition text, url text, license text
);

create table adhkar_items (
  id uuid primary key default gen_random_uuid(),
  category text not null,             -- 'morning','evening','sleep','wake','home_enter','home_leave','travel','after_prayer'...
  text_tashkeel text not null,        -- من المصدر حرفيًا
  repeat_count int default 1,         -- كما ورد في المصدر، لا غير
  source_id uuid references adhkar_sources(id),
  source_ref text not null,           -- رقم الحديث/الكتاب/الباب
  grading text,                       -- درجة الصحة كما في المصدر
  grading_by text,
  kid_explanation text,               -- شرح مبسط يُراجع
  fadl_note text,                     -- فضل الذكر إن ورد بنص صحيح
  is_quran boolean default false,
  quran_ref text,                     -- مثال '2:255' تُقرأ من quran_ayahs
  status content_status default 'needs_review',
  sort_order int default 0
);

create table adhkar_audio (
  adhkar_id uuid references adhkar_items(id) on delete cascade,
  recitation_ref text, audio_url text, license text,
  primary key (adhkar_id, audio_url)
);

create table child_adhkar_log (        -- يوم/ذكر/مكتمل (بلا نقاط ضاغطة)
  child_id uuid references child_profiles(id) on delete cascade,
  day date, category text, completed_at timestamptz default now(),
  primary key (child_id, day, category)
);
```

## 2.6 Schema الخدمات

```sql
create table service_content (            -- أدلة ودروس الخدمة (صلاة، صيام…)
  id uuid primary key default gen_random_uuid(),
  service text not null,                 -- 'prayer_guide','fasting','zakat_info','ruqyah_guide'...
  title_ar text not null, body_md text not null,
  madhhab text,                          -- null=عام، أو اسم المذهب إن كان الحكم مذهبيًا
  source_name text not null, source_ref text, license text,
  status content_status default 'needs_review'
);

create table fatwa_directory (            -- دليل جهات، لا فتاوى
  id uuid primary key default gen_random_uuid(),
  country_code text, name_ar text not null, url text not null,
  channel text,                          -- 'official_dar_ifta','ministry','university'
  verified_on date, notes text
);

create table family_circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null, created_at timestamptz default now()
);
create table family_circle_members (
  circle_id uuid references family_circles(id) on delete cascade,
  member_user_id uuid references auth.users(id), child_id uuid references child_profiles(id),
  role text check (role in ('parent','child','teacher')),
  check (member_user_id is not null or child_id is not null)
);
create unique index family_circle_members_uq
  on family_circle_members (circle_id, coalesce(member_user_id, child_id));

create table khatma_campaigns (          -- ختمة جماعية/صدقة جارية
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references family_circles(id) on delete cascade,
  title text, dedication text,           -- يراجع: نص حر لا يُنشر خارج الدائرة
  total_parts int default 30, created_at timestamptz default now()
);
create table khatma_claims (
  campaign_id uuid references khatma_campaigns(id) on delete cascade,
  part int, claimed_by uuid, completed_at timestamptz,
  primary key (campaign_id, part)
);
```

## 2.7 سياسات RLS (نمط عام)

```sql
-- محتوى عام للقراءة، لكن للمُعتمد فقط
alter table adhkar_items enable row level security;
create policy "read verified adhkar" on adhkar_items for select
  using (status in ('verified','original_reviewed'));

-- بيانات الطفل لولي أمره فقط
alter table hifz_items enable row level security;
create policy "parent owns child hifz" on hifz_items for all
  using (exists (select 1 from child_profiles c where c.id = child_id and c.parent_id = auth.uid()))
  with check (exists (select 1 from child_profiles c where c.id = child_id and c.parent_id = auth.uid()));

-- المعلم يقرأ ويوثّق فقط للطلاب المرتبطين به وبموافقة ولي الأمر
create table teacher_links (
  teacher_id uuid references auth.users(id), child_id uuid references child_profiles(id),
  approved_by_parent boolean default false, primary key (teacher_id, child_id)
);
create policy "teacher reads linked" on hifz_items for select
  using (exists (select 1 from teacher_links t where t.child_id = hifz_items.child_id
        and t.teacher_id = auth.uid() and t.approved_by_parent));
-- وتوثيق المعلم عبر RPC فقط: verify_hifz(item_id) تتحقق من الربط ثم تحدّث teacher_verified_at
```
**اختبر كل سياسة فعليًا** بمستخدمين تجريبيين: ولي أمر A لا يرى طفل B؛ المعلم غير المعتمد لا يرى شيئًا؛ العميل لا يكتب `status='verified'`.

## 2.8 خط إدخال البيانات (Ingestion Pipeline) — «الايمبيد» الكامل

### المبادئ
- **مصدر الحقيقة ملفات خام** في `/content/sources/` + `manifest.json` فيه (المصدر، الرابط، الإصدار، الترخيص، sha256، تاريخ التنزيل).
- السكربتات **Idempotent**: `upsert` بمفاتيح طبيعية. تشغيلها مرتين = نفس النتيجة.
- تعمل بمفتاح الخدمة من **بيئة الخادم/CI** فقط.
- كل مرحلة تنتج تقريرًا (`reports/ingest-*.json`) بالأعداد والفروق.

### ترتيب الإدخال
```
1) quran_surahs + quran_ayahs (من المصدر الموثق) → فحص: 114 سورة، مجموع الآيات 6236 (تحقق من إحصائية المصدر المعتمد نفسه)، بصمات النص
2) quran_words (تقسيم النص بحسب المصدر؛ لا تقسيم ارتجالي إن توفر مصدر)
3) recitations + audio (المرخّصة فقط) + word segments إن توفرت
4) tajweed_marks (إن وُجد مصدر مرخّص)
5) quran_mutashabihat (مجموعة بيانات مفتوحة إن وُجدت، وإلا الكشف الآلي ثم مراجعة)
6) tafsir_entries (مصدر مرخّص فقط)
7) adhkar_sources + adhkar_items + adhkar_audio (من مرجع محقق + ربط بالآيات)
8) service_content + fatwa_directory (محتوى مراجَع)
9) embeddings (2.9)
10) حزمة Offline (2.10)
```

```ts
// scripts/ingest/quran.ts (مرجعي)
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!); // خادم فقط
const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

type Row = { surah: number; ayah: number; text: string };
const rows: Row[] = parseSourceFile('content/sources/quran-uthmani.txt'); // يتبع تنسيق المصدر

const payload = rows.map(r => ({
  surah: r.surah, ayah: r.ayah, text_uthmani: r.text,
  source: SOURCE_NAME, source_version: SOURCE_VERSION, sha256: sha(r.text),
}));

for (let i = 0; i < payload.length; i += 500) {
  const { error } = await sb.from('quran_ayahs').upsert(payload.slice(i, i + 500), { onConflict: 'surah,ayah' });
  if (error) throw error;
}
// تحقق لاحق: قراءة الأعداد والبصمات ومقارنتها بالملف (لا تعلن النجاح قبلها)
```

## 2.9 Embeddings والبحث الدلالي

**الغرض:** بحث ذكي للناس والأطفال (والمعلم): «آيات عن الصبر»، «دعاء قبل النوم»، «ما معنى هذه الكلمة؟»، وإيجاد المتشابهات. **الـ Embeddings للبحث والاسترجاع فقط، ولا يُستخدم أي نموذج لتوليد نصوص دينية أو أحكام.**

### الإعداد
```sql
create extension if not exists vector;

alter table quran_ayahs add column if not exists embedding vector(384);
alter table adhkar_items add column if not exists embedding vector(384);
alter table tafsir_entries add column if not exists embedding vector(384);
alter table service_content add column if not exists embedding vector(384);

create index if not exists quran_ayahs_emb on quran_ayahs using hnsw (embedding vector_cosine_ops);
-- مثل ذلك للبقية

create or replace function match_ayahs(q vector(384), k int default 10)
returns table (id uuid, surah int, ayah int, score float)
language sql stable as $$
  select id, surah, ayah, 1 - (embedding <=> q) as score
  from quran_ayahs order by embedding <=> q limit k;
$$;
```

### توليد المتجهات (محليًا بلا مفاتيح مدفوعة)
اختر نموذجًا مفتوحًا متعدد اللغات خفيفًا (مثل `multilingual-e5-small` بأبعاد 384 عبر `@xenova/transformers` — **تحقق من الترخيص وإتاحته وقت التنفيذ**). شغّله في سكربت Build/CI وخزّن النتائج.

```ts
// scripts/ingest/embeddings.ts (مرجعي)
import { pipeline } from '@xenova/transformers';
const embed = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small');

async function vec(text: string, isQuery = false) {
  const out = await embed((isQuery ? 'query: ' : 'passage: ') + text, { pooling: 'mean', normalize: true });
  return Array.from(out.data as Float32Array);
}
// للآيات: ابنِ نص التضمين من text_simple + (تفسير ميسّر إن وُجد وكان verified)
// حدّث العمود embedding على دفعات، ثم تحقق: استعلام «الصبر» يرجع آيات ذات صلة فعلًا (اختبار يدوي موثق)
```

### حدود الاستخدام
- نتائج البحث تُعرض **كما هي من النص الموثق** بلا إعادة صياغة.
- لا «إجابة جاهزة» مولّدة. إن لم توجد نتيجة جيدة: «لم نجد، جرّب كلمات أخرى أو اسأل معلمك».
- في واجهة الأطفال: بحث بكلمات مفتاحية مصنّفة وبطاقات اختيار (بلا حقل بحث حر) لتجنب المحتوى غير المناسب.

## 2.10 Offline-first (PWA)
- Service Worker (Workbox) لتخزين الواجهة والأصول الصوتية للسور التي يحفظها الطفل (عند طلب ولي الأمر وبحدود تخزين واضحة).
- IndexedDB (Dexie) تحتفظ بـ `hifz_items` و`hifz_reviews` و`child_adhkar_log` محليًا مع **طابور مزامنة** عند الاتصال.
- حل التعارض: «آخر كتابة تغلب» لمعظم الحقول، لكن `hifz_reviews` **تُضاف ولا تُدمج** (append-only).

```ts
// db.ts
import Dexie from 'dexie';
export const db = new Dexie('mihrab');
db.version(1).stores({
  hifzItems: 'id, childId, dueAt, stage',
  hifzReviews: '++localId, itemId, createdAt, synced',
  adhkarLog: '[childId+day+category]',
  outbox: '++id, table, op, createdAt',
});

// مزامنة
export async function flushOutbox(sb: SupabaseClient) {
  const items = await db.table('outbox').toArray();
  for (const it of items) {
    const { error } = await sb.from(it.table).upsert(it.payload);
    if (!error) await db.table('outbox').delete(it.id);
  }
}
```

```ts
// sw.ts (Workbox مرجعي)
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(({url}) => url.pathname.startsWith('/assets/mihrab/audio/'),
  new CacheFirst({ cacheName: 'mihrab-audio' }));
```

## 2.11 واجهات الخادم (RPC / Edge Functions)
| الاسم | الوظيفة | الحماية |
|---|---|---|
| `rpc.get_due_reviews(child_id, limit)` | عناصر المراجعة المستحقة | RLS |
| `rpc.submit_review(item_id, quality, mode, hints, duration)` | يحدّث الجدولة ويكتب السجل | تحقق ملكية الطفل + منع التكرار الفوري |
| `rpc.verify_hifz(item_id)` | توثيق المعلم | تحقق teacher_links |
| `rpc.award_progress(...)` | نقاط/شارات | من التوجيه الرئيسي |
| `fn.search_semantic(q)` | بحث دلالي | يحوّل الاستعلام لمتجه ثم `match_*` |
| `rpc.hisn_today(child_id)` | قائمة تحصين اليوم بحسب الوقت | عام + سجل الطفل |


---

# الباب 3 — نظام التصميم والهوية البصرية للقسم

## 3.1 الروح البصرية: «محراب النور»
**الفكرة المركزية:** رحلة من **الليل إلى الفجر**. الطفل يبدأ بسماء داكنة هادئة، وكلما حفظ وراجع، **يتسع النور** في عالمه. النور هو العملة الجمالية الوحيدة للقسم: كل تقدم = ضوء أكثر، وكل مراجعة = ضوء يثبت.

**عناصر الهوية:**
- **الزخرفة:** أنماط هندسية إسلامية (نجمة ثمانية، شبكات مقرنصات مبسّطة، أقواس) كطبقات شفافة متحركة ببطء. أنماطًا أصلية تُولَّد برمجيًا (SVG) لا منسوخة من مصادر غير مرخّصة.
- **الضوء:** Glow ناعم، Rays رقيقة، جزيئات غبار ضوئي (Canvas خفيف).
- **العمارة:** محاريب، قباب، أقواس، فوانيس، نوافذ مشربية — **بلا أي كائنات حية بشرية**.
- **الطبيعة:** نخيل، نجوم، قمر هلال، ماء، رمل.
- **الخط:** عنوانات بخط عربي زخرفي مرخّص (مثل Reem Kufi / Aref Ruqaa / Lalezar — بترخيص OFL؛ تحقق)، متن بخط مقروء (Cairo / Tajawal / IBM Plex Sans Arabic — OFL)، ونص قرآني بخط قرآني مرخّص.

## 3.2 لوحة الألوان (Design Tokens)

```css
:root {
  /* ليل المحراب */
  --night-950:#070b1f; --night-900:#0b1230; --night-800:#121c45; --night-700:#1b2a63;
  /* ضوء الفجر */
  --dawn-300:#ffd9a0; --dawn-400:#ffc46b; --dawn-500:#ffab3d; --gold-600:#e0902a;
  /* فيروزي الزخرفة */
  --teal-400:#3fd1c4; --teal-600:#14968c;
  /* لؤلؤ النص */
  --pearl-50:#fff9ee; --pearl-200:#f2e6cf; --ink-900:#1a1530;
  /* حالات لطيفة (لا أحمر صارخ) */
  --soft-ok:#7fe0a8; --soft-try:#ffcf7a; --soft-note:#a8b8ff;
  /* الأبعاد */
  --radius-lg:28px; --radius-md:18px; --tap:48px;
  --shadow-glow:0 0 40px rgba(255,196,107,.35);
}
@media (prefers-reduced-motion: reduce){ *{animation-duration:.01ms!important;transition-duration:.01ms!important} }
```
**قاعدة:** لا يُستخدم الأحمر الصريح للخطأ في الحفظ؛ الخطأ يظهر بالكهرماني اللطيف مع نص مشجع.

## 3.3 النور كمؤشر تقدم (Light Meter)
مكوّن مشترك `LightMeter` يعرض نسبة الحفظ كفتحة ضوء تتسع في محراب:

```tsx
// LightMeter.tsx
import { motion } from 'framer-motion';
export function LightMeter({ value }: { value: number }) { // 0..1
  const r = 40 + value * 120;
  return (
    <svg viewBox="0 0 400 300" role="img" aria-label={`نسبة النور ${Math.round(value*100)}٪`}>
      <defs>
        <radialGradient id="g"><stop offset="0" stopColor="#fff2cf"/><stop offset="1" stopColor="#ffab3d" stopOpacity="0"/></radialGradient>
      </defs>
      <path d="M60 300V140a140 140 0 0 1 280 0v160z" fill="var(--night-800)" />   {/* قوس المحراب */}
      <motion.circle cx="200" cy="150" fill="url(#g)"
        animate={{ r }} transition={{ type: 'spring', stiffness: 40, damping: 12 }}/>
    </svg>
  );
}
```

## 3.4 الصوت (Sound Design)
- افتراضيًا: **صامت إلا التلاوة** و**مؤثرات خفيفة جدًا** (رنين ناعم عند نجاح مراجعة). إعداد لإيقاف المؤثرات كليًا.
- لا موسيقى بآلات في القرآن والأذكار. مؤثرات من أصوات طبيعية (ريح، ماء، رنين زجاجي هادئ) بترخيص موثّق.
- Web Audio API مع `GainNode` ومنع التشغيل التلقائي قبل تفاعل المستخدم.

```ts
// audio.ts
const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
export async function ping(url: string, volume = 0.25) {
  if (ctx.state === 'suspended') await ctx.resume();     // بعد لمسة المستخدم
  const buf = await (await fetch(url)).arrayBuffer().then(b => ctx.decodeAudioData(b));
  const src = ctx.createBufferSource(); const g = ctx.createGain(); g.gain.value = volume;
  src.buffer = buf; src.connect(g).connect(ctx.destination); src.start();
}
```

## 3.5 الحركة
- انتقالات «ستارة الضوء» بين المشاهد (قناع دائري يتسع من نقطة اللمس).
- تأثير Parallax خفيف بميل الجهاز (`DeviceOrientation` بإذن) أو بحركة المؤشر.
- 60fps: استخدم `transform/opacity` فقط في الحركات المتكررة، وأوقف الجزيئات في الخلفية عند التبويب غير النشط.

```tsx
// LightCurtain.tsx — انتقال بين الصفحات
export function lightCurtain(x: number, y: number) {
  return { initial:{ clipPath:`circle(0% at ${x}px ${y}px)` },
           animate:{ clipPath:`circle(150% at ${x}px ${y}px)` },
           exit:{ opacity:0 }, transition:{ duration:.7, ease:[.2,.8,.2,1] } };
}
```

## 3.6 الثراء المعلوماتي (Information Richness)
كل شاشة في القسم تعرض طبقتين: **الأساس** (ما يفعله الطفل الآن) و**طبقة المعرفة** (قابلة للفتح): معلومة موثقة قصيرة (سبب نزول موثق، معنى كلمة، موضع السورة في الجزء، عدد الآيات، مكية/مدنية…). المعلومات من الجداول وليست مكتوبة في الواجهة. زر «ℹ︎ اعرف أكثر» يفتح بطاقة بمصدرها.

---

# الباب 4 — إعادة ابتكار الـ Splash (شاشة الافتتاح)

> **التشخيص:** الـ Splash الحالي سيئ. **على الوكيل أولًا** التقاط لقطة له وتسجيل عيوبه في `docs/baseline-report.md` (تحميل بطيء؟ شعار ثابت؟ لا هوية؟ وميض؟)، ثم استبداله بالتصميم التالي **دون حذف الملفات القديمة قبل الحفظ في Git**.

## 4.1 الفكرة: «فجر النور»
**السيناريو (≈2.8 ثانية كحد أقصى، قابل للتخطي فورًا):**
1. **0.0–0.6ث:** ليل عميق (`--night-950`) بنجوم تتلألأ. نقطة نور صغيرة تظهر في المركز مع نبضة ناعمة.
2. **0.6–1.6ث:** من نقطة النور تتفتح **نجمة ثمانية هندسية** برسم الخطوط (stroke draw) وتدور ببطء؛ حولها تتكوّن حلقة زخرفية.
3. **1.4–2.4ث:** اسم **«يا رسول الله»** بالخط العربي يظهر بكشف تدريجي (mask يمر عليه كما يكتبه ضوء) .
4. **2.0–2.8ث:** الأفق يتوهج بلون الفجر وتتحول السماء من الليل إلى الذهب، وتنفتح البوابة (قوسان ينفتحان نحو الجانبين) لتكشف الواجهة الرئيسية.
- **أثناء ذلك** يعمل التحميل الحقيقي في الخلفية (التحقق من الجلسة، جلب بيانات الصفحة الرئيسية، تحميل الخطوط والأصول الحرجة). **لا تعطيل مصطنع**: إن اكتمل التحميل أسرع، يُكمل المشهد بسرعته الطبيعية؛ وإن تأخر يبقى المشهد في حالة «نبض النور» بلا خداع (مع مؤشر صغير إن تأخر أكثر من 4 ثوانٍ).
- يظهر **مرة واحدة لكل جلسة** (أو مرة يوميًا) وليس عند كل تنقل. زر «تخطَّ» صغير ظاهر.
- يحترم `prefers-reduced-motion`: نسخة ثابتة لطيفة (تلاشي شعار فقط).
- **صوت:** صامت افتراضيًا. اختياريًا رنين ناعم جدًا بعد أول لمسة.

## 4.2 ملاحظات تنفيذية مهمة
- **اسم التطبيق بالخط:** لا ترسم الاسم بـ `<text>` لأن الخطوط تتأخر. حوّل النص إلى **مسار SVG** (outline) عبر `opentype.js` أثناء البناء من خط مرخّص (OFL) وخزّنه ثابتًا. ثم استخدم **قناعًا** متحركًا لكشفه (لأن المسار المملوء لا يصلح لـ stroke-draw).
- **بلا شخصيات بشرية** في الـ Splash.
- **الأداء:** SVG + CSS/Framer فقط، دون فيديو. الوزن < 60KB. أول ظهور خلال 100ms (Inline critical CSS).

## 4.3 كود مرجعي

```tsx
// Splash.tsx
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { NAME_PATH_D } from './name-path'; // مولَّد من opentype.js أثناء البناء

export function Splash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [t, setT] = useState<'night'|'star'|'name'|'dawn'|'open'>('night');
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduced) { const id = setTimeout(onDone, 600); return () => clearTimeout(id); }
    const seq: [typeof t, number][] = [['star',600],['name',1400],['dawn',2000],['open',2600]];
    const ids = seq.map(([s, ms]) => setTimeout(() => setT(s), ms));
    return () => ids.forEach(clearTimeout);
  }, []);

  useEffect(() => { if (t === 'open' && ready) { const id = setTimeout(onDone, 500); return () => clearTimeout(id); } }, [t, ready]);

  return (
    <motion.div className="splash" aria-hidden onClick={onDone}
      animate={{ background: t==='dawn'||t==='open'
        ? 'linear-gradient(#ffab3d,#0b1230 70%)' : 'linear-gradient(#070b1f,#0b1230)' }}
      transition={{ duration: .8 }}>
      <Stars />
      <motion.svg viewBox="0 0 400 400" className="star8" initial={{ opacity: 0 }} animate={{ opacity: t!=='night' ? 1 : 0 }}>
        <motion.path d={EIGHT_STAR_D} fill="none" stroke="var(--dawn-400)" strokeWidth="2"
          initial={{ pathLength: 0 }} animate={{ pathLength: t!=='night' ? 1 : 0 }} transition={{ duration: 1 }}/>
      </motion.svg>
      <svg viewBox="0 0 600 200" className="name">
        <defs><mask id="reveal"><motion.rect y="0" height="200" fill="#fff"
          initial={{ x: 600, width: 0 }} animate={t==='name'||t==='dawn'||t==='open' ? { x: 0, width: 600 } : {}}
          transition={{ duration: 1 }}/></mask></defs>
        <path d={NAME_PATH_D} fill="var(--pearl-50)" mask="url(#reveal)" />
      </svg>
      <motion.div className="gate-left"  animate={{ x: t==='open' ? '-100%' : 0 }} transition={{ duration: .8, ease: [.7,0,.2,1] }}/>
      <motion.div className="gate-right" animate={{ x: t==='open' ? '100%' : 0 }}  transition={{ duration: .8, ease: [.7,0,.2,1] }}/>
      <button className="skip" onClick={onDone}>تخطَّ</button>
    </motion.div>
  );
}
```
```ts
// استخدام: التحميل الحقيقي يتحكم بـ ready
const ready = useBootstrapReady(); // جلسة + بيانات رئيسية + خطوط
// app: {showSplash && <Splash ready={ready} onDone={() => { sessionStorage.setItem('splash','1'); setShow(false); }} />}
```
```ts
// scripts/build-name-path.ts
import opentype from 'opentype.js';
const font = await opentype.load('fonts/ReemKufi-Regular.ttf'); // خط OFL
const p = font.getPath('يا رسول الله', 0, 140, 120);              // تأكد من توصيل الحروف: opentype لا يشكّل العربية بذاته
// ⚠️ opentype.js لا يطبّق تشكيل الحروف العربية المتصلة تلقائيًا؛ استخدم harfbuzzjs (hb-wasm) أو
// ولّد المسار من أداة تصميم (Inkscape: Text→Path) ثم احفظ d في name-path.ts. تحقق بصريًا من اتصال الحروف.
```

## 4.4 الصورة المرجعية للـ Splash (Prompts)
**Prompt رئيسي (Image Model):**
```
Mobile app splash screen concept, vertical 9:19.5, "Dawn of Light" theme. Deep indigo night sky with soft twinkling stars,
a glowing eight-pointed Islamic geometric star unfolding from a single point of light at center, thin golden line-art,
below it a blank elegant horizontal area reserved for Arabic calligraphy title (leave EMPTY, no text),
horizon glowing warm gold-to-apricot dawn gradient, two symmetrical ornate arched gate doors slightly opening at sides,
subtle arabesque patterns, premium polished flat-vector storybook style with soft glow, cinematic yet calm and serene.
NO humans, NO faces, NO figures, NO animals, NO text, NO letters, NO watermark.
Color palette: #070b1f, #0b1230, #ffab3d, #ffd9a0, #3fd1c4, #fff9ee.
```
**Negative:** `people, faces, hands, silhouettes of humans, text, letters, logos, watermark, clutter, harsh red, cartoon monsters`.
**الحفظ:** `docs/design-refs/splash-ref.png`. نفّذ الواجهة لتطابقه، ثم قارن (الباب 9).

---

# الباب 5 — إعادة ابتكار صفحات التحميل (Loading) لكل قسم

> **التشخيص:** صفحات التحميل الحالية سيئة. التقط لقطاتها، وسجّل العيوب (ثابتة؟ جامدة؟ نفس الشكل للجميع؟ بلا معنى؟).

## 5.1 المبادئ
1. **تحميل حقيقي لا مصطنع:** التقدّم مرتبط فعليًا بجلب البيانات والأصول (`Promise.allSettled` + عدّاد). لا `setTimeout` للتجميل، لكن **حد أدنى 350ms** لتفادي الوميض.
2. **هوية لكل عالم:** مشهد تحميل مميز مرتبط بفكرة العالم (لا Spinner عام).
3. **Skeleton ذكي** يطابق بنية الصفحة القادمة (لتفادي القفز في التخطيط).
4. **معلومة موثقة** تظهر أثناء الانتظار الطويل (>1.2ث) من جدول `loading_tips` (status=verified) — معلومة قصيرة بمصدرها.
5. **حالات الفشل:** رسالة لطيفة + زر إعادة المحاولة + وضع offline إن أمكن.
6. **إمكانية الوصول:** `role="status"` و`aria-live="polite"` ونص بديل.

## 5.2 مشاهد التحميل الثمانية + محراب النور

| العالم | مشهد التحميل | كيف يتقدم مع التحميل الحقيقي |
|---|---|---|
| القرآن / محراب النور | حروف عربية تتطاير من الظلام وتتجمع في **لؤلؤة نور** داخل محراب | كل مورد يُحمَّل = حرف يلتحق باللؤلؤة |
| قصص الأنبياء | **خريطة قديمة تنفرد** ببطء وبوصلة تدور وتستقر | الانفراد = نسبة التحميل |
| السيرة | **نقطة نور تمشي على مسار** عبر الجبال والصحراء | الموضع على المسار = النسبة |
| الألعاب | **قطع عمارة** (قبة، مئذنة، أقواس) تتركب قطعة قطعة | كل قطعة = مورد |
| الإبداع | **ضربات فرشاة** تلوّن قوس قزح ثم يظهر المرسم | طول الضربة = النسبة |
| القيم | **بذرة تنمو** إلى شجرة بغصون وأزهار | ارتفاع الشجرة = النسبة |
| الأناشيد والأدعية | **موجات صوت** على سطح ماء الحديقة تكبر وتهدأ | سعة الموجة = النسبة |
| الإنجازات | **نجوم تصعد** وتستقر في سماء الواحة | عدد النجوم = النسبة |

## 5.3 البنية البرمجية: محرك تحميل موحد + مشاهد مخصصة

```tsx
// loader/useWorldLoad.ts
type Task = { key: string; run: () => Promise<unknown>; weight?: number };
export function useWorldLoad(tasks: Task[], minMs = 350) {
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState<'loading'|'ready'|'error'>('loading');
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => {
    let done = 0; const total = tasks.reduce((a, t) => a + (t.weight ?? 1), 0);
    const t0 = performance.now();
    Promise.allSettled(tasks.map(async t => {
      try { await t.run(); } catch { setFailed(f => [...f, t.key]); throw 0; }
      finally { done += t.weight ?? 1; setProgress(done / total); }
    })).then(async res => {
      const wait = Math.max(0, minMs - (performance.now() - t0));
      await new Promise(r => setTimeout(r, wait));
      setState(res.some(r => r.status === 'rejected') ? 'error' : 'ready');
    });
  }, []);
  return { progress, state, failed };
}
```
```tsx
// loader/WorldLoader.tsx
const SCENES: Record<World|'mihrab', React.FC<{ progress: number }>> = {
  mihrab: MihrabPearlScene, quran: MihrabPearlScene, prophets: UnrollMapScene, seerah: LightPathScene,
  games: BuildCityScene, creative: PaintStrokeScene, values: GrowTreeScene, sounds: WaterWavesScene, rewards: RisingStarsScene,
};
export function WorldLoader({ world, progress, tip }: { world: keyof typeof SCENES; progress: number; tip?: Tip }) {
  const Scene = SCENES[world];
  return (
    <div role="status" aria-live="polite" className={`loader loader-${world}`}>
      <Scene progress={progress} />
      <p className="sr-only">جارٍ التحميل {Math.round(progress*100)}٪</p>
      {tip && <aside className="tip">{tip.text}<small>المصدر: {tip.source}</small></aside>}
    </div>
  );
}
```
```tsx
// مشهد: لؤلؤة النور (محراب النور)
function MihrabPearlScene({ progress }: { progress: number }) {
  const letters = ['ا','ل','ن','و','ر','ح','ف','ظ'];             // حروف زخرفية فقط (لا نص قرآني)
  const joined = Math.floor(progress * letters.length);
  return (
    <svg viewBox="0 0 300 300">
      <path d="M50 300V130a100 100 0 0 1 200 0v170z" fill="var(--night-800)"/>
      {letters.map((ch, i) => (
        <motion.text key={i} fontFamily="Reem Kufi" fontSize="28" fill="var(--pearl-50)"
          initial={{ x: 20 + (i*37)%260, y: 20 + (i*53)%100, opacity: .4 }}
          animate={i < joined ? { x: 150, y: 150, opacity: 0, scale: .2 } : { y: '+=6' }}
          transition={{ duration: .8, repeat: i < joined ? 0 : Infinity, repeatType: 'mirror' }}>{ch}</motion.text>
      ))}
      <motion.circle cx="150" cy="150" fill="#fff2cf" animate={{ r: 10 + progress * 34 }} style={{ filter: 'drop-shadow(0 0 20px #ffab3d)' }}/>
    </svg>
  );
}
```
```tsx
// استخدام داخل Route (Next/React Router)
const { progress, state } = useWorldLoad([
  { key:'surahs', run: () => sb.from('quran_surahs').select('*').then(throwOnError) },
  { key:'due',    run: () => sb.rpc('get_due_reviews', { child_id, limit: 20 }).then(throwOnError) },
  { key:'audio',  run: () => preloadAudio(['intro.mp3']), weight: 2 },
]);
if (state !== 'ready') return <WorldLoader world="mihrab" progress={progress} tip={randomVerifiedTip()} />;
```

## 5.4 Skeleton
```tsx
export const Sk = ({ h = 16, w = '100%' }) => <div className="sk" style={{ height: h, width: w }} />;
// .sk{background:linear-gradient(90deg,#ffffff14,#ffffff30,#ffffff14);background-size:200% 100%;animation:sh 1.4s infinite;border-radius:12px}
// @keyframes sh{to{background-position:-200% 0}}
```

## 5.5 Prompts الصور المرجعية للـ Loaders
**Prompt عام لكل مشهد (استبدل `{SCENE}`):**
```
Loading screen concept for a children's Islamic learning app, vertical 9:19.5, premium flat-vector storybook style with soft glow.
Scene: {SCENE}. Deep indigo / gold dawn palette (#0b1230, #ffab3d, #3fd1c4, #fff9ee). Subtle Islamic geometric patterns.
Leave a clear empty area for a progress indicator and a short caption. NO humans, NO faces, NO figures, NO text, NO letters, NO watermark.
```
| `{SCENE}` | العالم |
|---|---|
| `glowing pearl of light forming inside an empty arched mihrab niche, floating abstract light-specks gathering toward it` | محراب النور |
| `an ancient parchment map unrolling over sand dunes with a brass compass, no figures` | الأنبياء |
| `a luminous trail of light winding between mountains and desert toward a distant palm oasis city skyline with domes` | السيرة |
| `modular Islamic architecture pieces (dome, minaret, geometric arches) floating and snapping together in a colorful toy city` | الألعاب |
| `rainbow paint brush strokes sweeping across an easel canvas, paint splashes, wooden art table` | الإبداع |
| `a small seed sprouting into a blossoming tree in a magical garden, soft sunlight, butterflies` | القيم |
| `calm garden pond with expanding concentric sound ripples, lanterns reflected on water at twilight` | الأناشيد |
| `golden stars rising into a night sky above an oasis with palm trees, achievement atmosphere` | الإنجازات |

---

# الباب 6 — فروع الحفظ (B01–B08)

> **قالب كل فرع:** الفكرة • قيمتها للمستخدم • البيانات • آلية التفاعل خطوة بخطوة • الواجهة والجمال • كود مرجعي • **Prompt الصورة المرجعية** • معايير القبول.
> **الصور المرجعية:** قواعد توليدها وحفظها ومطابقتها في الباب 9. في كل Prompt **اترك مساحات النصوص فارغة** (النماذج لا تكتب العربية جيدًا)، ثم اكتب النص الحقيقي بالكود.
> **Master Style Block** (يُلصق في بداية كل Prompt — معرّف في الباب 9.1 باسم `{STYLE}`).

---

## B01 — «محراب الحفظ» · جلسة النور اليومية (القلب البرمجي للحفظ)

### الفكرة
ابتكار منهج حفظ مبني على **الثلاثية الجامعة** المعروفة عند أهل الحفظ، مع تجسيد بصري محبب:
- **السَّبَق:** الجديد الذي يحفظه اليوم.
- **السَّبَقي (القريب):** ما حُفظ خلال الأيام الأخيرة ويحتاج تثبيتًا مكثفًا.
- **المَنزِل (البعيد):** ما استقر ويُراجَع بدورة أوسع.
في الواجهة تُسمى: **«نور جديد» / «نور قريب» / «نور راسخ»**، وتُجمع في **جلسة نور يومية** قصيرة (5–15 دقيقة حسب العمر).

### قيمة المستخدم
يعرف الطفل (وأهله) **ماذا يفعل اليوم بالضبط**، ويرى أن المراجعة تحفظ ما سبق، ويصل للإتقان بدل النسيان.

### مراحل «السَّبَق» (لمقطع من 1–5 آيات)
```
1) استمع (تلقين): تلاوة المقطع بصوت مرخّص مع إبراز الكلمة الحالية (Karaoke)
2) ردّد معي: تلاوة آية آية مع وقفة للترديد (الطفل يردد بصوته؛ لا تسجيل)
3) نور يخفت: تُخفى كلمات تدريجيًا (25% → 50% → 75% → 100%) ويكمل الطفل (اختيار/ترتيب/ذاتيًا)
4) أسمّع نفسي: تُخفى الآيات كلها ويسمّع الطفل ذاتيًا ثم يضغط «كشف» ليتأكد بنفسه (تقييم ذاتي صادق: سهل/تردّدت/نسيت)
5) توثيق (اختياري): يسمّع للمعلم/الوالد (B08) فيوثّق بزر «سمّعها»
```
**أنماط التمرين** (تدور حسب العمر والقدرة): الإكمال بالاختيار • ترتيب الكلمات • أين الكلمة الناقصة • بداية الآية → أكملها • آية؟ ما التي تليها؟ • ماذا قبل هذه الآية؟

### الجدولة (Algorithm)
نسخة مبسّطة من SM-2 مكيّفة للحفظ، مع قفزات أقصر في البداية ومراعاة «الاستحقاق الأسبوعي»:

```ts
// hifz/scheduler.ts
export type Stage = 'learning'|'sabqi'|'manzil'|'mastered';
export interface Item { ease: number; interval: number; reps: number; lapses: number; stage: Stage; strength: number; }
export type Quality = 0|1|2|3|4|5; // 0 نسيت تمامًا … 5 ممتاز بلا تردد

export function review(it: Item, q: Quality, now = new Date()): { item: Item; dueAt: Date } {
  let { ease, interval, reps, lapses, stage } = it;
  if (q < 3) {                           // لم يثبت: لا عقوبة، نعيد قريبًا
    lapses += 1; reps = 0; interval = 1; stage = 'learning';
  } else {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 2 : reps === 3 ? 4 : Math.round(interval * ease);
    ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
    stage = interval < 4 ? 'learning' : interval < 15 ? 'sabqi' : interval < 60 ? 'manzil' : 'mastered';
  }
  const strength = Math.min(1, interval / 60);            // مؤشر للقلعة (B02)
  const dueAt = new Date(now.getTime() + interval * 864e5);
  return { item: { ease, interval, reps, lapses, stage, strength }, dueAt };
}

// بناء جلسة اليوم: نسبة موصى بها (قابلة للضبط من ولي الأمر/المعلم)
export function buildSession(due: Item[], newSlots: number, ageBand: '4-6'|'7-9'|'10-12') {
  const cap = { '4-6': 6, '7-9': 10, '10-12': 16 }[ageBand];
  const sabqi = due.filter(i => i.stage === 'sabqi');
  const manzil = due.filter(i => i.stage === 'manzil' || i.stage === 'mastered');
  const learning = due.filter(i => i.stage === 'learning');
  return [...learning, ...sabqi, ...manzil].slice(0, cap - newSlots);   // الجديد يُضاف في البداية
}
```
> **تنبيه تربوي:** لا يُقاس نجاح الطفل بأرقام مخيفة. أرقام الإيقاع (الفواصل) داخلية؛ تُعرض رسائل مثل: «هذه السورة تحتاج لمسة نور غدًا».

### الواجهة والجمال
شاشة رئيسية **«المحراب»**: قوس كبير في الوسط، فيه **ثلاث فوانيس** (جديد/قريب/راسخ) تتوهج بحسب ما يستحق اليوم. اللمس على فانوس يبدأ جلسته. أسفل المحراب شريط الأيام (سلسلة الالتزام) برموز **هلال يكتمل**. خلفية الفجر تتغير بحسب الوقت.

### Prompt الصورة المرجعية — الشاشة الرئيسية للمحراب
```
{STYLE}
Mobile app home screen mockup (9:19.5) for a children's Quran memorization hub. A large ornate empty arched mihrab niche
at center with a soft golden glow; inside it three hanging glowing lanterns of different warm tints (new, near, deep) at different heights;
below, a horizontal row of seven small crescent moons showing a progress streak (some fully lit, some dim);
night-to-dawn gradient sky behind, subtle arabesque pattern overlay, floating light particles.
Reserve clean empty rounded rectangles for Arabic titles and a bottom navigation bar with 4 simple icon slots (no text).
NO humans, NO faces, NO text, NO letters.
```

### معايير القبول
جلسة يوم كاملة تُنفَّذ (سبق → سبقي → منزل) • تُحدَّث `hifz_items.due_at/stage` وتُقرأ بعد إعادة التحميل • اختبارات وحدة لـ `review()` و`buildSession()` • لا مؤقت ضاغط • عمل بلا ميكروفون • Offline يعمل ويُزامن.

---

## B02 — «قلاع السور» · القوة تُرى

### الفكرة
لكل سورة قلعة هندسية (من قطع عمارة: أبراج، أسوار، قبب). **كل آية محفوظة = لبنة نور**. إذا طال الإهمال **تظهر شقوق ناعمة** (لا خراب مخيف) وتخفت الإضاءة، وبالمراجعة **تُرمَّم الشقوق** بحركة ضوء ذهبي. الطفل يرى أن الحفظ «بناء حي» يحتاج عناية.

### البيانات
`hifz_items.strength` (0..1) مُجمَّعة لكل سورة. نسبة اللبنات = آيات محفوظة/آيات السورة. التشقق = دالة نسيان.

```ts
// strength decay (تُحسب في العميل للعرض، والمرجع الحقيقي على الخادم)
export function currentStrength(strength: number, lastReviewed: Date, stabilityDays: number, now = new Date()) {
  const dt = (now.getTime() - lastReviewed.getTime()) / 864e5;
  return strength * Math.exp(-dt / Math.max(1, stabilityDays));
}
export function cracks(s: number) { return s > .8 ? 0 : s > .6 ? 1 : s > .4 ? 3 : 5; }  // 5 كحد أقصى، لطيفة
```

### التفاعل
- يضغط الطفل على قلعة → يفتح تفاصيلها: خريطة الآيات كغرف. الغرف المتصدعة تومض بلطف: «راجعني».
- زر **«رمّم القلعة»** يبدأ مراجعة موجهة للمقاطع الأضعف فقط.
- عند الإتقان: تُضاء القلعة كاملة ويُفتح ختم في «جواز السفر» (World 08) وتظهر زخرفة ذهبية.
- **«مدينة القلاع»:** منظر عام لجميع السور (114 موقعًا) على خريطة سماوية: الأجزاء الثلاثون كمجرّات صغيرة؛ ما حُفظ يضيء.

### التنفيذ البصري
SVG مُركَّب من أجزاء قابلة لإعادة الاستخدام (`Tower`, `Wall`, `Dome`, `Gate`) تُولَّد **برمجيًا حسب عدد آيات السورة** (جدول `surah → blueprint`)، فلا يرسم الوكيل 114 قلعة يدويًا.

```tsx
function Fortress({ ayahCount, learned, strengthAvg }: { ayahCount: number; learned: number; strengthAvg: number }) {
  const bricks = Array.from({ length: ayahCount }, (_, i) => i < learned);
  const crackN = cracks(strengthAvg);
  return (
    <svg viewBox="0 0 400 300">
      {bricks.map((on, i) => {
        const col = i % 10, row = Math.floor(i / 10);
        return <rect key={i} x={20 + col * 36} y={260 - row * 20} width="32" height="16" rx="3"
          fill={on ? 'var(--dawn-400)' : 'var(--night-700)'} opacity={on ? .9 : .5}/>;
      })}
      {Array.from({ length: crackN }).map((_, k) => <path key={k} d={crackPath(k)} stroke="#ffffff55" fill="none" />)}
    </svg>
  );
}
```

### Prompt الصورة المرجعية — قلعة سورة
```
{STYLE}
Mobile app screen mockup: a single small fortress built of glowing golden bricks, made of Islamic geometric towers, a central dome and arched gate,
standing on a hill under a starry dusk sky; some upper bricks dim and with thin soft cracks, others brightly lit; floating sparks of light repairing a crack.
Below, a grid of empty rounded rectangles for ayah rooms and one large empty rounded button area. NO humans, NO text, NO letters.
```

### القبول
القلعة تُبنى من بيانات حقيقية • الشقوق تتغير بتغيير تاريخ المراجعة (اختبار بتزييف الوقت) • ترميم يرفع `strength` ويُحفظ • خريطة 114 سورة تعمل بأداء جيد (Virtualization).

---

## B03 — «نهر التكرار» · تثبيت بالتكرار الذكي

### الفكرة
التكرار أصل الحفظ، لكنه يملّ. نبتكر **نهرًا من لآلئ**: كل تكرار = لؤلؤة تجري في النهر، وفي كل دورة **يتغير نمط التكرار** كي لا يمل الطفل:
1. استماع للآية كاملة.
2. استماع + ترديد.
3. نصف الآية مخفي.
4. بداية كل كلمة فقط (حرف أول).
5. بلا نص (ذاتيًا) ثم كشف للتحقق.
بعد **عدد تكرارات يحدده المعلم/الولي** (افتراضي معقول حسب العمر) يُفتح «سد النهر» وتنتقل الآية لجدول المراجعة.

### وضع «الأذن أولًا»
للصغار (4–6) ومن لا يقرأ: **تلقين صوتي بلا نص** مع صورة زخرفية، تُظهر النص تدريجيًا لاحقًا.

### وضع «المصباح الليلي»
قبل النوم: تلاوة هادئة متكررة بإضاءة خافتة ومؤقت إيقاف (يتكامل مع B16).

### التقنية
```ts
// masking levels
export type Mask = 0|1|2|3|4;
export function maskWords(words: string[], level: Mask, seed: number): { shown: boolean; hint: string }[] {
  const rnd = mulberry32(seed);            // ثابتة لكل جلسة كي لا «تتراقص»
  return words.map((w, i) => {
    if (level === 0) return { shown: true, hint: w };
    if (level === 1) return { shown: rnd() > 0.35, hint: w[0] };
    if (level === 2) return { shown: i % 2 === 0, hint: w[0] };
    if (level === 3) return { shown: false, hint: w[0] };      // حرف أول فقط
    return { shown: false, hint: '' };                          // بلا نص
  });
}
```
> **تنبيه:** استخدام `w[0]` على كلمة قرآنية مشكّلة قد يقتطع علامة؛ استخدم **أول حرف أساسي مع علاماته** (Grapheme-aware بـ `Intl.Segmenter('ar', {granularity:'grapheme'})`) وتحقق بصريًا.

### الواجهة
نهر أفقي يتدفق عبر الشاشة، لآلئ تتجمع في «صدفة» عند الشاطئ؛ كل تكرار يصدر رنينًا ناعمًا (قابل للإيقاف). عداد لؤلؤي بدل أرقام جافة.

### Prompt الصورة المرجعية
```
{STYLE}
Mobile app screen mockup: a calm moonlit river flowing horizontally across the middle, glowing pearls drifting along it, a large open seashell at the bank
collecting pearls, palm silhouettes and arched lantern posts along the shore, soft ripples, gentle teal and gold lighting. Above the river a large empty rounded text panel
for an ayah, below it row of empty round control buttons (play, repeat, speed). NO humans, NO text.
```

### القبول
تبدّل أنماط الإخفاء فعليًا • العداد دقيق • الصوت متزامن • المؤقت يعمل • لا حفظ لأي صوت للطفل.

---

## B04 — «أطلس المتشابهات» · أين أكمل؟

### الفكرة
أصعب ما في الحفظ **تشابه الآيات**. نبتكر أطلسًا يرسم **شبكة خيوط ضوء** تربط الآيات المتشابهة، ويبني ألعابًا تُثبّت الفرق.

### البيانات
`quran_mutashabihat` (مجموعات + عبارة مشتركة). **المصدر:** مجموعة بيانات مفتوحة موثقة إن وُجدت (يتحقق الوكيل من الترخيص)، وإلا **كشف آلي من النص الموثق ثم مراجعة بشرية** قبل العرض.

```ts
// scripts/ingest/mutashabihat-detect.ts — كشف مرشّح، لا حكم نهائي
function ngrams(words: string[], n = 4) { const s = new Set<string>(); for (let i = 0; i + n <= words.length; i++) s.add(words.slice(i, i + n).join(' ')); return s; }
const norm = (t: string) => t.normalize('NFKD').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, ''); // إزالة التشكيل للمقارنة فقط
// لكل زوج آيات: Jaccard على 4-grams ≥ 0.5 → مرشَّح. ثم يُسجَّل needs_review. لا يُعرض قبل المراجعة.
```

### الألعاب
1. **«أين أكمل؟»:** تظهر بداية آية لها 2–3 مواضع مشابهة؛ يختار الطفل الاستكمال الصحيح (الخيارات من الآيات الحقيقية المشابهة فقط).
2. **«ما الفرق؟»:** آيتان متقاربتان؛ يلمس الكلمة المختلفة فتضيء بلون مميز، ثم بطاقة «سبب/ملاحظة» (من مصدر مراجَع فقط، وإلا لا تُعرض ملاحظة).
3. **خريطة الخيوط:** عرض بياني (Force-directed بسيط أو دوائر) بالسور كعُقد والمتشابهات كخيوط ضوء. اللمس يفتح مجموعة.
4. **«ساعة المتشابه» اليومية:** مجموعة واحدة كل يوم تُدرَّب بالأنماط الثلاثة.

### الواجهة
خريطة سماوية: كل سورة نجمة، خيوط ذهبية بين المتشابهات، مجموعة محددة تتوهج وتفتح لوحة المقارنة بجانب الكلمات المتطابقة (رمادي لطيف) والمختلفة (ذهبي).

### Prompt الصورة المرجعية
```
{STYLE}
Mobile app screen mockup: a night-sky constellation map of many small stars connected by thin glowing golden threads forming a network,
one cluster highlighted with a soft halo, and below it a split comparison panel with two empty parallel rounded text cards where one small word-slot in each is highlighted in gold.
Geometric arabesque border. NO humans, NO text, NO letters.
```

### القبول
كل مجموعة معروضة `verified` أو `original_reviewed` • الخيارات في اللعبة من آيات حقيقية • الكلمات المختلفة تُحسب برمجيًا من النص الموثق • اختبار: لا آية تظهر في خيارات لا تنتمي لمجموعتها.

---

## B05 — «معمل التجويد» · الإتقان بالأذن والعين

### الفكرة
مساحة هادئة لتعلّم الأحكام بصريًا وسمعيًا، **مبسّطة** للأعمار المناسبة، بلا ادعاء أنها بديل عن المعلم.

### الميزات
1. **طبقات التلوين:** مفتاح ألوان لأحكام التجويد (غنة، مد، قلقلة…) فوق النص الموثق (من `tajweed_marks` إن توفر مصدر مرخّص). قابل للإخفاء.
2. **تكرار مقطع A–B وإبطاء مع حفظ طبقة الصوت** (`playbackRate` + `preservesPitch`).
3. **مخارج الحروف (مبسّطة):** رسم **تخطيطي مجرد** للمناطق (الجوف، الحلق، اللسان، الشفتان، الخيشوم) بأرقام ومساحات هندسية — **ليس وجهًا ولا شخصًا**. المحتوى يُراجع من مختص. كل حرف بصوته ومثال.
4. **«أنصت وقارن» (اختياري ومقيّد):** يسجّل الطفل صوته **محليًا في المتصفح فقط** ليعيد سماع نفسه بجانب القارئ، **بإذن ولي الأمر**، دون رفع ولا حفظ دائم؛ يُمسح عند مغادرة الصفحة.
5. **تدريبات سمعية:** «أي حكم تسمع؟» اختيار من متعدد على مقاطع قصيرة موثقة.

```ts
// A–B repeat
export function abLoop(audio: HTMLAudioElement, aMs: number, bMs: number) {
  audio.currentTime = aMs / 1000; audio.preservesPitch = true; audio.play();
  const tick = () => { if (audio.currentTime * 1000 >= bMs) audio.currentTime = aMs / 1000; };
  audio.addEventListener('timeupdate', tick);
  return () => audio.removeEventListener('timeupdate', tick);
}
// تسجيل محلي مؤقت (لا رفع)
async function recordLocal(): Promise<Blob> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream); const chunks: BlobPart[] = [];
  rec.ondataavailable = e => chunks.push(e.data); rec.start();
  return new Promise(res => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks)); }; setTimeout(() => rec.stop(), 15000); });
}
```

### الواجهة
مختبر زجاجي دافئ: نص مدرّج بالألوان في وسط الشاشة، شريط موجات صوت أسفله، لوحة مخارج كرسم هندسي نظيف على الجانب.

### Prompt الصورة المرجعية
```
{STYLE}
Mobile app screen mockup of a serene "tajweed lab": a large empty rounded text panel in the center with soft colored highlight bands (teal, gold, lavender, coral pastel) overlaying empty line placeholders,
below it a smooth audio waveform with two draggable A–B markers, side panel with an abstract geometric schematic diagram (zones as circles and lines, purely abstract, NOT a human face or body).
Warm dark indigo background. NO humans, NO faces, NO text, NO letters.
```

### القبول
الألوان تطابق مفتاح مرجعي موثق • A–B يعمل بدقة • التسجيل المحلي لا يرسل شيئًا (اختبار Network: صفر طلبات صوتية) • مراجعة مختص لمحتوى المخارج قبل `verified`.

---

## B06 — «خريطة المعنى والتدبّر»

### الفكرة
الحفظ بلا فهم هش. نبني فهمًا **متدرجًا بحسب العمر**:
- **4–6:** معنى كلمة/كلمتين بصورة زخرفية (مثل: ماء، نور، سماء) مع نطق.
- **7–9:** معاني الكلمات + «ماذا تعلمنا؟» من تفسير ميسّر مراجَع.
- **10–12:** تفسير ميسّر + أسئلة تدبّر مفتوحة جاهزة (مكتوبة ومراجعة، لا مولّدة).

### المصادر
تفسير ميسّر **بترخيص يسمح بالاستخدام** (يتحقق الوكيل؛ مثل بعض الأعمال المفتوحة). كل بطاقة تحمل: العمل، الرقم، المؤلف.

### الابتكار: «كلمة بكلمة» تفاعلي
لمس الكلمة → فقاعة نور فيها: المعنى، الجذر (إن توفر مصدر)، مثال من آية أخرى (من نفس مادة الجذر — بيانات من مصدر موثق)، وصوتها.

### البحث الدلالي (B06-S)
مربع «اسأل القرآن (بحث)» للكبار: يرجّع **آيات** من النص الموثق عبر `match_ayahs` (Embeddings) **دون إجابات مولّدة**. للصغار: بطاقات مواضيع (الرحمة، الشكر، الصبر…) من جدول `topics`.

### Prompt الصورة المرجعية
```
{STYLE}
Mobile app screen mockup: a glowing empty rounded ayah panel with one word highlighted by a floating soft-light bubble popping up with empty slots for meaning and a small speaker icon,
background of a calm night garden with arched lanterns, a row of topic cards with simple nature icons (water drop, sun, tree, star) with empty label bars. NO humans, NO text.
```

### القبول
كل معنى بمصدر • لا أسئلة تدبر مولّدة آليًا • البحث الدلالي يعرض النص كما هو + رابط الآية.

---

## B07 — «فلك الختمة» · الرحلة الكبرى

### الفكرة
تصور بصري لرحلة القرآن كلها كـ **فلك/مجرة**: 30 جزءًا كـ 30 فانوسًا حول مسار حلزوني، الأجزاء المحفوظة مضيئة. يرى الطفل (والأهل) المدى وما تبقى بلا ضغط.

### الميزات
- **خطط ذكية** من قوالب: «سور قصار»، «جزء عمّ»، «الأربعون»، «سورة الكهف أسبوعيًا» (قالب مراجَع بمصدره)، **وضع رمضان** بتقسيم الختمة على الأيام.
- **ختمة استماع/قراءة** منفصلة عن الحفظ.
- **«تحدي الأسرة الهادئ»:** هدف عائلي مشترك بلا ترتيب ولا مقارنة.
- **تذكير لطيف** (إشعار محلي اختياري) بنص مشجع غير ضاغط.

```ts
export function planDaysForKhatma(daysAvailable: number, totalPages = 604) { // تحقق من عدد صفحات المصحف المعتمد في مصدرك
  return Math.ceil(totalPages / daysAvailable);
}
```

### Prompt الصورة المرجعية
```
{STYLE}
Mobile app screen mockup: a spiral galaxy-like path made of thirty glowing lanterns arranged along a golden spiral on a deep indigo cosmic sky, several lanterns brightly lit, others dim,
a crescent moon at center, soft geometric arabesque dust. A bottom sheet with empty rounded fields. NO humans, NO text.
```

### القبول
الأجزاء تُحسب من التقدم الفعلي • خطط رمضان تُنتج جداول صحيحة (اختبار وحدة) • لا إشعارات بلا إذن.

---

## B08 — «حلقة العائلة والمعلّم» · التلقّي الحيّ

### الفكرة (شرعية تربوية)
**القرآن يُؤخذ بالتلقّي.** هذا الفرع يربط الطفل بمعلم أو والد **حقيقي**، ويجعل التطبيق **معينًا** له، لا بديلًا.

### ما يُنفّذ
1. **ربط آمن:** المعلم يُنشئ رمز دعوة؛ **ولي الأمر يوافق** (`teacher_links.approved_by_parent`). لا محادثة مفتوحة؛ فقط **رسائل مُعدّة مسبقًا** (تشجيع/موعد مراجعة).
2. **لوحة المعلم:** قائمة طلابه، مقاطعهم المستحقة، ملاحظات المعلم الخاصة (نصية قصيرة)، وزر **«سمّع لي»** لجلسة تسميع حقيقية خارج التطبيق ثم **«وثّقتُ التسميع»** (يملأ `teacher_verified_at`).
3. **لوحة الوالد:** ما حُفظ/ما يراجع/ما يحتاج اهتمامًا، تقرير أسبوعي لطيف، وضبط المدد اليومية والخطة.
4. **ختمة العائلة / صدقة جارية:** `khatma_campaigns` داخل دائرة العائلة، يحجز كل فرد جزءًا. نص الإهداء خاص بالدائرة.
5. **تقرير للمعلم قابل للتصدير PDF/CSV** (بموافقة الولي).

### الخصوصية
- المعلم يرى فقط ما أُذن به. لا أسماء حقيقية للأطفال (كُنية مستعارة).
- لا لوحات صدارة. لا تفاعل بين أطفال من خارج الدائرة.
- سجل وصول (audit) لمن عرض بيانات الطفل.

```ts
// RPC: verify_hifz (SQL)
create or replace function verify_hifz(p_item uuid) returns void language plpgsql security definer as $$
begin
  if not exists (select 1 from hifz_items i join teacher_links t on t.child_id=i.child_id
                 where i.id=p_item and t.teacher_id=auth.uid() and t.approved_by_parent) then
    raise exception 'not allowed';
  end if;
  update hifz_items set teacher_verified_at = now() where id = p_item;
end $$;
```

### Prompt الصورة المرجعية — لوحة الحلقة
```
{STYLE}
Mobile and tablet dashboard mockup for a Quran circle: warm paper-and-lantern style, a row of empty rounded student cards each with an empty circular icon slot and a tiny glowing progress ring,
a side panel with empty list rows, a gold "verified" seal emblem (abstract geometric star, not text), and a family khatma board showing thirty small lantern tiles (some lit).
NO humans, NO faces, NO text, NO letters.
```

### القبول
اختبار RLS: معلم غير مرتبط لا يرى • الموافقة الأبوية إلزامية • التوثيق يظهر في القلعة (ختم) • إلغاء الربط يسحب الوصول فورًا.

---

# الباب 7 — التحصين بالأذكار والرقية الشرعية (B09–B10)

> **تذكير بالميثاق (1.1-د):** لا تمائم، لا تشخيص، لا ادعاء علاجي، لا تصوير للجن أو الشياطين، لا ترهيب، لا تجارة. المحتوى من الثابت الصحيح فقط، بمصدره، وبتحقق مراجِع. الاعتماد على الله وحده، والأخذ بالأسباب الشرعية والطبية معًا.

---

## B09 — «درع النور» · حصن الطفل والأسرة اليومي

### الفكرة
ترسيخ **محافظة يومية هادئة** على أذكار الصباح والمساء والنوم والدخول والخروج وغيرها، بأسلوب **«نبدأ يومنا بذكر الله فنكون في حفظه»**، لا بأسلوب الخوف. صورتها: **درع هندسي من نور** يكتمل حلقة حلقة خلال اليوم، فيرى الطفل أن لكل وقت ذكرًا.

### القائمة المرشّحة (على الوكيل التحقق منها من مرجع محقق قبل الإدخال)
> هذه إشارات للبحث، **لا مصدر**. اعتمد المرجع المحقق وسجّل رقم الحديث والدرجة. ما لم تتحقق منه لا تُدخله.
- آية الكرسي عند النوم، وخواتيم سورة البقرة (أحاديث في البخاري ومسلم).
- المعوذات (الإخلاص والفلق والناس) ثلاثًا صباحًا ومساءً، وعند النوم (أبو داود/الترمذي والبخاري — تحقق).
- «بسم الله الذي لا يضر مع اسمه شيء…» ثلاثًا صباحًا ومساءً (أبو داود/الترمذي — تحقق من الدرجة).
- «أعوذ بكلمات الله التامات من شر ما خلق» (مسلم — تحقق من سياقها: النزول في منزل/المساء).
- التسمية وذكر الله عند دخول البيت والطعام (مسلم).
- أذكار دخول الخلاء والخروج منه، والخروج من البيت، والركوب والسفر (من الأبواب المخرَّجة).
- فضل قراءة سورة البقرة في البيوت (مسلم) — تُعرض **كحديث معلومة** بمصدره، لا كوصفة علاجية.

### آلية الدرع
- **بوابات اليوم:** فجر/صباح، ظهيرة (اختياري)، مساء، نوم، دخول/خروج بيت، طعام، سفر. تظهر البوابة المناسبة **للوقت الحالي** بحسب الساعة (أو أوقات الصلاة المحسوبة B11 بإذن الموقع).
- **داخل كل بوابة:** استمع ← ردّد (بنص مضبوط) ← «أضئ الحلقة». الأعمار الصغيرة: ذكر مختار قصير مع صوت.
- **حلقة الدرع** تضيء عند الإتمام، ويكتمل الدرع آخر اليوم بتوهج هادئ. لا عقوبات إن فات يوم. «غدًا بداية نور جديدة».
- **قصص الحفظ:** بطاقات «لماذا نقول هذا؟» بشرح مبسط مراجَع ومصدره.
- **تعاون الأسرة:** ولي الأمر يفعّل «تذكير» اختياري بنص لطيف؛ لا ضغط على الطفل.
- **ممنوع:** رسم «الشرّ» أو «الأعداء» أو أي مخلوق مخيف. الدرع **مجرد**: دوائر ونجوم وخطوط ضوء.

### الكود المرجعي
```ts
// hisn/today.ts
export type Gate = 'morning'|'evening'|'sleep'|'home_enter'|'home_leave'|'meal'|'travel';
export function activeGates(d = new Date(), prayerTimes?: { fajr: Date; asr: Date; maghrib: Date; isha: Date }): Gate[] {
  const g: Gate[] = ['home_enter', 'home_leave', 'meal'];       // دائمة، تظهر عند الطلب
  const h = d.getHours();
  if (prayerTimes) {
    if (d >= prayerTimes.fajr && d < new Date(prayerTimes.fajr.getTime() + 4 * 36e5)) g.unshift('morning');
    if (d >= prayerTimes.asr) g.unshift('evening');
    if (d >= prayerTimes.isha) g.unshift('sleep');
  } else {
    if (h >= 4 && h < 10) g.unshift('morning'); if (h >= 15) g.unshift('evening'); if (h >= 20) g.unshift('sleep');
  }
  return g;
}
```
```tsx
// ShieldRing.tsx — حلقات الدرع
const rings: Gate[] = ['morning','evening','sleep','home_enter','home_leave'];
export function Shield({ done }: { done: Set<Gate> }) {
  return (
    <svg viewBox="0 0 300 300" role="img" aria-label="درع النور اليومي">
      {rings.map((g, i) => (
        <motion.circle key={g} cx="150" cy="150" r={40 + i * 22} fill="none" strokeWidth="6"
          stroke={done.has(g) ? 'var(--dawn-400)' : 'var(--night-700)'}
          strokeDasharray="8 6" animate={{ rotate: done.has(g) ? 360 : 0 }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '150px 150px', filter: done.has(g) ? 'drop-shadow(0 0 8px #ffab3d)' : 'none' }}/>
      ))}
      <polygon points={EIGHT_STAR_POINTS} fill="var(--pearl-50)" opacity={done.size/rings.length} />
    </svg>
  );
}
// عند الإتمام: upsert child_adhkar_log(child_id, day, category)
```

### Prompt الصورة المرجعية — الشاشة الرئيسية للدرع
```
{STYLE}
Mobile app screen mockup, calm and reassuring: concentric glowing geometric rings forming a luminous shield made of light (circles, eight-pointed stars, fine lines) in the center,
some rings fully golden-lit, others dim; around it five small round "gate" icons (sunrise, sunset, moon, house door, key — abstract icons) in a ring;
background soft dusk gradient with arched lanterns. Empty rounded panel at the bottom for a short remembrance card and a large round play button.
Absolutely NO humans, NO faces, NO monsters, NO scary or dark creatures, NO text, NO letters.
```

### معايير القبول
كل ذكر `verified` بمصدر ودرجة • لا تظهر بوابة لذكر غير متحقق • الدرع يتكامل مع سجل يومي محفوظ • لا ألفاظ ترهيب (اختبار نصي) • تعمل بلا موقع وبلا إنترنت (Offline) • لا مكافأة نقاط ضاغطة (شارات هادئة فقط).

---

## B10 — «ركن الوعي بالرقية الشرعية» (للكبار، معرفي وحمائي)

### الفكرة
حماية الناس من **جهتين:** (1) الجهل بالرقية الشرعية، (2) **الدجالين والمشعوذين** الذين يستغلون الخوف والمرض. الركن **تثقيفي**، لا علاجي ولا تشخيصي، موجّه للبالغين، ومفصول عن واجهة الأطفال.

### المحتوى (كله مراجَع من أهل العلم ومصدره ظاهر)
1. **ما الرقية الشرعية؟** شروطها كما قررها أهل العلم (من كلام الله وأسمائه وصفاته أو الأدعية المأثورة، بلسان مفهوم، مع الاعتقاد أن الشفاء بيد الله). مصدر الشروط يُسجَّل.
2. **الأذكار والرقى الثابتة** من الكتاب والسنة (نفس مرجع B09 + الرقى الثابتة بمواضعها)، بصيغها المضبوطة وأدلتها.
3. **ما لا يجوز:** التمائم والأحجبة والطلاسم، الاستعانة بالجن، سؤال الكهان والعرّافين، الذبح لغير الله… بأدلتها المختصرة.
4. **الصحة أولًا:** الأعراض البدنية والنفسية **تُعرض على طبيب مختص**؛ الجمع بين الأسباب الطبية والشرعية. أرقام ومصادر دعم نفسي رسمية حسب الدولة (من جدول `support_directory`، تحدّث دوريًا).
5. **«ميزان الاحتيال» (Red-Flags):** قائمة مراجَعة **للتحقق من الراقي المزعوم**: هل يطلب أغراضًا شخصية؟ هل يقرأ بألفاظ غير مفهومة؟ هل يدّعي معرفة الغيب؟ هل يخلو بامرأة؟ هل يبيع أحجبة/زيوتًا/مواد «مباركة» بأسعار؟ هل يطلب ذبحًا أو أفعالًا مخالفة؟ → إذا ظهر شيء: **توقّف واستشر أهل العلم الموثوقين**.
   - هذه **قائمة معرفية للمستخدم**، لا تتهم أحدًا بالاسم ولا تُصدر حكمًا على شخص.
6. **دليل الجهات الموثوقة** (`fatwa_directory`): جهات رسمية للفتوى والإرشاد حسب البلد.
7. **للوالدين:** كيف يرسّخون الطمأنينة عند الأطفال بالأذكار دون تخويف.

### ممنوعات صارمة في التنفيذ
- لا «اختبار أعراض» يخرج بنتيجة.
- لا نصائح علاجية.
- لا استقبال بيانات صحية أو عائلية شخصية.
- لا بحث حر يولّد نصائح؛ البحث الدلالي يرجّع **مقالات موثقة** فقط.
- أي تعديل على هذا الركن يمر بدور `scholar_admin`.

### الكود المرجعي
```tsx
// RuqyahAwareness.tsx — قائمة مراجعة معرفية (لا نتيجة تشخيصية)
type Flag = { id: string; text: string; why: string; source: string };
export function RedFlagChecklist({ flags }: { flags: Flag[] }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  return (
    <section aria-labelledby="rf">
      <h2 id="rf">قائمة تساعدك على الحذر من المشعوذين</h2>
      {flags.map(f => (
        <label key={f.id}>
          <input type="checkbox" onChange={e => setChecked(s => { const n = new Set(s); e.target.checked ? n.add(f.id) : n.delete(f.id); return n; })}/>
          {f.text}
          <details><summary>لماذا؟</summary>{f.why} <small>المصدر: {f.source}</small></details>
        </label>
      ))}
      {checked.size > 0 && <aside>إن وُجد شيء من ذلك فتوقّف، واسأل أهل العلم الموثوقين في بلدك. <a href="#directory">الجهات الموثوقة</a></aside>}
    </section>
  );
}
```
> لاحظ: الواجهة **لا تحسب نسبة ولا تحكم**؛ تنبّه فقط وتُحيل.

### Prompt الصورة المرجعية
```
{STYLE}
Mobile app screen mockup, serious but gentle adult knowledge section: parchment-and-lantern style, a large soft glowing open book emblem (abstract geometric book, no text),
beneath it a vertical list of empty checkbox rows with small shield-check icons, and an info card with a compass icon for "trusted directories". Muted indigo and gold palette, calm. NO humans, NO faces, NO monsters, NO text.
```

### معايير القبول
مراجعة علمية موثقة لكل مادة • اختبار نصي يمنع عبارات العلاج والتشخيص • فصل واضح عن واجهة الأطفال (بوابة ولي الأمر) • زر «الأذكار» يوجّه إلى B09 • روابط الجهات محدثة ومفحوصة (فحص روابط آلي).

---

# الباب 8 — فروع خدمة الناس في دينهم (B11–B19)

> **الهدف:** أدوات تفيد الناس يوميًا وتجعل التطبيق «مرجعهم الهادئ». **لا فتاوى مولّدة.** كل حكم/معلومة بمصدر ومذهب/جهة، وعند الخلاف تُعرض الأقوال المعتبرة.

---

## B11 — «مواقيت وقبلة» · دقة ومحلية

### ما يُنفّذ
- مواقيت الصلاة بحساب **محلي (Offline)** عبر مكتبة مفتوحة (مثل `adhan-js` — تحقق من الترخيص)، مع اختيار **طريقة الحساب** (رابطة العالم الإسلامي، أم القرى، الهيئة المصرية…) والمذهب لوقت العصر، وعرض ما اختير بشفافية.
- **الموقع** بإذن (Geolocation) أو يدويًا باختيار مدينة. لا نخزن الموقع الدقيق على الخادم؛ نخزن المدينة/الطريقة فقط إن أراد.
- **بوصلة القبلة:** حساب الاتجاه الكبير (Great-circle bearing) + قراءة اتجاه الجهاز (`DeviceOrientationEvent`) برسم بوصلة زخرفية. تنبيه معايرة وتحذير من تأثير المعادن.
- إشعارات الأذان **محلية بإذن** (Web Notifications / PWA)، وصوت أذان **مرخّص** أو تنبيه صامت.

```ts
import { Coordinates, CalculationMethod, PrayerTimes, Qibla } from 'adhan';
export function times(lat: number, lon: number, date = new Date(), method = 'UmmAlQura') {
  const p = (CalculationMethod as any)[method]();
  return new PrayerTimes(new Coordinates(lat, lon), date, p);
}
export const qiblaBearing = (lat: number, lon: number) => Qibla(new Coordinates(lat, lon)); // درجات من الشمال

// تدوير إبرة البوصلة
useEffect(() => {
  const h = (e: DeviceOrientationEvent) => {
    const heading = (e as any).webkitCompassHeading ?? (360 - (e.alpha ?? 0));
    setNeedle(qiblaBearing(lat, lon) - heading);
  };
  window.addEventListener('deviceorientationabsolute' as any, h, true);
  return () => window.removeEventListener('deviceorientationabsolute' as any, h, true);
}, [lat, lon]);
```
*(iOS يتطلب `DeviceOrientationEvent.requestPermission()` بتفاعل مستخدم.)*

### Prompt
```
{STYLE}
Mobile app screen mockup: an ornate circular compass with golden geometric rose, a glowing needle pointing toward an abstract cuboid sanctuary emblem on the rim (purely abstract, simple geometric cube icon),
below a row of five empty rounded prayer-time cards with small sun-phase icons (dawn, noon, afternoon, sunset, night), deep indigo and gold. NO humans, NO text.
```
**القبول:** تطابق المواقيت مع جدول مرجعي لمدينتين على الأقل لتاريخ محدد (اختبار وحدة بنتائج متوقعة موثقة) • القبلة تطابق مدينة معروفة • الإذن يُطلب عند الحاجة فقط.

---

## B12 — «طريق الصلاة» · تعلّم خطوة بخطوة (بلا تجسيد)

### الفكرة
تعليم الصلاة والوضوء **بالنص والصوت والرسوم المجردة** (بلا أشخاص). نستخدم **مسار ضوء على سجادة هندسية (منظر علوي)** يوضح الاتجاهات والانتقال بين الأركان بأسهم وهندسة، مع نص وصوت لكل خطوة.

### المحتوى
وضوء • أركان الصلاة وواجباتها وسننها • الأذكار فيها بنصوص مراجَعة • أخطاء شائعة • صلاة المسافر/المريض (محتوى مراجَع، يُشار فيه للجهة عند اختلاف). **حقل المذهب** `madhhab` لعرض الصيغ المعتمدة؛ الافتراضي «مشترك/بيّن الخلاف».
**تقدّم الطفل:** تتبع تعلّم («تعلمت الوضوء») وليس «صلاة اليوم أدّيتها؟» بصيغة محاسبة. إن أراد ولي الأمر تتبّعًا: خيار منفصل لطيف.

```tsx
const steps = await sb.from('service_content').select('*').eq('service','prayer_guide').eq('status','verified').order('sort_order');
// StepPlayer: نص + صوت + رسم مجرد (SVG) لكل خطوة، مع «التالي/السابق» ولوحة اختبار قصير بعد كل مرحلة
```

### Prompt
```
{STYLE}
Mobile app screen mockup: top-down abstract geometric prayer rug in teal and gold with a glowing path of light and small numbered stations marked by simple geometric symbols (circles, arrows),
no people, a step card at bottom with empty text bars and audio play button, soft dawn gradient background. NO humans, NO hands, NO body parts, NO text.
```
**القبول:** لا أي شكل بشري • كل خطوة بمصدر • الاختبارات القصيرة تعمل • خيار المذهب يغيّر الصيغ المتأثرة فعلًا.

---

## B13 — «رفيق الصيام والتقويم الهجري»

- تقويم هجري عبر `Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura')` مع **تنبيه** أن بدايات الأشهر قد تختلف بحسب الرؤية/الجهة، وخيار «اعتماد جهة بلدي» من جدول.
- أيام الصيام المسنونة (الاثنين والخميس، الأيام البيض، عرفة، عاشوراء، ست شوال…) من محتوى مراجَع بمصدره.
- **عدّاد رمضان والعيد** بصريًا (هلال يكبر).
- وضع **رمضان للأسرة:** مهام يومية خفيفة، ختمة، أذكار، حلويات «أعمال خير» بلا ضغط.

```ts
const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day:'numeric', month:'long', year:'numeric' }).format(new Date());
```
**Prompt:** `{STYLE}` + `Mobile app screen mockup: a large elegant crescent moon growing through phases across a night sky with a lantern string, a calendar grid made of geometric tiles with a few glowing tiles, empty text bars. NO humans, NO text.`
**القبول:** تواريخ هجرية تُطابق مرجعًا لتاريخين • تنبيه الاختلاف ظاهر.

---

## B14 — «ميزان الزكاة» · معين حسابي لا فتوى

- حاسبة تعتمد **مدخلات المستخدم** (نقد، ذهب، فضة، عروض تجارة، ديون…) وسعر الذهب/الفضة **يدخله المستخدم أو يُجلب من مصدر موثق قابل للضبط** مع عرض التاريخ والمصدر.
- يعرض **النصاب وطريقة الحساب** بوضوح وبحسب **الجهة/المذهب المختار**، ويقول صراحة: «هذه أداة حسابية، وللحالات الخاصة اسأل جهة الفتوى». رابط للدليل `fatwa_directory`.
- لا تخزين للأرقام المالية على الخادم افتراضيًا (محلي فقط).

```ts
export function zakatCash({ cash, gold24gGrams, goldPricePerGram, nisabGoldGrams = 85, rate = 0.025 }:{...}) {
  const nisab = nisabGoldGrams * goldPricePerGram;     // القيمة الافتراضية قابلة للتعديل ومصدرها يظهر للمستخدم
  const total = cash + gold24gGrams * goldPricePerGram;
  return { total, nisab, due: total >= nisab ? total * rate : 0 };
}
```
> **تحقق:** مقدار النصاب والاختلافات (ذهب/فضة) **من مصدر شرعي مراجَع**، ولا تعتمد رقم الكود أعلاه كحكم.

**Prompt:** `{STYLE}` + `Mobile app screen mockup: an ornate golden balance scale made of geometric shapes, small coins as glowing circles, empty input field bars and a result card with an empty bar, warm cream and indigo palette. NO humans, NO text.`
**القبول:** اختبارات وحدة بسيناريوهات معروفة • عرض المصدر والافتراضات • لا إرسال بيانات مالية للخادم.

---

## B15 — «مكتبة الموثوق» ودليل أهل العلم

- **مكتبة مواد مراجَعة** (مقالات قصيرة، بطاقات، أسئلة شائعة) مصنّفة بالعقيدة المبسطة، الفقه، الأخلاق، السيرة…
- **بحث دلالي** عبر Embeddings يعيد **مواد موثقة** (لا إجابات مولّدة).
- **دليل الجهات** (`fatwa_directory`) بحسب البلد، يُفحص رابطه آليًا أسبوعيًا (Job).
- زر «لم تجد جوابك؟ اسأل جهة موثوقة» يفتح الدليل.

```ts
async function searchLibrary(q: string) {
  const v = await embedQuery(q);                                  // Edge Function تحوّل النص لمتجه
  const { data } = await sb.rpc('match_service_content', { q: v, k: 8 });
  return data;                                                     // تُعرض كما هي مع مصدرها
}
```
**Prompt:** `{STYLE}` + `Mobile app screen mockup: a grand ornate library arch with shelves of abstract glowing books (no titles), a floating search bar with an empty slot, result cards as empty rounded rectangles with tiny seals. NO humans, NO text.`
**القبول:** لا نتيجة بلا مصدر • حالة «لا نتائج» لطيفة • فحص روابط الدليل ناجح.

---

## B16 — «مصباح الليل» · نوم وسكينة

- جلسة نوم: تلاوة هادئة + **أذكار النوم المتحقق منها** (B09) بتسلسل متدرج، تخفت الشاشة والصوت تلقائيًا (Fade-out بـ GainNode) ثم يتوقف عند المؤقت.
- واجهة داكنة جدًا بألوان دافئة، **لا ضوء أزرق** ساطع. وضع Wake Lock اختياري (`navigator.wakeLock`).
- لوحة سماء تغيب فيها النجوم تدريجيًا.

```ts
export function fadeAndStop(gain: GainNode, ctx: AudioContext, audio: HTMLAudioElement, seconds = 20) {
  gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  setTimeout(() => audio.pause(), seconds * 1000);
}
```
**Prompt:** `{STYLE}` + `Mobile app screen mockup, very dark and soothing: a tiny warm lantern glowing in a vast dim indigo sky with faint stars fading, a crescent moon, minimal UI with an empty circular timer ring and a large soft play button. NO humans, NO text.`
**القبول:** الـ Fade يعمل • المؤقت يوقف الصوت فعليًا • الشاشة لا تنطفئ إن اختار ذلك.

---

## B17 — «مصحف للجميع» · إتاحة وكرامة

- **وضع صوتي بالكامل** للمكفوفين وضعاف البصر وكبار السن: تنقل بالأوامر الأساسية + إيماءات + تغذية راجعة (Haptics).
- **خطوط كبيرة** وتباين عالٍ ووضع عسر القراءة (مسافات أكبر) **دون تغيير النص**.
- دعم قارئات الشاشة: `aria-label` عربية، ترتيب تركيز منطقي، إعلان تقدّم الآية.
- **تحكم بالكيبورد والتبديل (Switch Access)**.
- ترجمة واجهة (i18n) إلى لغات المسلمين الشائعة بنصوص مراجَعة، مع بقاء النص القرآني عربيًا.

```ts
const prefs = { fontScale: 1.4, highContrast: true, audioFirst: true, haptics: true };
document.documentElement.style.setProperty('--font-scale', String(prefs.fontScale));
navigator.vibrate?.(30); // تأكيد خفيف
```
**Prompt:** `{STYLE}` + `Mobile app screen mockup with very high contrast: huge rounded buttons (play, previous, next, repeat) as icon-only large circles, a big empty ayah panel with generous spacing, gold on deep indigo, no clutter. NO humans, NO text.`
**القبول:** اجتياز axe بلا أخطاء حرجة • اختبار قارئ شاشة يدوي موثق • خيارات الخطوط تُحفظ.

---

## B18 — «بداية الطريق» · للمسلم الجديد وللأسر المبتدئة

- مسار لطيف تدريجي: معنى الشهادتين (محتوى مراجَع) ← الطهارة ← الصلاة ← الحروف العربية ← أقصر السور ← الأذكار ← أخلاق المسلم. كل مرحلة قصيرة مع اختبار لطيف.
- **قاموس مصطلحات إسلامية** مبسّط (بحث + صوت).
- ترجمة واجهة متعددة اللغات **من مصادر موثقة** مع تنبيه أن الترجمة معينة على الفهم.
- «سؤال أسرة»: أسئلة شائعة بإجابات مراجَعة وروابط للجهات.

**Prompt:** `{STYLE}` + `Mobile app screen mockup: a winding luminous path made of lantern-lit stepping stones through a gentle garden toward a distant dome at dawn, milestones as glowing circles with simple icons, empty text bars. NO humans, NO text.`
**القبول:** المسار يُحفظ تقدمه • كل مرحلة بمصدر • الترجمات بحالة `verified`.

---

## B19 (إضافي) — «بطاقات النور» · مشاركة جميلة وصحيحة

- يولّد المستخدم **بطاقة آية/ذكر** بخلفيات هندسية أصلية، **والنص كما في المصدر بلا أي تعديل**، **مع سطر المصدر** (اسم السورة ورقم الآية) إلزاميًا.
- تصدير PNG عبر Canvas (`toBlob`) ومشاركة عبر `navigator.share` عند الدعم.
- **ممنوع:** إضافة نص فوق/داخل الآية، قصّ الآية، دمجها بصور أشخاص، أو الخلفيات المشتتة (تُراجع جودة التباين).

```ts
async function renderCard(ayahText: string, ref: string, bg: HTMLImageElement) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d')!;
  g.drawImage(bg, 0, 0, c.width, c.height);
  g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#fff9ee'; g.font = '56px "Amiri Quran"';
  wrapText(g, ayahText, 540, 520, 900, 110);        // التفاف دون تعديل النص
  g.font = '34px Cairo'; g.fillText(ref, 540, 1240);   // مثال المرجع: «سورة X — آية N» من البيانات
  return new Promise<Blob>(r => c.toBlob(b => r(b!), 'image/png'));
}
```
**Prompt للخلفيات (أصول):** `Seamless elegant Islamic geometric background, deep indigo and gold, subtle, low-contrast so overlaid white text stays readable, vertical 4:5. NO humans, NO text, NO letters, NO calligraphy.`
**القبول:** مطابقة نص البطاقة للمصدر (اختبار) • السطر المرجعي موجود دائمًا • الخط لا يقص التشكيل.

---

# الباب 9 — سير عمل الصور المرجعية (Image-Reference Loop)

## 9.1 المبدأ
لكل فرع «**صورة مرجعية**» يولّدها الوكيل، ثم **يبني الواجهة لتطابقها**، ثم **يقارنها لقطة بلقطة** ويكرر حتى التطابق المقبول. الصورة تحدد: التركيب، الألوان، الإضاءة، الزخارف، الإحساس.

### `{STYLE}` — الكتلة الأسلوبية المشتركة (تُلصق في كل Prompt)
```
Premium polished flat-vector storybook UI illustration with soft glow, cinematic yet calm and serene mood for a children's Islamic learning app.
Palette: night indigo (#070b1f, #0b1230, #121c45), dawn gold (#ffab3d, #ffc46b, #ffd9a0), teal accent (#3fd1c4, #14968c), pearl (#fff9ee).
Motifs: eight-pointed Islamic stars, arabesque lattices, arches, domes, lanterns, palms, crescent moon, light particles. Rounded generous shapes, depth with layered parallax.
Strictly: NO humans, NO faces, NO body parts, NO depictions of prophets/companions/angels/jinn/devils, NO monsters, NO text or letters (leave empty text placeholders), NO logos, NO watermark.
```
**Negative مشترك:** `people, human figures, faces, hands, silhouettes of people, monsters, demons, scary creatures, blood, weapons, text, letters, calligraphy, watermark, logo, clutter, harsh red, low contrast`.

## 9.2 الخطوات
```
1) ولّد 3 خيارات لكل Prompt (أو أكثر)، اختر الأقرب للهوية والأوضح تركيبًا.
2) احفظ: docs/design-refs/<branch>-<screen>.png (≥1080×2340 للهاتف) + prompt.txt بجانبه + اسم النموذج/الأداة.
3) استخرج لوحة الألوان والتدرجات من المرجع (مثلًا بـ node-vibrant) وحدّث Design Tokens إن لزم.
4) افصل عناصر المرجع إلى أصول SVG/CSS:
   • الزخارف والخلفيات: ابنِها بـ SVG برمجيًا (لا تضع الصورة المولّدة نفسها خلفية للتطبيق إلا لخلفيات ثانوية خفيفة بصيغة WebP مضغوطة ومرخّصة).
   • النصوص: عربية حقيقية بالكود (RTL)، لا من الصورة.
5) نفّذ الشاشة بالمكونات. لقطة Playwright بنفس الأبعاد.
6) قارن بصريًا (9.3). كرر حتى يتحقق الحد المقبول.
7) سجّل في docs/design-refs/INDEX.md: الفرع، المرجع، اللقطة النهائية، نسبة الاختلاف، ملاحظات الانحرافات المقصودة.
```
### إن لم تتوفر أداة توليد صور لدى الوكيل
لا يتوقف: يبني **Mock بصريًا** بـ HTML/SVG/CSS (Storybook أو صفحة معاينة) يلتزم بكتلة `{STYLE}`، ويحفظ لقطته كمرجع بديل، ويسجّل في التقرير أن المرجع **مبني بالكود** لا مولّدًا.

## 9.3 المقارنة البصرية الآلية

```ts
// scripts/visual-diff.ts
import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch'; import { PNG } from 'pngjs'; import fs from 'node:fs';

const [,, route, refPath, outPath] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar' });
await page.goto(`http://localhost:3000${route}`, { waitUntil: 'networkidle' });
await page.emulateMedia({ reducedMotion: 'reduce' });                   // لقطة مستقرة
await page.screenshot({ path: outPath, fullPage: false });

const a = PNG.sync.read(fs.readFileSync(refPath)), b = PNG.sync.read(fs.readFileSync(outPath));
// ⚠ الأحجام يجب أن تتساوى؛ غيّر حجم المرجع قبلها (sharp) إلى نفس الأبعاد.
const diff = new PNG({ width: a.width, height: a.height });
const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.35 });
fs.writeFileSync(outPath.replace('.png', '.diff.png'), PNG.sync.write(diff));
console.log('diff%', (n / (a.width * a.height) * 100).toFixed(2));
```
> **تنبيه واقعي:** الصور المولّدة لن تتطابق بكسل ببكسل. استخدم النسبة كمؤشر **(الهدف: التركيب واللون والمزاج)**، ولا تلاحق صفرًا. أضف **مراجعة بصرية بشرية/لقطتين جنبًا إلى جنب** وسجّل الحكم «مطابق في التركيب/اللون/الجو» أو الانحرافات.

## 9.4 جدول المراجع الإلزامي

| المعرّف | الشاشة | الملف |
|---|---|---|
| SPLASH | شاشة الافتتاح | `splash-ref.png` |
| LOAD-* | 9 مشاهد تحميل | `loader-<world>.png` |
| B01 | المحراب الرئيسي | `b01-home.png` |
| B02 | قلعة سورة + مدينة القلاع | `b02-fortress.png`, `b02-city.png` |
| B03 | نهر التكرار | `b03-river.png` |
| B04 | أطلس المتشابهات + مقارنة | `b04-atlas.png`, `b04-compare.png` |
| B05 | معمل التجويد | `b05-lab.png` |
| B06 | خريطة المعنى | `b06-meaning.png` |
| B07 | فلك الختمة | `b07-orbit.png` |
| B08 | لوحة المعلم + العائلة | `b08-circle.png` |
| B09 | درع النور | `b09-shield.png` |
| B10 | ركن الوعي | `b10-awareness.png` |
| B11–B19 | الخدمات | `b11…b19.png` |

---

# الباب 10 — بروتوكول الجودة والتحقق (Verification & Playability Audit)

## 10.1 بوابات التحقق الآلية
`tsc` • `eslint` • وحدات (الجدولة، القلعة، الإخفاء، الأذكار، الزكاة، المواقيت) • تكامل (Supabase محلي/اختبار) • E2E (Playwright) • Build إنتاجي • فحص تسرب الأسرار في الحزمة • فحص روابط الدليل • فحص axe • Lighthouse.

## 10.2 اختبارات خاصة بالقسم (قائمة إلزامية)
| الاختبار | الوصف |
|---|---|
| `quran.integrity` | بصمة النص = المصدر، أعداد الآيات والسور صحيحة |
| `quran.render` | آيات تتسلسل بلا فقد في التشكيل (مقارنة مع النص) |
| `hifz.scheduler` | q<3 يعيد للتعلم، q≥3 يطيل الفاصل، حدود ease |
| `hifz.session` | الجلسة تحترم السعة العمرية ولا تكرر |
| `fortress.decay` | الشقوق تزداد بالإهمال وتنقص بالمراجعة (زمن مزيّف) |
| `mutashabihat.options` | خيارات اللعبة من مجموعتها فقط |
| `adhkar.verified_only` | لا ذكر بلا `source_ref` ولا غير verified |
| `banned_claims` | لا عبارات علاج/تشخيص/ترهيب |
| `no_figures` | لا أصل بوسم بشري؛ مراجعة بصرية موثقة |
| `rls.*` | والد/طفل/معلم/غريب (مصفوفة كاملة) |
| `privacy.audio` | تسجيل محلي: صفر طلبات شبكة تحمل صوتًا |
| `offline.sync` | عمل دون شبكة ثم مزامنة بلا فقد/تكرار |
| `prayer.times` | مطابقة مرجعية لمدينتين |
| `zakat.calc` | سيناريوهات معروفة |
| `cards.text_exact` | نص بطاقة النور = المصدر + سطر المرجع |
| `embeddings.relevance` | 10 استعلامات اختبارية تُرجع نتائج منطقية (يوثق يدويًا) |

## 10.3 ميزانية الأداء
LCP < 2.5s على هاتف متوسط (محاكاة 4G) • حزمة كل عالم (Lazy) < ~250KB gzip قدر الإمكان • 60fps في الحركات الأساسية • صوت يبدأ < 500ms بعد اللمس • الصور WebP/SVG • لا تحميل مسبق لما لا يُستخدم.

## 10.4 الشاشات
هاتف (360×640، 390×844) • تابلت (768×1024، 1024×768) • مكتبي. RTL، تشكيل غير مقصوص، تباين، لمس ≥ 48px.

## 10.5 الأدلة
Screenshots لكل فرع (هاتف + تابلت) + لقطة المقارنة المرجعية • تقارير الاختبارات • تقرير Ingestion بالأعداد • سجل مراجعة العلماء/المراجعين • جدول الأصول والتراخيص.

## 10.6 قواعد الإعلان
لا تعلن نجاحًا بلا دليل. اذكر ما **لم** يُختبر. لا تعلن أن نصًا شرعيًا «موثق» قبل نجاح المطابقة وسجل المراجعة.

---

# الباب 11 — خطة التنفيذ المرحلية والتقرير النهائي

## 11.1 الدفعات (Commits مقترحة)
```
C01 baseline + audit report (splash/loaders/old state)
C02 charter tests + content_registry + roles
C03 migrations: quran/hifz/adhkar/services (+RLS+tests)
C04 ingest: quran + integrity tests
C05 ingest: recitations/segments/tajweed/tafsir/mutashabihat (المرخّص فقط)
C06 design tokens + shared components (LightMeter, curtain, audio)
C07 splash redesign + visual ref
C08 loaders per world + visual refs
C09 B01 + B02 + B03
C10 B04 + B05 + B06
C11 B07 + B08
C12 ingest: adhkar + B09 + B10 (بعد مراجعة المحتوى)
C13 B11–B14 services
C14 B15–B19 services
C15 embeddings + semantic search + offline pack
C16 verification audit + evidence + docs
```
بعد كل دفعة: اختبارات الدفعة + لقطات + Push. الدمج في `main` وفق مسار المشروع.

## 11.2 العوائق المتوقعة وطريقة التعامل
| العائق | التصرف |
|---|---|
| لا ترخيص واضح لتلاوة/خط/أصل | لا تستخدمه، وثّق، بدّل ببديل مرخّص |
| لا مصدر محقق لذكر/دعاء | لا يُدخل؛ يُسجل `source_required` |
| تعذر توليد الصور | Mock بالكود + سجّل ذلك |
| مفتاح خدمة غير متاح | اعزل التكامل، أكمل الباقي، سجّل اسم المفتاح فقط |
| غياب بيانات توقيت الكلمات | استخدم تتبع الآية فقط، ولا تفبرك توقيتًا |
| عدم وجود مجموعة متشابهات مرخّصة | كشف آلي + مراجعة، ولا يُعرض غير المراجَع |

## 11.3 التقرير النهائي (إضافي للتقرير الرئيسي)
1. **نتيجة فحص الـ Splash والـ Loaders قبل/بعد** (لقطات).
2. **جدول الفروع B01–B19:** منفَّذ/جزئي/معلّق + دليل + مرجع بصري + نسبة التطابق.
3. **البيانات:** أعداد الآيات/الكلمات/التلاوات/الأذكار/المتشابهات/التفاسير/المواد + حالة كل منها + نتائج مطابقة النص.
4. **Embeddings:** العدد، النموذج، البعد، ونتائج اختبارات الصلة.
5. **التدقيق الشرعي:** نتيجة `no_figures` و`banned_claims` و`adhkar.verified_only`، وقائمة ما أُجّل لعدم التحقق.
6. **الخصوصية والأمان:** نتائج RLS، فحص الشبكة للصوت، فحص الأسرار.
7. **الأداء والوصول:** أرقام Lighthouse وaxe.
8. **Git Proof:** SHA، Push، PR، CI، `origin/main`.
9. **العوائق الحقيقية** فقط.

---

## الأمر الختامي للوكيل
1. افحص، ثم احفظ Baseline.
2. طبّق الميثاق الشرعي قبل أي ميزة.
3. ابنِ البيانات والتحقق قبل الواجهات.
4. ولّد المراجع البصرية، وابنِ لتطابقها، وقارن.
5. نفّذ الفروع بالترتيب، واختبر كلًّا فعليًا.
6. أعد صنع الـ Splash وصفحات التحميل بالتصاميم أعلاه.
7. احفظ على Git وتحقق.
8. سلّم تقريرًا صادقًا بالأدلة.

**لا تعلن نجاح ما لم تختبره. لا تُدخل نصًا دينيًا لم تتحقق من مصدره. لا تجسّد. لا تُرهِب. لا تتاجر بالدين. لا تُضيّع عملًا سابقًا.**

بارك الله في هذا العمل، وجعله خالصًا لوجهه ونافعًا لعباده.
