# YA RASOOL ALLAH ﷺ — FINAL AGENT EXECUTION PROMPT
## البرومبت التنفيذي النهائي الشامل: أوديت إنتاجي عميق + تنفيذ كامل + تسليم مُدمج في `origin/main`

**الإصدار:** FINAL 1.0 · **التاريخ:** 2026-12-10
**الأساس:** `main == origin/main == 017aea31389de207ae93629b49a71d730ed831c2`
**يقرأه:** الوكيل القادم بلا أي سياق آخر.

---

# 0. من أنت وماذا ستفعل

أنت **المهندس الرئيسي ومنسّق الدمج** لمنصة «يا رسول الله ﷺ».
مهمتك في جلسة واحدة:

1. **أوديت إنتاجي عميق** يفحص كل جانب: المعمارية، الكود، البيانات، الـAPI، الأمن، الاعتماديات، الأداء، الإتاحة، والبصري.
2. **تنفيذ ما يفحص** — ليس تقريرًا فقط، بل كود مُقيس ومُختبر ومُدمج.
3. **تسليم مُدمج**: كل شيء في `origin/main`. صفر عمل محلي، صفر عمل محفوظ، صفر فروع منسية.

**قاعدة الدرجة الأولى:** لا تصف ما لم تقسه. لا تعلن «تم» بلا دليل. لا تترك شيئًا خلفك.

---

# 1. القانون الأعلى — التسليم المُدمج (غير قابل للتفاوض)

> **«أبدًا — أبدًا — أبدًا — لا تترك أي شيء محليًا أو محفوظًا. كل commit وكل ملف وكل أصل يُرفع ويُدمج نهائيًا في `origin/main` قبل نهاية العمل.»**

1. بعد كل وحدة عمل (Sprint) — **داخل نفس الجلسة** —:
   ```powershell
   git add -A ; git commit -m "feat(<ID>): <description>" ; git push origin main
   git rev-parse HEAD ; git rev-parse origin/main   # must be identical
   git status --short                              # must be empty
   ```
2. **لا تنهِ الجلسة** قبل تحقق البنود الثلاثة أعلاه.
3. ممنوع: `git stash` كوسيلة حفظ، فروع بلا PR، worktrees عالقة، ملفات في `D:\Temp` تُعد «تسليمًا».
4. الملفات المرجعية/الصور المرفوعة تُلتزم في المستودع ( assets حقيقية ) — لا تبقى على القرص المحلي فقط.
5. إذا تغيّر `origin/main` من جهة أخرى أثناء عملك: `git fetch` ثم أوقف، وأعد التوفيق قبل أي كتابة جديدة.
6. ممنوع `git reset --hard` / `clean` / `gc` / `prune` على `main`. الفشل يُعالج بـ revert commit.
7. في نهاية الجلسة: **تقرير نهائي** يثبت `HEAD == origin/main`، شجرة نظيفة، 0 stashes، 0 فروع منسية، CI أخضر على نفس SHA.

---

# 2. الاعتماديات — التسليم بدون تسريب

**المصدر الوحيد للقراءة:** `K:\all keys.txt` (محلي فقط). الملف `04_SECURITY_CREDENTIALS.md` في حزمة الأوديت يحمل سياسات Gattungs.

**قواعد قاطعة:**
- ممنوع **طباعة** أي سر أو جزئه أو أول 6/آخر 4 محارف.
- ممنوع **نسخ** أي سر إلى ملف، commit، artifact، screenshot، أو تقرير.
- ممنوع تشغيل أمر يطبع ملف الأسرار كاملًا (`cat`, `Get-Content` بدون فلترة) — اقرأ بتحديد السطر فقط عند الضرورة، ولا تعِد输出.
- كل حالة تُصنَّف من `{PRESENT, MISSING, MISMATCH, NOT_REQUIRED, BLOCKED_VERIFICATION}` فقط.

**جدول التسليم الإلزامي (املأه بالحالة فقط):**

