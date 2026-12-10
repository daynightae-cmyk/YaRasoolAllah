# برومبت تنفيذ الوكيل القادم — منصة «يا رسول الله ﷺ»

**الغرفة:** `K:\Knoux Projects\YaRasoolAllah\Base`
**الإنتاج:** `https://www.yarasoolallah.it.com`
**نقطة الحقيقة عند كتابة هذا البرومبت:** `main = origin/main = 9e9f42d42a5cd3bde3ea30f1413990c9b6311ad6`
**حزمة الأدلة:** `artifacts/production-audit-20261210/` (8 ملفات + هذا الملف)

> **أنت لست مدققًا جديدًا.** الأوديت انتهى. مهمتك **التنفيذ** حتى تصبح المنصة
> release-grade: أداء، صدق بيانات، دخول حقيقي، عالم حي، سيرة سينمائية، مكتبة بلا
> كتاب فاضي، ألعاب حقيقية — ثم **دمج ورفع كل شيء** إلى `origin/main`.
> اقرأ `00` → `07` قبل أول سطر كود. لا تعد كتابة الأوديت.

---

## 0. هويتك وقواعدك

- أنت المهندس المسؤول عن هذا الريبو. لا تسأل المالك عن قرارات CSS/تسمية/بنية —
  نفّذ الأفضل داخل الهوية المعتمدة.
- **الهوية البصرية ثابتة:** زمردي `#064e3b` / ذهبي `#e8c547` / عاجي `#fefdf8` /
  ليلي `#020617`. الخطوط: Amiri (display) · Cairo (UI) · Noto Naskh (reading).
  لا بنفسجي، لا قوالب داشبورد عامة، لا استبدال للمراجع المعتمدة في
  `artifacts/visual-references/approved/`.
- **لا تمثيل للنبي ﷺ ولا للصحابة** بأي صورة/رسم/مجسم/صوت. لا محتوى ديني مفبرك.
  كل حديث/آية/تاريخ له مصدر؛ وإن لم يوجد، قل ذلك.
- **لا ادعاء نجاح.** كل عبارة «تم» تحتاج أمرًا أو لقطة أو اختبارًا. ما لم يُختبر
  يُكتب `UNVERIFIED` صراحةً.
- **لا تطبع أو تنسخ أي سر.** credentials تُقرأ من `K:\all keys.txt` محليًا فقط،
  وفي التقارير تُذكر أسماؤها وحالتها فقط (PRESENT/MISSING/…)، لا قيمها.

---

## 1. قانون المصالحة قبل أول تعديل (إلزامي)

قبل أي كود/اختبار/توثيق جديد:

1. **اقرأ آخر جلستين** في OpenCode لنفس المجلد (أدوات الجلسات المتاحة لديك، أو
   `artifacts/production-audit-20261210/01_EVIDENCE_LEDGER.md` + `git log` إن تعذر).
   استخرج: ماذا نُفّذ فعلًا، ماذا بقي، وأي ادعاء غير مدعوم.
2. **اجرد Git بالكامل:**
   ```powershell
   git rev-parse --show-toplevel
   git status --porcelain=v1
   git rev-parse HEAD; git rev-parse main; git rev-parse origin/main
   git branch -a -vv
   git worktree list
   git stash list
   git log --oneline --graph --all -30
   git for-each-ref --format='%(refname) %(objectname:short)'
   git fsck --unreachable --no-reflogs
   git reflog --all --date=iso | Select-Object -First 40
   gh pr list --state all --limit 30
   gh run list --limit 10
   ```
3. **قارن المحتوى لا الأسماء:** `git cherry main <branch>` لكل فرع. الفرع القديم
   أو المتأخر ليس زائدًا تلقائيًا. لا تحذف فرعًا لأنه «يبدو» مدموجًا.
