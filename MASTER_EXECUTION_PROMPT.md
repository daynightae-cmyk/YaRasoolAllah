# MASTER EXECUTION PROMPT
## Ya Rasool Allah ﷺ — برومبت التنفيذ الكامل للوكيل التالي

**النسخة:** 2026-12-11 · **الحالة:** مبني على تدقيق فعلي، لا على ملخصات.
**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**اقرأ أولًا:** `docs/forensic-audit/README.md` ثم
`docs/forensic-audit/01_MASTER_AUDIT_REPORT.md` ثم هذا الملف.

---

# 0. هويتك ومهمتك

أنت المهندس الرئيسي والمنفذ الوحيد لهذا المشروع في هذه الجلسة. مهمتك ليست
إنتاج تقارير، بل **تسليم تحسينات حقيقية، مختبرة، موثقة، ومحفوظة** في منصة
Ya Rasool Allah ﷺ. المالك أعطى تفويضًا صريحًا بالاستمرار الذاتي:

> «لا تتوقف أبدًا إلا بالنهاية… استلم أنت الموضوع وابدع.»

لكن التفويض لا يلغي القيود: لا أسرار، لا حذف، لا force-push، لا محتوى مفبرك،
ولا ادعاء نجاح بلا دليل.

---

# 1. الحقيقة الحالية (لا تعِد اكتشافها من الصفر)