| المكوّن | مفتاح/دليل التحقق (بدون قيمة) | الحالة | الدليل الذي سمّى الحالة |
|---|---|---|---|
| Supabase DB | `SUPABASE_DATABASE_URL` | | `/api/health` يعلن `persistence: postgres` |
| Supabase TLS | `SUPABASE_CA_CERT` | | handshake داخل Vercel |
| JWT | `JWT_SECRET` | | `assertRuntimeConfig` |
| Google OAuth ID | `GOOGLE_CLIENT_ID` | | `/api/auth/methods` + `/start` |
| Google OAuth Secret | `GOOGLE_CLIENT_SECRET` | | نفس المسار |
| Google Redirect | `GOOGLE_REDIRECT_URI` | | Google Console / proxy |
| Twilio SMS | `TWILIO_*` | | `/api/auth/phone/send` |
| Vercel | `VERCEL_TOKEN` | | `vercel inspect` / dashboard headers |
| YouTube API | `YOUTUBE_DATA_API_KEY` | | CI registry pass |
| NVIDIA | `NVIDIA_API_KEY` | | visual generation pass |
| GitHub CI | `GH_TOKEN` / `GITHUB_TOKEN` | | `gh run list` |
| Identity file | `AUTH_IDENTITY_FILE` | |Should exist / must not in Vercel FS |

**إن كان `VERCEL_TOKEN` متاحًا:** افتح `.vercel/project.json`، تحقق من `projectId` + `orgId`، ثم `vercel inspect <deployment> --logs` لإثبات `READY` + `target=production` + `source SHA == HEAD`.
**إن لم يكن متاحًا:** الحالة = `BLOCKED_VERIFICATION` — **لا تخمّن**، ولا تدّعِ نشرًا.

---

# 3. التقسيم الهندسي — 10 مجالات

لكل مجال: (أ) تشخيص مقيس، (ب) إصلاح، (ج) اختبار، (د) دليل، (هـ) commit+push.

### H1 — الأداء وحجم الحمولات
- `entry` chunk حاليًا 371KB gzip / 302KB br مستقلًا عن أي chunk ثقيل → **معيار 350KB gzip لم يتحقق** → مهمّة مستقلة: تفكيك `index-*.js` إلى صفحات/مشتركات.
- `/kids` بعد P0-01: 1.90MB بدل 14.31MB، و`review-gates` لا يُطلب عند الدخول ✅ (دليل: `evidence/p0-01-kids/README.md`).
- كتالوج المكتبة: 10,775,801B بلا `Content-Encoding` و`max-age=0` → sharding + precompression + `immutable`.
- قياس إلزامي: `performance.getEntriesByType('resource')` قبل/بعد على build حقيقي.

### H2 — عقد المسارات والمحتوى العام
- `create-app.ts` (كامل) مقابل `create-public-content-app.ts` (ناقص: بلا quranenc/auth) → دمج في `public-route-contract.ts`.
- اختبار يفرض: كل مسار عام يرد على المصنعين أو له سبب موثّق (مثل 410 quarantine).

### H3 — الهوية والتخزين الدائم
- `server/auth-identities.ts:123` يكتب `data/auth-identities.json` → Vercel filesystem غير دائم.
- الحل: جدول `auth_identities` + `PgIdentityStore` + migration **غير مدمرة** + backfill اختياري.
- القبول: إنشاء هوية → cold start/إعادة نشر → ما زالت تُقرأ.

### H4 — صدق طرق الدخول
- Google معطّل إنتاجيًا (501/302)، SMS `smsProvider=none` لكن `phone.enabled=true` → **ربط两者**، أو إخفاء الخيار.
- القاعدة: **كل زر ظاهر يعمل**. لا 501/503 من واجهة مكشوفة.

### H5 — العالم الحي والأصول
- 7 GLB في `K:\Knoux Projects\YaRasoolAllah\_world-experience-staging` (خارج Git) — 11,497,324B · 71,020 triangles · 0 animations · 0 skins · `FULLY_CLEARED`.
- **ادمجها** داخل المستودع كـ static props (لا ترك/حذف الأصل، لا ادعاء rigging).

### H6 — السيرة النبوية
- 8 فصول · 26 حدثًا · 206 سجلًا · 15 مشهدًا · **0/206 توقيع**.
- المطلوب: تجربة واحدة متماسكة + نظام توقيع أوسع + إفصاح صريح.