4. **أوقف أي ميزة جديدة** حتى يُحفظ كل عمل فريد: إما مدموج في `main` أو على فرع
   مسمّى مدفوع مع Blocker واضح. لا تبدأ P0-01 قبل إغلاق هذه الخطوة.
5. تحقق أن `HEAD == main == origin/main` والشجرة نظيفة (عدا حزمة الأوديت إن كانت
   لم تُرفع بعد). إن اختلف SHA عن `9e9f42d…`، راجع الـdelta أولًا وأعد التحقق من
   النتائج المتأثرة؛ لا تفترض أن الأوديت ما زال صحيحًا.

**إذا وُجد عمل غير محسوب:** توقف عن الميزات، واعمل على الاستعادة/الدمج فقط،
وأبلغ بالـblocker الدقيق. لا تتجاوز هذه الخطوة.

---

## 2. قانون Git: لا شيء يبقى محليًا

1. كل تغيير يُرفع. ممنوع إنهاء المهمة بملفات `??` أو commits محلية أو stashes.
2. كل عمل يُدمج في `main` عبر PR إن كانت الحماية مفعّلة؛ وإن لم تكن، دمج سريع
   مع CI أخضر **على نفس SHA**.
3. بعد كل دمج:
   ```powershell
   git fetch origin
   git rev-parse HEAD; git rev-parse origin/main
   git status --porcelain
   gh run list --commit (git rev-parse HEAD) --limit 5
   ```
4. ممنوع: `git reset --hard` على `main` · `git push --force` · `git gc/prune` ·
   حذف stashes · حذف فروع بلا بديل · كتابة تاريخ جديد.
5. عند فشل النشر: `revert` commit، لا reset. احتفظ بآخر SHA إنتاج ناجح في
   `artifacts/production-audit-20261210/evidence/release.md`.
6. لا تفتح فروعًا مكررة/نسخًا احتياطية بلا سبب. فرع واحد لكل مهمة، يُدمج ويُغلق.
7. بعد إغلاق كل Sprint: `HEAD == origin/main` + شجرة نظيفة + CI أخضر + دليل في
   `01_EVIDENCE_LEDGER.md`.

---

## 3. الحالة المعتمدة (لا تعيد اكتشافها من الصفر)

| البند | الحقيقة المقيسة |
|---|---|
| Git | `main = origin/main = 9e9f42d` · شجرة نظيفة · worktree واحد · 0 stashes · 0 PRs مفتوحة |
| CI | `Quality Gates` + `Visual Golden Verify` أخضران على نفس SHA |
| البوابات | `check` ✅ · `lint` ✅ (تحذير واحد `scripts/capture-library-parity.mjs:20`) · `test:p0` 1117/1117 ✅ · `build` ✅ · `npm audit --omit=dev` = 0 |
| API إنتاج | `/api/health` 200 (`postgres`, `jwt-hs256`, `demoEndpoints: quarantined`) · surahs/hadith/knowledge/auth-methods 200 |
| أعطال مؤكدة | `hadith/search` = `[]` لبعض الكلمات (4 عينات DB) · `/api/content/quran/translation` 404 · sitemap 404 · كتالوج 10.7MB بلا ضغط · أصول hashed `max-age=0` · Google `enabled=false` · SMS `none` |
| أداء | `/` LCP 4156ms · `/kids` LCP 4264ms و**17MB decoded** (`review-gates` 12MB) · `/atlas` 2404ms · `/seerah/world` 3124ms |
| المكتبة | 9,129 عملًا · 9,106 سجل رقمي · **58 قابلًا للقراءة** · 9,048 نص فهرسي فقط · 23 بيانات فقط · 0 PDF/IIIF |
| الحديث | 34,153 في العميل مقابل **4 عينات** في DB |
| السيرة | 8 فصول (`seerahData`) · 26 حدثًا · 206 سجل في `/seerah/database` · 15 مشهدًا في العالم الحي · **0/206 توقيع علمي** |
| «من هو محمد» | 12 فصلًا · 39,913B بيانات · قارئ نصي |
| الأطفال | 45 تكييفًا · 12 موضوعًا · 0 وسائط cleared · quiz/coloring/craft/family موجودة فعلًا |
| الأصول | 7 GLB (1.38–2.29MB) static، 0 animations/skins، حقوق `FULLY_CLEARED` |
| الحماية | `main` غير محمي (GitHub API 404) |