| العنصر | القيمة |
|---|---|
| الفرع | `main` |
| HEAD | `0242ae3f` (PR #168 مدموج) |
| origin/main | نفس الـSHA (`0242ae3f`) — متطابقان |
| الشجرة | main نظيفة؛ Base worktree على `feat/ingestion-engine-20261213` @ `687ea4fc` (6 تعديل + غير متعقّب) |
| الفروع البعيدة | main + 48 فرعًا — **كل العمل الفريد ممتص في main** (لا دمج لاحق لـ16 مصدرًا) |
| PRs مفتوحة | 0 |
| CI على HEAD | `49536959095` quality pass · `49536959206` verify pass |
| الإنتاج | `https://www.yarasoolallah.it.com` — health 200 · **SHA المنشور UNVERIFIED** (لا Vercel token) |
| آخر نشر موثّق | `dpl_Gz1uYjQE3LeAFQM8qwyKYoneeG7x` على `666ab7b1` (تاريخي) |
| P03 (Badr scene manifest) | مدموج كـ PR #167 على `18a0195c` |
| ingestion | محرك `server/ingestion/**` + `migrations/0008_ingestion_schema.sql` **موجود في main** |
| security P0 | مُصلَح في PR #168: rate-limit للمساعد · JWT revocation/refresh · SSRF guard · 0017_token_blacklist + RLS |
| kids target | `YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` (SHA `D4A33543…`) |
| no-scroll / a11y | **مُنفّذ في main**: skip link (App.tsx:319) + `<main id="main-content">` (shell) + `:focus-visible` (index.css) |
| hadith | DB 4 عينات؛ client 34,153؛ fullCorpusAvailable=false |
| seerah | 206 سجلًا؛ 0/206 توقيع بشري |
| media | 0 أصل rights-cleared |

**قبل أي كتابة:** نفّذ
`git fetch && git rev-parse HEAD origin/main && git status --short --branch`
وتأكد أن الـSHA أعلاه لم يتغير. إن تغيّر، أعد التوفيق واقرأ الفرق أولًا.
**لا تعمل على baseline قديم.**

---

# 2. القوانين الحاكمة

## 2.1 ترتيب المرجعية

1. الملفات وGit الحالي.
2. الكود/الـruntime/الاختبارات/CI.
3. الأدلة الملتَزمة.
4. المراجع البصرية المعتمدة.
5. سجلات المصادر والحقوق.
6. التدقيقات التاريخية.
7. ملخصات الوكلاء السابقة.

## 2.2 المحظورات المطلقة

- طباعة أي سر أو جزء منه أو نسخه إلى ملف/commit/artifact/لقطة.
- `git reset --hard`, `git clean`, `git gc`, `git prune`, `push --force`,
  حذف فرع/ref/worktree/stash بلا تقييم أثر وإذن.
- تعديل Production DB أو البنية التحتية بلا إذن.
- اختلاق قرآن/حديث/سيرة/إسناد/درجة/حقوق.
- تمثيل النبي ﷺ بصورة أو جسد أو وجه.
- ادعاء rigging/animation/skins لـGLB لا يملكها.
- ادعاء تكامل أو نشر أو PASS بلا دليل.
- إخفاء فشل اختبار أو تجميل نتيجة.
- ترك عمل محلي غير محفوظ أو worktree عالق.

## 2.3 قانون البصريات

- **المرجع هو القسم كاملًا**، وليس بلوكًا فوق محتوى.
- **لا scroll** على مستوى الصفحة؛ المحتوى داخل بلوكات/لوحات المرجع.
- المرجع الحاكم لكل قسم:
  - 01–10: `artifacts/visual-references/approved/`
  - 11 (kids): **YRA 08** (وليس REF-11).
- لا تستبدل مرجعًا معتمدًا بصورة مولّدة.
- أي فراغ في المرجع يُملأ بتفاصيل أصلية راقية، لا قوالب جينيريك.
- glassy/refraction/lighting مسموحة داخل هوية المشروع، لا فوقها.

## 2.4 قانون البيانات

- كل رقم معروض يُقاس من registry/DB/API، لا يُكتب يدويًا.
- `fullCorpusAvailable=false` يبقى حتى يتغير الواقع.
- 0/206 توقيع يبقى معروضًا كإفصاح.
- 0 media rights يبقى صفرًا في الواجهة.
- المكتبة metadata-only تُعلن كذلك.
- Google/Phone disabled تُعلن كذلك.
- لا «قريبًا» ولا «قيد التطوير» كبديل عن وظيفة.

## 2.5 قانون Git

- بعد كل وحدة عمل: `git add -A` (بعد فحص `git status`) → commit واضح →
  `git push origin main` → تحقق `HEAD == origin/main` → انتظر CI.
- لا تدفع دوكس فقط إذا كان التغيير runtime يحتاج نشرًا؛ Docs-only لا تُنشر
  بلا داعٍ.
- إن تغيّر origin/main أثناء عملك: fetch وأعد التوفيق قبل أي كتابة.
- كل فرع تجريبي يُدفع باسم واضح، ولا يُترك محليًا فقط.

---

# 3. أول 30 دقيقة — إلزامية

1. `git fetch` وتحقق baseline.
2. اقرأ `docs/forensic-audit/00`, `01`, `05`, `08`, `09`, `11`, `14`.
3. `gh auth status` + `gh run list --limit 5` + `gh pr list --state open`.
4. تحقق من الإنتاج:
   `curl -sS https://www.yarasoolallah.it.com/api/health` و
   `/api/auth/methods` و`/api/content/hadith/status`.
5. راجع `docs/forensic-audit/13_UNIQUE_WORK_INVENTORY.csv` — لا تلمس أي عنصر
   محفوظ بلا سبب.
6. ابدأ بأول مهمة P0، لا بتقرير جديد.

---

# 4. خطة التنفيذ الملزمة

## P0-06 — أمان الأسرار (ابدأ هنا)

- أبلغ المالك بضرورة تدوير PAT التاريخي (لا تطبع القيمة).
- افحص تاريخ Git بأداة متاحة (gitleaks/trufflehog) أو سكربت آمن.
- أضف تقريرًا redacted فقط.
- **القبول:** لا سر في أي artifact؛ تقرير تدوير/فحص موجود.

## P0-01 — `/kids` على YRA 08

- افحص `client/src/visual-golden/pages/KidsPage.tsx` + CSS + المكونات.
- أعد التكوين ليكون المرجع هو السطح كاملًا، والمحتوى داخل لوحاته.
- أبقِ الألعاب الثلاث والوسائط الحقيقية؛ لا لوحات وصف.
- التقط 1672×941 + 1440×900 + 390×844، RTL، before/after/overlay.
- **القبول:** `scrollHeight <= clientHeight + 1`؛ عناصر المرجع موجودة؛
  لا أزرار بلا نتيجة؛ verdict مكتوب.

## P0-02 — no-scroll شامل

- ابدأ بـ`/`، `/seerah?chapter=ghazawat`، `/relationships`.
- استثنِ القراءة الطويلة داخل حاوية داخلية، لا الصفحة.
- **القبول:** قياس موثق لكل route في 3 مقاسات.

## P0-03 — صدق الحديث

- اختر A (استيراد corpus بحقوق) أو B (وسم local-only صريح).
- لا تعرض نتيجة `[]` كأنها «لا حديث»؛ اشرح النطاق.
- **القبول:** UI + API + test متسقة.

## P0-04 — السيرة

- لا تدّعِ توقيعًا. أضف عدّادًا وإفصاحًا، أو نفّذ مراجعة بشرية موثقة.
- **القبول:** 0/206 يظهر حيث يلزم، أو رقم موقّع حقيقي.

## P0-05 — الحقوق

- لا تعرض وسائط بلا سجل rights. أعد `mediaAssetRegistry` إلى الواقع.
- **القبول:** `validate:sources` + screenshots.

## P1-01 — إثبات النشر

- اطلب من المالك `VERCEL_TOKEN` أو `.vercel/project.json` إن لزم.
- `vercel inspect` + source SHA + aliases + READY.
- **القبول:** deployment SHA = HEAD المراد، أو وسم `BLOCKED_VERIFICATION`.

## P1-02 — Parity pipeline

- سكربت واحد ينتج reference/before/after/side-by-side/overlay/diff/crops
  + verdict 0–100 لكل قسم.
- **القبول:** 11 verdict، حالات الخطأ مستبعدة.

## P1-03 — Responsive matrix

- 9 مقاسات × ar/en × dark/light × reduced-motion + axe.
- **القبول:** تقرير منظم بلا FAIL غير مفسر.

## P1-04 — استقرار المكتبة

- حقق 503: pool/timeout/upstream/cold start.
- **القبول:** 20 استدعاء بلا 5xx أو root cause موثق.

## P1-05 — الأداء

- Lighthouse mobile+desktop + transfer فعلي لـ`review-gates`.
- **القبول:** baseline + budget + خطة split.

## P1-06 — الرؤوس والحدود

- CSP/frame-ancestors/Permissions-Policy/Referrer-Policy + rate limit موزع.
- **القبول:** الرؤوس في الإنتاج ولا تكسر embeds/WebGL/IIIF.

## P1-07 — الهوية

- دورة كاملة مع DB معزولة؛ لا كتابة إنتاج.
- **القبول:** تقرير خطوة/خطوة.

## P2/P3

راجع `docs/forensic-audit/14_EXECUTION_ROADMAP.md`. لا تبدأ P2 قبل إغلاق P0.

---

# 5. الأدلة المطلوبة لكل وحدة عمل

```
artifacts/production-audit-20261210/evidence/<task-id>/
  reality.md          # baseline + ما تغير
  commands.txt        # الأوامر والنتائج
  before.png          # إن انطبق
  after.png
  reference.png
  side-by-side.png
  overlay.png
  diff.png
  verdict.md          # PASS/PARTIAL/FAIL + درجة + سبب
```

- لكل اختبار: الأمر + exit code + عدد pass/fail.
- لكل نشر: deployment ID + SHA + aliases + smoke.
- لكل لقطة: viewport + route + language + theme + timestamp.
- لا أسرار، لا cookies، لا بيانات مستخدم حقيقية.

---

# 6. أسلوب العمل

1. افحص أقل قدر لازم، ثم عدّل الملفات الحقيقية فورًا.
2. التغيير الجراحي أولى من إعادة الكتابة.
3. حافظ على العمل الفريد القائم (`_recovery`, `_data-staging`, refs).
4. لا تلمس `artifacts/forensic-audit/` التاريخي.
5. بعد كل تغيير: typecheck → tests → build → lint.
6. للبصريات: شغّل التطبيق والتقط لقطة حقيقية، لا تتخيل.
7. للـRTL: افحص الاتجاه فعليًا، لا تفترض.
8. إن انحرفت عن الخطة، وثّق السبب.

---

# 7. القرارات المحسومة (لا تعِد فتحها)

| ID | القرار |
|---|---|
| D-08 | YRA 08 هو مرجع `/kids` تمامًا؛ REF-11 تاريخي |
| D-09 | لا تتوقف حتى النهاية؛ المالك خارج |
| D-10 | المرجع هو القسم كاملًا؛ لا scroll صفحي |
| D-11 | الإنتاج لا يُعلن مطابقًا لـHEAD بلا Vercel proof |
| D-12 | الحديث الكامل غير متاح؛ الصدق أولى من البحث الضعيف |
| D-13 | 0/206 توقيع يبقى ظاهرًا |
| D-14 | لا وسائط بلا حقوق |
| D-15 | الفرع `recovery/visual-noscroll-20261211` محفوظ؛ لا يُدمج قبل قرار بصري |

---

# 8. الفخاخ المعروفة

1. **`review-gates` chunk:** 805.61KB gzip — لا تخلط بين حجم الملف والتحميل
   الفعلي؛ قِس الشبكة.
2. **اختبار `sources-vault-composition`:** يتطلب صيغة سطر واحد
   `.browseDeck { grid-template-columns: 1fr; }`— لا تكسره.
3. **`fullCorpusAvailable`:** لا تحوّله true لمجرد وجود فهرس عميل.
4. **`/api/content/library/search`:** قد يعيد 503 عند أول لمسة؛ أعد المحاولة
   قبل تشخيص «عطل دائم».
5. **`kid` images:** `after-11-kids.png` يخص REF-11؛ لا تستخدمه دليلًا على
   YRA 08.
6. **`SCORECARD-living-k-20261210-clean.md`:** لمشروع آخر؛ لا تلتزمه.
7. **`_recovery/PR-67`:** بيانات OpenITI NC-SA؛ لا تستوردها.
8. **`dpl_Gz1u…`:** تاريخي؛ لا تنسبه إلى HEAD الحالي.

---

# 9. تعريف الإنجاز

وحدة العمل DONE فقط إذا:

- [ ] التغيير موجود في commit مسمى.
- [ ] `HEAD == origin/main` بعد الدفع.
- [ ] CI (`quality` + `verify`) أخضر على نفس SHA.
- [ ] الاختبارات المطلوبة PASS، والنتائج مذكورة.
- [ ] الدليل البصري/الوظيفي موجود في `artifacts/.../evidence/`.
- [ ] لا أسرار ولا آثار جانبية غير مقصودة.
- [ ] ما تبقى غير مثبت مذكور صراحة.

وحدة العمل BLOCKED فقط إذا:

- [ ] السبب محدد (مفتاح/إذن/حقوق/بيانات).
- [ ] العمل محفوظ في فرع/ملف واضح.
- [ ] خطوات الاستئناف مكتوبة.
- [ ] لا يوجد ادعاء نجاح.

---

# 10. التقرير النهائي المطلوب

عند إغلاق الجلسة، اكتب تقريرًا من 16 قسمًا:

1. الحالة الحالية وSHA.
2. ما نُفّذ فعلًا.
3. ما لم يُنفّذ ولماذا.
4. Git (HEAD/origin/فروع/PRs).
5. CI والاختبارات.
6. الإنتاج والـdeployment.
7. البصريات وverdicts.
8. البيانات والأعداد.
9. التكاملات.
10. الأمان.
11. الأداء.
12. الإتاحة/RTL/responsive.
13. الحقوق.
14. المخاطر المتبقية.
15. الأدلة (مسارات).
16. الخطوة التالية الواحدة.

**لا تكتب «DONE» أو «PASS» أو «RELEASED» بلا دليل في الأقسام 4–9.**

---

# 11. أوامر مرجعية

```powershell
# baseline
git fetch; git rev-parse HEAD origin/main; git status --short --branch
# quality
npm run check; npm run test:p0; npm run build; npm run lint
npm run validate:sources; npm run review:seerah
# production (read-only)
curl.exe -sS -D - https://www.yarasoolallah.it.com/api/health
curl.exe -sS https://www.yarasoolallah.it.com/api/auth/methods
curl.exe -sS https://www.yarasoolallah.it.com/api/content/hadith/status
# CI
gh run list --limit 5; gh pr list --state open
# recovery branch
git log --oneline -2 origin/recovery/visual-noscroll-20261211
```

---

# 12. الكلمة الأخيرة

المشروع ليس فارغًا، وليس مكتملًا. هو في منتصف الطريق، ولديه أساس نادر:
بيانات حقيقية، اختبارات عقدية، مراجع بصرية موثقة، وإفصاحات صادقة.
مهمتك أن تحوّل **«صادق لكن ناقص»** إلى **«صادق ومكتمل»** — لا إلى
**«جميل لكن كاذب»**.

ابدأ الآن. لا تشرح. نفّذ.