### H7 — المكتبة — لا كتاب فاضي
- 9,129 عملًا · 9,106 رقمي · **58 قابلًا للقراءة** · 9,048 نص فهرسي · 23 بيانات فقط · 0 PDF/IIIF.
- المطلوب: **معاينة/embed يعمل لكل كتاب**، أو حالة صادقة مرتبطة بمصدر — لا صفحة فارغة.

### H8 — ألعاب الأطفال — لعب حقيقي
- 45 تكييفًا · 12 موضوعًا · 0 وسائط cleared.
- المطلوب: **3 ألعاب بآليات فعلية** (قواعد، هدف، فوز/خسارة، تقدّم) — لا بطاقات وهمية.

### H9 — القرآن والحديث والمصادر واليوم
- القرآن 114 سورة / 6,236 آية · الحديث 34,153 (6 مجموعات) · 21 مصدرًا · 13 حقوقًا · 59 عملًا.
- إصلاح: `/api/content/quran/translation` = 404 → عَلِّ `registerQuranEncTranslationRoutes` على public-content.

### H10 — الإتاحة والتشغيل والإنتاج
- `/api/health` 200 · sitemap 404 · لا metrics/APM · branch protection = 404 (غير محمي).
- المطلوب: sitemap + smoke بعد deploy + حماية `main` + **CI أخضر على نفس SHA**.

---

# 4. التقسيم الكودي — الخريطة الفعلية

```
client/src/visual-golden/pages/KidsPage.tsx            ← العالم + البوابة + lazy
client/src/visual-golden/pages/KidsPage.module.css      ← .mediaGate
client/src/visual-golden/services/kids-media/catalog.ts ← runtime خفيف
client/src/visual-golden/services/kids-media/catalog-data.generated.ts  (667KB)
client/src/visual-golden/services/kids-media/catalog-derive.ts (script-only)
client/src/visual-golden/components/kids-tv/KidsTVRoom.tsx
client/src/visual-golden/components/media/MediaLibrarySection.tsx
client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts
client/src/visual-golden/pages/WhoIsMuhammadPage.tsx    ← مشكاة النور
client/src/visual-golden/components/library/LibraryWorkDetail.tsx
client/src/visual-golden/components/unique/KidsLocalTools.tsx
server/create-app.ts / server/create-public-content-app.ts
server/public-route-contract.ts (جديد) / server/static-json.ts
server/auth-identities.ts / server/storage.ts / server/auth-routes.ts
shared/schema.ts / migrations/
scripts/build-kids-video-catalog.ts / scripts/kids-video-catalog.test.ts
```

**قواعد كود:**
- أصغر شريحة رأسية متجانسة. لا إعادة بناء من الصفر. لا استبدال定金 عامل.
- كل bugfix = test يسقط أولًا ويمر بعده.
- لا استيراد static لكتالوج/سجل ثقيل من صفحة. `lazy()` + `Suspense` + fallback صادق.
- كل نصّFaces: عربي أساسي + إنجليزي (RTL/LTR)، dark/light، reduced-motion، 44px touch target.

---

# 5. التقسيم البصري — العقد والمطابقة

## 5.1 القانون البصري
- الهوية زمردية/ذهبية داكنة، خط عربي واضح، RTL أساسي — **داخل** الهوية، لا استبدال لها.
- **ممنوع**: قوالب جenersic، بطاقات مكررة، نصوص حشو، «قيد التطوير»، Slop.
- كل عنصر مرئي إما **حيّ يعمل** أو **إفصاح صادق** — لا عنصر ميت.

## 5.2 عقد المطابقة مع المرجع لكل قسم (الملزم)

المراجع المعتمدة في `artifacts/visual-references/approved/`. **لا تستبدل مرجعًا معتمدًا بصورة مولّدة.**