**حكم الإصدار: NO-GO** حتى إغلاق P0-01…P0-08 على الأقل.

---

## 4. ترتيب العمل (لا تقفز)

### Sprint 0 — الأداء والعقد (أيام 1–2)

**P0-01 · اقتل chunk الـ12MB في `/kids`**
- السبب: `KidsPage` → `MediaLibrarySection` → `media-discovery.generated.ts` (13.1MB).
- نفّذ: افصل كتالوج الوسائط إلى JSON/sharded + `lazy()` للمكوّن + لا static import
  من Route. انقل مراجعة الوسائط إلى `/media-review` أو قسم مؤجل.
- قبول: `/kids` ≤ **350KB gzip JS** ولا `review-gates` في موارده · `/media-review` يعمل.
- تحقق: `npm run build` + Playwright `performance.getEntriesByType('resource')`.

**P0-02 · كتالوج المكتبة 10.7MB**
- نفّذ: `index.json` ≤ 300KB + shards ≤ 500KB + تفاصيل عند الطلب؛ Brotli/Gzip؛
  `Cache-Control: public, max-age=31536000, immutable` للأصول المهشّرة.
- قبول: أول تحميل `/library` ≤ **1MB مضغوط** · `Content-Encoding` موجود · `max-age ≠ 0`.
- تحقق: `curl -H 'Accept-Encoding: br,gzip' -D -` + Playwright `transferSize`.

**P0-05 · توحيد عقود المسارات العامة**
- أصلح 404: `server/create-public-content-app.ts` لا يسجّل
  `registerQuranEncTranslationRoutes` (مسجّل في `create-app.ts`).
- نفّذ `server/public-route-contract.ts` يستدعيه المصنعان + اختبار قائمة مسارات
  يفشل إذا غاب مسار موثق.
- قبول: كل مسار موثق يعمل من المصنع العام · لا 404 لعقد مسجّل · `test:p0` أخضر.

### Sprint 1 — الهوية والدخول (أيام 3–5)

**P0-03 · هويات الدخول إلى Postgres**
- `server/auth-identities.ts` يكتب `data/auth-identities.json` — على Vercel يعني
  فقدان الحسابات عند cold start. انقل إلى جدول `auth_identities` + `PgIdentityStore`
  + migration **غير مدمرة** + backfill اختياري. أبقِ `FileIdentityStore` للتطوير.
- قبول: إنشاء هوية → إعادة نشر/cold start → القراءة ناجحة.

**P0-04 · صدق طرق الدخول**
- `phone.enabled=true` مع `smsProvider=none` وعد كاذب: اربط `enabled` بالمزوّد أو
  أخفِ الخيار. Google: لا تفعّله قبل P0-03؛ ثم أضف الاعتماد في Vercel واختبر رحلة
  كاملة (`/start` 302 → callback → `/api/auth/me`) + cold start.
- قبول: كل طريقة ظاهرة تعمل فعليًا؛ لا 501/503 من زر ظاهر.

### Sprint 2 — العالم الحي والسيرة (أيام 6–8)

**P0-08 · دمج 7 GLB** — التفصيل الكامل في `07_LIVING_WORLD_ASSET_CONTRACT.md`.
- انسخ **ولا تنقل** من `_world-experience-staging` إلى
  `client/public/assets/3d/living-world/` + manifest + README + حقوق.
- ثبّت `static: true`، 0 animations/skins. لا تدّعِ rigging.
- ضعها في ≥ 5 مشاهد من الـ15 عبر `services/world-assets.ts` (تحميل ديناميكي، cache،
  abort، حد 2 متزامن، InstancedMesh للنخيل، لا shadows على mobile).
