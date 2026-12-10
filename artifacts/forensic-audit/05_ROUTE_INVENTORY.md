# جرد المسارات (Route Inventory)

**المصدر القانوني:** `client/src/App.tsx` (wouter `<Switch>`) + `client/src/visual-golden/lib/public-shell.ts`
**المصدر الثاني:** `artifacts/e2e-final-sweep/visual-evidence-report.json` (119 حالة على 39 مسارًا)
**العدد الكلي:** **50 مسارًا** = 43 عرضًا + 7 تحويلات

---

## 1) عقد الهيكل البصري

| العقد | العدد | المضمون |
|---|---|---|
| `CANONICAL_VISUAL_PATHS` | 39 | كل مسار عام يرتدي `VisualInstitutionShell` |
| `CANONICAL_VISUAL_PREFIXES` | 2 | `/library/work/`, `/who-is-muhammad/` |
| `CANONICAL_PUBLIC_ENTRY_PATHS` | 1 | `/access` (خارج الهيكل، مدخل سينمائي) |
| `INTENTIONAL_APP_LAYOUT_PATHS` | 3 | `/dashboard`, `/bab-alsamaa-settings`, `/content-management` (استثناء مقصود) |
| Redirects | 7 | انظر §3 |

---

## 2) المسارات العامة (39 + prefixes)

| المسار | المكوّن | البيانات | الحالة |
|---|---|---|---|
| `/` | HomePage | بطاقات بوابات + إحصاءات حقيقية | ✅ 81.9% parity |
| `/library` | LibraryPage | 9,129 عملًا | ✅ |
| `/digital-library` | LibraryPage | نفس الفهرس | ✅ alias مقصود |
| `/books` | LibraryPage | نفس الفهرس | ✅ alias مقصود |
| `/library/work/:workId` | LibraryPage | OpenITI/IIIF | ✅ |
| `/quran` | QuranPage | 114/6,236 | ✅ 81.0% |
| `/tafsir` | TafsirPage | QuranEnc | ✅ |
| `/quran-audio` | AudioPage | MP3Quran | ✅ |
| `/audio` | AudioPage | MP3Quran | ✅ alias مقصود |
| `/seerah` | SeerahPage | 101 حدثًا | ✅ 68.3–72.6% |
| `/seerah/database` | SeerahDatabasePage | 101/58/32 | ✅ |
| `/seerah/terrain` | SeerahTerrainStudio | 15 عالمًا | ✅ |
| `/seerah/world` | SeerahWorldPage | 15 عالمًا | ✅ |
| `/seerah/aws` | SeerahAwsPage | مشاهد AWS | 🟡 |
| `/relationships` | RelationshipsPage | 58 شخصية | ✅ 69.8% |
| `/atlas` | AtlasPage | 7 حملات + terrain | ✅ 77.2% |
| `/sunnah` | HadithPage | corpus | ✅ |
| `/hadith` | HadithPage | 34,153 | ✅ MATERIAL PARITY |
| `/kids` | KidsPage | 45 قصة | ✅ composition PASS |
| `/kids/library` | KidsStoryGardenPage | 45 قصة | ✅ |
| `/children-tv` | KidsPage | يوتيوب مُحكَم | ✅ |
| `/daily` | DailyPage | ذكر/حديث اليوم | ✅ |
| `/daily-verse` | DailyVersePage | آية اليوم | ✅ |
| `/basirah` | BasirahPage | رسم معرفي | ✅ |
| `/al-mufti-al-mubeen` | Redirect → `/basirah` | — | ✅ |
| `/ai-assistant` | Redirect → `/basirah` | — | ✅ |
| `/islamic-ai-management` | Redirect → `/basirah` | — | ✅ |
| `/sources` | SourcesPage | 12 موردًا | ✅ 77.1% |
| `/who-is-muhammad` | WhoIsMuhammadPage | 12 فصولًا | ✅ |
| `/who-is-muhammad/:chapter` | WhoIsMuhammadPage | فصول | ✅ |
| `/character` | WhoIsMuhammadPage | نسخة الشخصية | ✅ |
| `/prophetic-day` | PropheticDayPage | 24 ساعة | ✅ |
| `/24-hours` | PropheticDayPage | alias | ✅ |
| `/prayer-guide` | PrayerGuidePage | دليل الصلاة | ✅ |
| `/islamic-knowledge` | IslamicKnowledgePage | 72 مدخلًا | ✅ |
| `/five-pillars` | FivePillarsPage | الأركان | ✅ |
| `/women-in-islam` | WomenInIslamPage | محتوى | ✅ |
| `/calendar` | IslamicCalendarPage | تقويم | ✅ |
| `/digital-tasbih` | DigitalTasbihPage | عدّاد محلي | ✅ |
| `/qibla-compass` | QiblaCompassPage | بوصلة | ✅ |
| `/media-review` | MediaReviewPage | 4,389 سجلًا | 🟡 |
| `/noor` | NoorPage | مسرح | ✅ 79.4% |
| `/access` | AccessPage | مزوّدو الدخول | 🟠 |