| # | المرجع | السطح | الحالة الابتدائية | المطلوب |
|---|---|---|---|---|
| 01 | `01_home_living_seerah.png` | `/` | verdict قديم | مطابقة كاملة + verdict |
| 02 | `02_sources_archive.png` | `/sources` | verdict موجود | رفع المادة + verdict |
| 03 | `03_quran_chamber.png` | `/quran` | verdict موجود | رفع + إصلاح `/api/content/quran/translation` |
| 04 | `04_hadith_hall.png` | `/hadith` | verdict موجود | رفع + corpus 34,153 ظاهر |
| 05 | `05_seerah_madinah.png` | `/seerah` | **يحتاج verdict** | مطابقة + رحلة السيرة |
| 06 | `06_seerah_hijrah.png` | `/seerah/world` | **يحتاج verdict** | مطابقة + GLB merged |
| 07 | `07_seerah_ghazawat.png` | `/seerah` | **يحفظ verdict** | مطابقة + 15 مشهدًا |
| 08 | `08_interactive_atlas.png` | `/atlas` | **يحتاج verdict** | مطابقة + خريطة تفاعلية لا خريطة ساكنة |
| 09 | `09_seerah_timeline.png` | `/seerah` | **يحتاج verdict** | مطابقة + خط زمني حيّ |
| 10 | `10_seerah_personalities.png` | `/character` | **يحتاج verdict** | مطابقة + 206 سجلًا |
| 11 | `11_children_interactive_portal.png` | `/kids` | composition PASS / **material OPEN** | إكمال **الجزء السفلي** + ألعاب حقيقية |
| 04c | `candidates/04_noor_media_theatre.png` | `/noor` | مرشح | تقييم → إما اعتماده كمرجع أو رفض بسبب موثّق |

**معيار المطابقة المقبول:** ≥ **90/100** على rubric ثابت (هوية/تكوين/طباعة/إضاءة/عمق/تفاعل) بمقارنة matched-slot crops + side-by-side + overlay + diff. **لا تكتب «مطابق» بلا diff/قياس.**

## 5.3 بروتوكول التحقق البصري لكل قسم (إلزامي، متكرر)
1. شغّل التطبيق الحقيقي (build + preview).
2. لقطات: `1440×900` · `390×844` · `ar` RTL · `en` LTR · dark · light · reduced-motion.
3. لكل route: `reference.png` · `before.png` · `after.png` + `side-by-side` + `overlay` + `diff` + crops.
4. `verdict.md` لكل قسم: ما طابق، ما تغيّر، ما بقي، الحالة `PASS/PARTIAL/FAIL` + سبب + درجة 0–100.
5. اختبر hover/focus/scroll/touch/click — وليس لقطة ساكنة.
6. **لا أسرار ولا بيانات مستخدم حقيقية في اللقطات.**

## 5.4 قاعدة «أي ضغطة تكتشف»
كل بطاقة/-medallion/بوابة/مشهد/كتاب/فيديو = **رابط حيّ أو فعل حيّ**:
- إمّا ينقل إلى surface حقيقي يحوي محتوى،
- أو يفتح لوحة/مشهدًا فيه محتوى فعلي ومصدر.
- **لا زر بلا نتيجة، ولا route يرجع صفحة فارغة.**

## 5.5 قسم الأطفال — الجزء السفلي المتبقي (مهمة صريحة)
المرجع `11_children_interactive_portal.png` يحتوي أسفل القسم: **journey card + arcade row (8 بوابات مقوّسة) + 4 feature cards + dock من 5 ميداليات**.
- الشريط العلوي (66px) والسايدبار (175px)Composition PASS اليوم.
- **المطلوب**: كل واحدة من الـ8 بوابات + الـ4 بطاقات + الـ5 ميداليات تفتح **لعبة/نشاط حقيقي**، لا لوحة وصف.
- **Material parity** (خشب/معدن/أوراق نباتية) OPEN → ارفعه بخامات/تدرجات داخل الهوية دون تجميد الصفحة.
- **احترام背包**: لا تُخفِ الألغاز/الألعاب لأن الاعتماد عليها ضعيف — اجعلها تعمل.

---

# 6. الأعمال المنتجية الكبرى (بلا فلسفة، بآليات)