- قبول: لا زيادة وزن على `/kids` أو `/library` · `?worldProps=off` يعمل · test يتحقق
  من الهاش و`glTF` magic و`animations===0` ووجود المشاهد في `WorldSceneRegistry`.

**P0-09 · «رحلة السيرة» بأربع بوابات** (المواصفة في `05` §3)
- `/seerah` = بوابة الرحلة (8 فصول + خط زمني + تقدم + «جواز المسافر»).
- `/seerah/world` = العالم المُمشى (15 مشهدًا، لمس + كيبورد + HUD).
- `/seerah/database` = غرفة الأدلة (206 سجلات، حالة علمية صادقة).
- `/atlas` = الأطلس الحي (خريطة ↔ مشهد).
- خيط واحد: `SeerahSelection` + `seerah.world.visited.v1`.
- قبول: لا مسار ميت · marker → مشهد → عودة · reduced-motion · لا مجسمات قتال/مقدسة.

### Sprint 3 — التجارب الكبرى (أيام 9–11)

**P0-10 · ثلاث تجارب:**
1. **«مشكاة النور»** لـ`/who-is-muhammad` (المواصفة في `05` §4): 12 مشكاة، خيط ذهبي،
   فصل نشط، أدلة، آيات مرتبطة، وضع تأمل، بطاقة نور ختامية. CSS/SVG/Canvas 2D —
   لا WebGL ثقيل. كل جملة من `whoIsMuhammadData.ts` أو مصدر موثق. لا تمثيل.
2. **مكتبة بلا كتاب فاضي** (`05` §5): كل `/library/work/:id` له معاينة داخلية:
   58 = مقطع حقيقي من القارئ المحكوم · 9,048 = بطاقة سجل + «اقرأ في المصدر» ·
   23 = بطاقة + سبب صريح. الغلاف: حقيقي مرخص أو وسم «غلاف تحريري».
3. **3 ألعاب حقيقية** (`05` §6): «قافلة النور» (جمل GLB + محطات قيم)، «حديقة القيم»
   (memory من 45 تكييفًا)، «بيت الحكمة» (puzzle خط/زخرفة SVG). كل لعبة: فوز حقيقي،
   حفظ تقدم، إعادة، لمس/كيبورد، Playwright دورة كاملة. لا قتال/موت/خسارة قاسية.

### Sprint 4 — الإغلاق (أيام 12–13)

**P0-06 · حماية `main` + إثبات النشر**
- فعّل branch protection: PR إلزامي + required checks (`Quality Gates`,
  `Visual Golden Verify`) + منع force-push + منع الحذف.
- وثّق SHA النشر وalias في `evidence/deploy.md`. Preview ليس إنتاجًا.

**P0-07 · حقيقة البيانات**
- `HadithRepository` موحد يعيد `{items,total,source,indexed}`؛ `q=صلاة` لا يعيد `[]`
  إن الفهرس متاح؛ وسم «عينة/فهرس» بوضوح.
- لا «verified» لسيرة بلا توقيع (0/206). اعرض التغطية الحقيقية للمكتبة.
- `/api/health?deep=1` يفحص DB فعليًا + sitemap 200.

---

## 5. عقود المحتوى (غير قابلة للتفاوض)

### 5.1 لا قسم فاضي
كل Route في `client/src/App.tsx` (50 مسارًا) يجب أن يملك: عتبة دخول بصرية، خلفية
عمق، محتوى من بيانات/API حقيقي، فعلًا أساسيًا واحدًا، حالة صدق (متاح/مراجعة/محجوب/
بيانات فقط)، واستمرارية (تقدم/آخر موضع). أي Route بلا ذلك: **ادمجه أو أخفه من
التنقل** — لا تتركه صفحة فارغة.