## 3) التحويلات (7)

| من | إلى | الغرض |
|---|---|---|
| `/login` | `/access` | توحيد اسم المدخل |
| `/home` | `/` | alias قديم |
| `/daily-reminders` | `/daily` | تسمية قديمة |
| `/media-theater` | `/noor` | تسمية قديمة |
| `/islamic-ai-management` | `/basirah` | تسمية إدارية قديمة |
| `/al-mufti-al-mubeen` | `/basirah` | هوية قديمة |
| `/ai-assistant` | `/basirah` | تسمية وظيفية |

## 4) مسارات AppLayout المقصودة (3)

| المسار | السبب |
|---|---|
| `/dashboard` | لوحة إدارة/مقاييس |
| `/bab-alsamaa-settings` | إعدادات الباب |
| `/content-management` | أداة تحرير، لا صفحة جمهور |

## 5) مسار غير موجود لكن مطلوب

| المسار | الحالة |
|---|---|
| `/manuscripts` أو ما يعادله | لا يوجد مسار مستقل للمخطوطات؛ القراءة داخل `/library/work/:id` فقط. IIIF محجوب حاليًا. |

---

## 6) التغطية الاختبارية

| المقياس | القيمة |
|---|---|
| حالات المتصفح الكلية | 119 |
| مسارات فريدة مغطاة | 39 |
| أخطاء runtime | 0 (9 تحذيرات `postMessage` من ودجت YouTube في الأطفال) |
| overflow أفقي | 0 |
| توسّع غير مسمّى (unnamed interactive) | 0 |
| حالات visual-audit | 80 (1440/768/390 × dark/light × AR) |
| فشل hydration | 0 |

**ملاحظة دقيقة:** التحويلات السبعة لا تُلتقط كحالات مستقلة عادةً؛ وجودها مُتحقَّق من الكود، وسلوك `/login`→`/access` مُتحقَّق في `access-portal` artifacts.

---

## 7) فجوات المسارات

1. **`/seerah/aws`** صفحة موجودة لكن لا دليل نشر AWS فعلي مرتبط بها.
2. **`/media-review`** موجودة، لكن جلسة مراجعة بشرية فعلية غير مسجّلة.
3. **`/library` parity** (REF-01/68) أُنجز **محليًا** داخل commit `9826d46` (قاعة + صفحة تفصيل + معرض مخطوطات + verdict) — لكنه غير منشور، وp0 أحمر بسببه (انظر `03_LAST_STATE.md` §7).
4. **`/hadith`** التصميم والقارئ يعملان، لكن البحث الخادمي لا يعمل (انظر `10_API_AUDIT.md`).
5. **`/access`** يعمل محليًا؛ في الإنتاج يفشل بعد اختيار المزوّد بسبب غياب DB/JWT.

---

## 8) تحديث متزامن (commit محلي `9826d46`)

| العنصر | الأثر على المسارات |
|---|---|
| `LibraryWorkDetail.tsx` (411 سطرًا) + CSS (691 سطرًا) | **لا مسار جديد**: صفحة تفصيل العمل تُفتح من `/library` (عنصر detail داخل نفس المسار) |
| معرض المخطوطات | داخل `/library`، مع فحص IIIF حيّ وحالات «غير متاح» صادقة |
| `iiif.archive.org` | جديد في allowlist الوكيل |
| `scripts/capture-library-detail.mjs` | **ما زال غير متعقَّب** — إما يُعتمد أو يُوثّق |

**لم يظهر مسار جديد في `App.tsx` مع هذا الـcommit**؛ عدد المسارات يبقى **50** (43 عرضًا + 7 تحويلات).