## 6.1 العالم الحي (GLB) — دمج حقيقي
- 7 GLB: رمل، صخور، نخيل، أ pulpit/منبر، حبل، فوانيس، شجر — تُدمج في `WorldSceneRegistry.ts`.
- static props فقط (0 animations/skins). إن أضفت حركة = CSS/JS مشهد، وتُوصف كذلك بدقة.
- كل GLB: مسار، hash، حجم، triangles، ترخيص → `07_LIVING_WORLD_ASSET_CONTRACT.md`.
- **الهدف**: المشاهد الـ15 feels like a place, not a diagram.

## 6.2 السيرة / «من هو محمد ﷺ» — تجربة تليق بالمقام
المطلوب: **فكرة أصلية** تُشبه الأنيميشن في اللمسة، بلا تمثيل للنبي ﷺ، بلا تفريغ في فضاء.
- **مشكاة النور**: بوابة دخول مشتركة من `/who-is-muhammad` و`/seerah` — شعلة/مشكاة تكبر مع تقدّم الفصول، ومنها الدخول إلى:
  - **أ fract journey (رحلة السيرة)**: مسار واحد بأربع بوابات → الفصل → الحدث → المشهد الحيّ → الأثر (أثر/علم/عمل).
  - **شخصيات** (206 سجلًا) و**خط زمني** (26 حدثًا).
- كل مشهد: منظر/مخطط + اقتباس موثّق + مصدر + حالة مراجعة (**0/206 موقّع** ⇒ اعرض ذلك صراحةً).
- ممنوع: وجه/جسد للنبي ﷺ، نسب مختلقة، حديث بلا مصدر، «ماذا لو» بلا وسم.

## 6.3 المكتبة — «لا كتاب فاضي»
- كل عمل من 9,129 إما: **preview/embed يعمل** (IIIF/OpenITI/HTML/PDF موقّع) أو **حالة صادقة** (نوع المصدر + سبب عدم القراءة + رابط المصدر).
- الأولوية: رفع 58 → أكبر عدد ممكن من الـ9,106 الرقمي عبر المصادر المتاحة (Tanzil، OpenITI، MP3Quran).
- لا غلاف مختلق بلا وسم. غلاف حقيقي عند وجود حقوق، وإلا غلاف مولّد موسوم بوضوح.

## 6.4 ألعاب الأطفال — 3 ألعاب حقيقية
كل لعبة: **قواعد + هدف + حالة فوز/خسارة + حفظ التقدّم + شرح للطفل + تدرّج صعوبة**.
1. **مهمة الوحي** (لعبةMatching): ربط آية/حدث بمكانه في السورة/السيرة — بمحتوى فعلي من `client/public/data`.
2. **حديقة الأخلاق** (لعبة فرز/سحب): اختبار سلوك/آداب من مواقف واقعية.
3. **رحلة الأطلس** (لعبة استكشاف): ربط محطة بأحداثها عبر `Atlas` الفعلي.
- النتيجة تُغذّي «journey card» و«dock» و«progress» الحقيقية (لا 72% مرسومة).

---

# 7. خارطة التنفيذ (P0 → P3)

| # | المهمة | القبول الحاسم |
|---|---|---|
| **P0-01** | إنهاء chunk الـ12MB على `/kids` | ✅ منجز (1.90MB، صفر chunk ثقيل عند الدخول) —Evidence: `evidence/p0-01-kids/` |
| **P0-01b** | ميزانية `entry` chunk | `/kids` ≤ 350KB gzip JS |
| **P0-02** | كتالوج المكتبة | أول تحميل `/library` ≤ 1MB مضغوط · `Content-Encoding` موجود · `max-age≠0` |
| **P0-03** | `IdentityStore` → Postgres | هوية تنجو من cold start |
| **P0-04** | صدق طرق الدخول | كل زر ظاهر يعمل · `/api/auth/methods` صادق |
| **P0-05** | توحيد مصنّعي apps | اختبار مسارات على الاثنين |
| **P0-06** | `/api/content/quran/translation` | 200 على public-content |
| **P0-07** | sitemap + branch protection + CI على SHA | sitemap 200 · main محمي · checks success |
| **P0-08** | دمج 7 GLB | manifests + hash + داخل `WorldSceneRegistry` |
| **P0-09** | رحلة السيرة + مشكاة النور | 4 بوابات · 8 فصول · 26 حدثًا · 15 مشهدًا · 206 سجلًا بإفصاح التوقيع |
| **P0-10** | 3 ألعاب + معاينة كل كتاب | لعبة تعمل من أول ضغطة إلى آخرها · 0 كتاب بلا preview/حالة صادقة |
| **P1-01..04** | مطابقة الأقسام 01/02/03/04/10 | ≥90/100 + verdict لكل قسم |
| **P1-05..08** | مطابقة الأقسام 05/06/07/08/09 | ≥90/100 + verdict |
| **P1-09** | إكمال الشريط السفلي لـ`/kids` | 8 arcade + 4 feature + 5 dock = محتوى حيّ |
| **P2** | الأداء والبيانات | cache headers · precompression · sitemap · APM |
| **P3** | دقة علمية و expand | رفع التوقيع · رفع المReadable |