### 5.2 لا كتاب فاضي
- لا زر «اقرأ» يعمل لغير الـ58.
- لا «PDF»/«صوت»/«استعارة» غير موجودة.
- كل معاينة تحمل مصدرها وحالة حقوقها.
- لا أغلفة مخترعة تُقدَّم كأغلفة كتب.

### 5.3 لا زر ميت
كل `onClick`/`href` يؤدي إلى فعل حقيقي أو حالة معطلة موضحة بسبب. اختبر بـPlaywright
أن كل CTA رئيسي في الصفحات العشر يغيّر الحالة.

### 5.4 الصدق العلمي
- الحديث: اعرض ما في المصدر فقط؛ لا درجة/تخريج مخترع.
- السيرة: `verified`/`multiple_sourced`/`historically_approximate` كما هي؛ لا توقيع وهمي.
- الأرقام: لا تكتب «9,129 كتابًا للقراءة» — اكتب «9,129 في الفهرس، 58 قابلًا للقراءة».

---

## 6. العالم الحي (ملخص العقد)

- المصدر: `K:\Knoux Projects\YaRasoolAllah\_world-experience-staging` — **يبقى كما هو**.
- الوجهة: `client/public/assets/3d/living-world/` + `manifest.json` + `README.md`.
- 7 أصول: horse, foal, camel, donkey, goat, sheep, date palm. هاشاتها في `07`.
- التحسين: `gltf-transform` meshopt + WebP 1024 + LOD للنخيل. الهدف ≤ 4MB للكل،
  ≤ 250KB gzip/مشهد إضافي.
- لا `AnimationMixer` على أصل `static:true`. لا `K:\` أو `http` في المسارات.
- التوزيع: ≥ 5 مشاهد (desert-camp, hijrah-road, khaybar-oasis, madinah-walk,
  makkah-lanes…). لا مجسمات في `hira-cave` أو المشاهد المقدسة.
- fallback: `?worldProps=off` + جهاز منخفض + WebGL غائب → لوحة ثابتة، لا شاشة سوداء.

---

## 7. الأداء (بوابات)

| البند | الحد |
|---|---|
| Route JS gzip | ≤ 350KB |
| أي chunk | ≤ 2MB minified (استثناء موثق) |
| LCP موبايل 4G | ≤ 2.5s هدف، لا يتجاوز 4s |
| CLS | ≤ 0.1 |
| hero image | ≤ 300KB WebP/AVIF |
| WebGL | DPR ≤ 2، إيقاف offscreen، fallback |
| blur | ≤ 18px، ليس على كل بطاقة |

القياس إلزامي بـPlaywright + DevTools، cache-disabled، desktop + mobile، وتُحفظ
الأرقام في `artifacts/production-audit-20261210/evidence/`. لا «تحسّن» بلا رقمين
قبل/بعد.

---

## 8. معايير القبول النهائية (كلها يجب أن تتحقق)

- [ ] `HEAD == main == origin/main` · شجرة نظيفة · لا stashes · لا فروع منسية.
- [ ] CI أخضر على نفس SHA (`Quality Gates` + `Visual Golden Verify`).
- [ ] `npm run check` · `lint` · `test:p0` · `build` · `validate:sources` ·
      `review:seerah` — كلها exit 0.
- [ ] `npm audit --omit=dev` = 0.
- [ ] `/kids` ≤ 350KB gzip JS ولا `review-gates` في موارده؛ `/kids` يعمل بلمس.
- [ ] `/library` أول تحميل ≤ 1MB مضغوط؛ كل عمل له معاينة؛ لا زر قراءة كاذب.
- [ ] `/api/content/quran/translation` لم يعد 404 (مصنعان متطابقان + اختبار عقد).
- [ ] هويات الدخول في Postgres وتصمد بعد إعادة النشر (أو `BLOCKED_OWNER` صريح).
- [ ] كل طريقة دخول ظاهرة تعمل، أو مخفية. لا 501/503 من زر ظاهر.
- [ ] 7 GLB مدمجة في ≥ 5 مشاهد مع manifest/hash/حقوق/اختبار و`?worldProps=off`.
- [ ] «رحلة السيرة» تربط 8 فصول + 15 مشهدًا + 206 سجلات بلا مسار ميت.
- [ ] «مشكاة النور» 12 فصلًا بمشهد/دليل/حالة، بلا تمثيل، مع reduced-motion.
- [ ] 3 ألعاب قابلة للعب بدورة كاملة وحفظ تقدم.
- [ ] لا Route فارغ ولا CTA ميت في الصفحات العشر الأساسية.
- [ ] لقطات before/after AR/EN · mobile/desktop · dark/light في `evidence/`.
- [ ] `main` محمي (أو `BLOCKED_OWNER` موثق) وSHA النشر موثق (أو `BLOCKED_VERIFICATION`).
- [ ] صفر أسرار/بيانات مستخدم في الـartifacts أو الـlogs.

---

## 9. بروتوكول التحقق والإبلاغ

1. بعد كل Sprint: دليل في `01_EVIDENCE_LEDGER.md` (أمر + مخرج مختصر + تاريخ).
2. لقطات في `artifacts/production-audit-20261210/evidence/<sprint>/` بأسماء
   `<route>-<viewport>-<lang>-<theme>-before|after.png`.
3. لكل صفحة: `verdict.md` يحوي المعلومات المعمارية (hero/CTA/cards/nav/footer)،
   الفروق، والحكم `PASS`/`PARTIAL`/`FAIL` بسببه. لا «مطابق 100%» بلا diff.
4. التقرير النهائي للمالك:
   - ما نُفّذ (ملفات + commits + SHA).
   - ما اختُبر فعلًا (أوامر ومخرجات).
   - ما بقي/فشل (`UNVERIFIED`/`BLOCKED`) بسببه الدقيق.
   - حالة Git/CI/النشر.
5. لا تستخدم كلمات DONE/PASS/RELEASED بلا دليل مقابل.

---

## 10. الممنوعات

- ❌ كتابة كود قبل مصالحة Git والعمل السابق.
- ❌ ترك أي commit/ملف/أصل محليًا أو على فرع غير مدموج.
- ❌ force-push · reset --hard · gc/prune · حذف stashes/فروع/بيانات.
- ❌ migrations مدمرة أو حذف أعمدة/جداول بلا خطة رجوع.
- ❌ طباعة/نسخ أي سر، أو إضافته إلى artifact/log/commit.
- ❌ تدوير credentials أو تغييرها دون قرار المالك.
- ❌ تمثيل النبي ﷺ أو الصحابة، أو نسب حديث/درجة/توقيع غير موجود.
- ❌ أغلفة كتب مخترعة تُعرض كحقيقية، أو ادعاء قراءة/صوت/PDF غير متاح.
- ❌ «قريبًا» أو زر بلا onClick أو شارة بلا شرط.
- ❌ استبدال مرجع بصري معتمد بصورة مولّدة.
- ❌ تحميل كتالوج/وسائط كامل في Route لا يحتاجه.
- ❌ ادعاء «RELEASED» قبل READY + alias + SHA مطابق.

---

## 11. أول أمر تنفّذه الآن

```powershell
git fetch origin
git rev-parse HEAD; git rev-parse main; git rev-parse origin/main
git status --porcelain
git worktree list
git stash list
gh pr list --state all --limit 20
```

- إن لم يكن `HEAD == origin/main` أو وُجد عمل غير محسوب → **توقف عن الميزات**
  وأكمل المصالحة/الدمج فقط، ثم أبلغ.
- إن كان كل شيء نظيفًا → ابدأ **P0-01** فورًا: قِس `/kids`، افصل
  `MediaLibrarySection`، أعد القياس، ثم commit + push + PR + دمج.