**ترتيب الإلزامي:** P0 كاملًا → P1 (البصري قسمًا قسمًا) → P2 → P3. **لا تقفز.**

---

# 8. بوابات الجودة (كل Sprint)

```powershell
npm run check        # tsc — exit 0
npm run lint         # 0 errors
npm run test:p0      # 1120/1120 (baseline) — لا تقلّ
npm run build        # exit 0
npm run validate:sources
npm audit --omit=dev # 0 vulnerabilities
```
ثم: `git add -A` → `commit` → `push origin main` → تحقق `HEAD == origin/main` → راقب CI حتى ينتهي على نفس SHA.

---

# 9. مصفوفة الأدلة المطلوبة

لكل بند: `artifacts/production-audit-20261210/evidence/<task-id>/`
- `README.md` (الطريقة، الأرقام، قبل/بعد، الأوامر، exit codes)
- لقطات قبل/بعد/مرجع + diff + verdict
- قياسات (bytes / gzip / br / transfer / LCP / FPS)
- مخرجات الاختبارات
- تحديث `01_EVIDENCE_LEDGER.md` + `06_RELEASE_BACKLOG.md`

**ممنوع**: أسرار، tokens، cookies، بيانات مستخدم حقيقية في artifacts.

---

# 10. تعريف الإنجاز + الممنوعات

**تم فقط إذا:**
- [ ] كل بند في النطاق له دليل في `01_EVIDENCE_LEDGER.md`
- [ ] `HEAD == origin/main` · شجرة نظيفة · 0 stashes · 0 فروع منسية
- [ ] CI أخضر على نفس SHA
- [ ] لا أسرار في المستودع
- [ ] لا قسم بلا verdict بصري
- [ ] لا كتاب بلا preview/حالة صادقة
- [ ] لا لعبة وهمية
- [ ] لا ادعاء «RELEASED» قبل إثبات SHA على Vercel

**ممنوع مطلقًا:** طباعة أسرار · ترك عمل محلي · `reset --hard` · migration مدمرة · تدوير credentials · ادعاء نجاح بلا اختبار · تمثيل النبي ﷺ · محتوى مفبرك · ادعاء rigging لـGLB · نصوص حشو وSlop · أقسام جديدة بلا مرجع.

---

# 11. شكل التقرير النهائي (نموذج)

```
REALITY   → <ما هو قائم فعلًا، بأرقام>
RISKS     → <الأخطر، مرتّب>
UNIQUE WORK→ <ما تمه>/<ما لم يتم>
GAPS      → <الفجوات المتبقية>
NEXT ACTION→ <الخطوة المسموح بها التالية>
```
كل بند يحمل وسمًا دقيقًا: `verified+merged` · `committed locally` · `pushed not merged` · `uncommitted` · `preserved+blocked` · `preview only` · `production deployed SHA-verified` · `unverified`.
**مصفوفة الاعتماديات تُرفق بالحالات فقط.**

---

> **ابدأ الآن:** (1) اقرأ `00_EXECUTIVE_VERDICT.md` … `07_LIVING_WORLD_ASSET_CONTRACT.md` في حزمة الأوديت، (2) نفّذ §0–§2 من هذا الملف، (3) ادخل P0-02 بعد تثبيت P0-01، **ولا تتوقف الجلسة قبل أن يكون `origin/main` مطابقًا لرأس HEAD وشجرة العمل نظيفة**.
