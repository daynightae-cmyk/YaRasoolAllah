# 01 — MASTER AUDIT REPORT
## Ya Rasool Allah ﷺ — تدقيق جنائي إنتاجي شامل

**تاريخ القياس:** 2026-12-11 (UTC)
**نطاق التدقيق:** المستودع، الفروع، الإنتاج، البيانات، المراجع البصرية،
المحادثات المصدرية، staging، والجودة.
**قاعدة الحكم:** «الحالة الفعلية أولًا» — الملفات وGit والـruntime تعلو على أي
تقرير أو ملخص سابق. كل ما لم يُعد إثباته اليوم لا يُوسم PASS.

---

## 1. هوية المشروع ونطاقه

- **المنتج:** منصة Ya Rasool Allah ﷺ — تجربة معرفية إسلامية بواجهة عربية RTL
  افتراضيًا، مع أسطح: ويب (Vercel)، PWA، Android (Capacitor)، Desktop
  (Electron)، وAPI على Express/Vercel Functions.
- **المحور:** القرآن، الحديث، السيرة، الأطلس، المكتبة، الأطفال، اليوم النبوي،
  المصادر والحوكمة، والهوية.
- **النسخة:** `0.1.0` (package.json).
- **الجمهور:** عام، مع حساسية قصوى لصدق المحتوى الديني وعدم تمثيل النبي ﷺ.

## 2. المنهج والأدلة

1. قراءة الحالة الفعلية: `git status`, `rev-parse`, `branch`, `worktree`,
   `stash`, `reflog`, `for-each-ref`, `ls-remote`.
2. فحص المستودع: 3,391 ملفًا في worktree الإصلاح، 60+ مسارًا في الراوتر،
   `api/`, `server/`, `shared/`, `client/src/visual-golden/`.
3. فحص الإنتاج: 16 مسارًا read-only، بلا كتابة وبلا أسرار.
4. تشغيل البوابات: `check`, `test:p0`, `build`, `lint`, `validate:sources`,
   `review:seerah`.
5. فك ترميز تصديري المحادثة واستخراج توجيهات المالك الفعلية (بما فيها توجيه
   الأطفال و«بلا سكرول» و«لا تتوقف»).
6. إعادة بناء جرد المراجع: 223 ملفًا، 129 SHA فريدًا، 71 مجموعة تكرار.
7. قياس المطابقة البصرية: downscale 160×90 + MAD + histogram (ليس pixel diff).
8. جرد staging والعمل الفريد خارج Git (346 + 61 + 27 + 128 + 52 ملفًا).

## 3. Baseline الحالي

| العنصر | القيمة | الحالة |
|---|---|---|
| HEAD | `6654aa3b972933a1479f4528b939a9595525b297` | VERIFIED |
| origin/main | نفس الـSHA | VERIFIED |
| شجرة tracked | نظيفة | VERIFIED |
| untracked | 8 مجموعات أدلة/مدخلات | PRESERVED |
| stashes | 0 | VERIFIED |
| worktrees | main + recovery temp | VERIFIED |
| فروع محلية | `main` + `recovery/visual-noscroll-20261211` | VERIFIED |
| فروع بعيدة | main + إصلاحان patch-equivalent | VERIFIED |
| PRs مفتوحة | 0 | VERIFIED |
| refs محفوظة | 65 (review/recovery/cline/codex) | PRESERVED |

آخر 8 commits على main: `6654aa3b` (docs evidence), `f924b259` (docs evidence),
`666ab7b1` (docs protection), `046294f9` (docs proofs), `6e2a5842` (Mishkat),
`6b97f537` (kids games), `0841fb2c` (travel passport), `4cc181e2` (GLB props).
آخر commit يغيّر runtime فعليًا قبل الـdocs هو `666ab7b1` وما قبله؛
`f924b259` و`6654aa3b` توثيق فقط بحسب سجل الكوميتات — لم يُنشر بعدهما.

## 4. الجودة والبناء

| البوابة | main | recovery branch |
|---|---|---|
| `npm run check` | PASS | PASS |
| `npm run test:p0` | PASS (exit 0) | **PASS 1,166/1,166** |
| `npm run build` | PASS (~47s) | PASS (1m23s) |
| `npm run lint` | 0 errors / 1 warning | 0 errors / 1 warning |
| `validate:sources` | PASS | لم يُعد تشغيله (لا تغيير بيانات) |
| CI | Quality + Visual Golden = success | لا CI للفرع بعد الدفع |

**ملاحظة صدق:** 1,166 اختبارًا لا تعني تغطية كل المنتج. الاختبارات عقدية
(contract tests) على الملفات والـregistries والـroutes، وليست E2E على كل
تفاعل أو كل viewport.

## 5. الإنتاج — ما يعمل فعلًا

| المسار | النتيجة | الدلالة |
|---|---|---|
| `/api/health` | 200 · `persistence:postgres` | الطبقة الخلفية حيّة |
| `/api/auth/methods` | 200 · password/passkey/biometric؛ Google/phone معطّلان | الواجهة يجب أن تعرض هذا فقط |
| `/api/content/surahs` | 200 · 114 | القرآن مخدوم |
| `/api/content/surahs/1/ayahs` | 200 · نص عربي | مسار app→storage→Postgres مثبت |
| `/api/content/hadith/collections` | 200 · 6 | المجموعات معرّفة |
| `/api/content/hadith/status` | 200 · 4 عينات · fullCorpusAvailable=false | الصدق مفعّل |
| `/api/content/hadith/search?q=mercy` | 200 · `[]` | البحث ليس كاملًا |
| `/api/content/library/search?q=history` | **503 ثم 200** | هشاشة cold-start محتملة |
| `/api/content/knowledge` | 200 · 11 | المحتوى الأساسي |
| `/api/auth/google/start` | 501 | غير مهيأ بصدق |
| `/api/daily-verse` | 410 | legacy معزول |
| `/sitemap.xml`, `/robots.txt` | 200 | SEO أساسي |

**غير مثبت:** SHA النشر، team/project، alias ownership، logs، migrations.
**غير مثبت:** أي عملية كتابة إنتاجية (لم تُنفّذ، وهذا مقصود).

## 6. البيانات — مصفوفة الحقيقة

| المجال | الحقيقة | الحالة |
|---|---|---|
| القرآن | 114 سورة / 6,236 آية؛ 31/31 تحقق عميق؛ idempotent import | VERIFIED |
| الترجمات | Yusuf Ali + Pickthall بمعرّفات متطابقة؛ QuranEnc ليس مكتسبًا | PARTIAL |
| الحديث (عميل) | 34,153 من 34,532 (379 فارغ مستبعد) | VERIFIED_READ |
| الحديث (DB) | 4 عينات تطويرية فقط | VERIFIED |
| السيرة | 206 سجلًا؛ 0/206 توقيع بشري | PARTIAL |
| المكتبة | 9,129 عملًا / 9,106 عربيًا / 58 تصنيفًا / 23 لغة — metadata فقط | PARTIAL |
| المخطوطات/IIIF | Gallica/QDL حجب تاريخي 403→502؛ لا فحص جديد | BLOCKED |
| الأطفال | 45 تكييفًا؛ 3 ألعاب؛ 0 أصل وسائط حقوقي | PARTIAL |
| الصوت | MP3Quran streaming-only؛ 0 كتاب صوتي rights-cleared | PARTIAL |
| المصادر | 21 مصدرًا / 13 حقوقًا / 59 عملًا / 150 نسخة / 20 سياسة | VERIFIED |
| العالم الحي | 7 GLB / 11,497,324B / 71,020 مثلث / 0 animations / 0 skins | VERIFIED |
| المعرفة | 11 مدخلًا | VERIFIED_READ |

## 7. البصريات والمراجع

- 11 golden معتمدًا بدقة 1672×941.
- 01–10 مطابقة بايت لنسخ RAR و`K:\New Folder`.
- 11 مطابق بصريًا (downscaled MAD 0.0) لـ`OWNER_PACK/01_PRIMARY_UI/08_children.png`
  — بوابة عائلية هادئة.
- المرجع الأحدث الذي أرفقه المالك (2026-12-11) هو
  `YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` — عالم أطفال vivid مختلف،
  MAD مقابل REF-11 = 76.03. توجيه المالك: «اريد هوه هي المرجع تماما».
- القياس الحالي: 81.1 home، 76.2 sources، 74.1 quran، 75.7 hadith (لقطة خطأ)،
  75.0 madinah، 68.4 hijrah، 78.5 ghazawat، 72.3 atlas، 73.2 timeline،
  69.7 personalities، 86.9 kids (لقطة تحميل/خطأ).
- **لا يوجد verdict 90/100 لأي قسم.** التاريخي فيه 5 verdicts فقط
  (hadith/kids/library/quran/sources).

## 8. الوظائف والتفاعل

- الـroutes الأساسية موجودة ومربوطة (60+ route).
- أنماط «زر بلا نتيجة» مستبعدة جزئيًا باختبارات contract، لكن لا E2E sweep.
- الإشعارات/الحساب/التقدم تعمل عبر واجهات، لكن دورة حياة الهوية الكاملة لم
  تُختبر ضد DB معزولة هذه الجلسة.
- المكتبة: لا كتاب فارغ كوعد مطلق؛ كل عمل يجب أن يعرض حالة توفر صادقة — هذا
  ما تفرضه الاختبارات، وليس كل سجل مضمون.

## 9. المعمارية

- **واجهة:** React 19 + Vite + TypeScript + wouter + TanStack Query +
  Radix + Framer Motion + Three.js (lazy).
- **خلفية:** Express 4 + Vercel Functions (`api/public.ts`, `api/gateway.ts`),
  Drizzle ORM + PostgreSQL (Supabase في الإنتاج، MemStorage في الاختبارات).
- **هوية:** JWT HS256 + passkey (`@simplewebauthn`) + Google OAuth (معطّل) +
  Phone OTP (معطّل) + identity store PostgreSQL.
- **بيانات:** ملفات JSON ضخمة في `client/public/data` + registries في
  `shared/` + جداول DB للـQuran/Hadith/knowledge/progress.
- **حدود:** لا message queue، لا shared rate limiter، لا APM، لا object
  storage للأصول الثقيلة.

## 10. الأمان

- HSTS مفعّل على الإنتاج (`max-age=63072000`).
- لا CSP / Permissions-Policy / X-Frame-Options في `vercel.json`.
- rate limiting في الذاكرة (per-instance) — ليس حدًا موزعًا.
- لا أسرار متعقبة في Git (يجب إعادة فحص التاريخ بأداة secrets).
- **حادث سابق:** GitHub PAT ظهر في تصدير محادثة. القيمة لم تُطبع هنا.
  الإجراء: تدوير فوري ومراجعة keyring وسجل الوصول.
- legacy demo endpoints = 410 (تحصين جيد).
- CORS الأصلي (native WebView) محكم باختبارات.

## 11. الأداء

- `review-gates` 10.54MB raw / 805.61KB gzip — أكبر خطر نقل.
- `index` 565KB / 182KB gzip؛ `quranCorpus` 668KB / 266.63KB gzip؛
  `three-runtime` 762KB / 195.86KB gzip.
- لا Lighthouse / Web Vitals / mobile network baseline هذه الجلسة.
- `/api/health` دافئ 0.5–1.8s تاريخيًا؛ cold start قد يفسر 503 المكتبة.

## 12. الإتاحة وRTL

- اختبارات contract تمنع مخالفات ARIA معروفة (kids grid، city listbox،
  contrast 0.75).
- لا axe sweep جديد، ولا فحص reduced-motion بصري، ولا قياس contrast آلي شامل.
- RTL افتراضي مدعوم؛ LTR موجود؛ لم تُختبر كل الشاشات بالعربية والإنجليزية.

## 13. Git والعمل الفريد

- لا عمل فريد غير محسوب داخل الفروع: الفرعان البعيدان مكافئان پاتشّيًا.
- 65 ref محفوظ (review/recovery/cline/codex) — تاريخي، لا يُحذف.
- `_recovery/PR-25` (CSS/scroll progress فريد) و`_recovery/PR-67` (OpenITI
  metadata 31.5MB) محفوظان ومحجوبان لحقوق/مراجعة.
- الفرع `recovery/visual-noscroll-20261211` صار أخضر ومدفوعًا، غير مدموج.
- untracked: `.qoder-input-files/` (2.43MB)، `.qoder-input-images/` (3.87MB)،
  `artifacts/preview/` (105.96MB)، `references/`،
  `artifacts/visual-parity-main-20261211/`، `knoux-vision/`،
  `SCORECARD-living-k...` (مشروع آخر)، وحزمة التدقيق هذه.

## 14. النشر والإصدار

| العنصر | القيمة | الحالة |
|---|---|---|
| آخر deployment موثّق | `dpl_Gz1uYjQE3LeAFQM8qwyKYoneeG7x` · production · READY | تاريخي |
| Source SHA موثّق | `666ab7b175d1d5962d15dbfeffa1be11f43bce3d` | تاريخي |
| تحقق Vercel الآن | لا token / لا project.json | BLOCKED_VERIFICATION |
| CI على HEAD | success | VERIFIED |
| نشر تغييرات جديدة | لم يحدث | NOT DONE |

## 15. الفجوات المصنفة

**P0 (تمنع الإعلان):** مرجع kids الجديد، no-scroll، اكتمال الحديث أو وسمه،
توقيع السيرة، حقوق الوسائط، تدوير الـPAT.
**P1 (تمنع الجودة العالية):** SHA النشر، parity pipeline، responsive matrix،
503 المتقطع، أمان الرؤوس/rate limit، قياس أداء حقيقي.
**P2 (تحسين):** IIIF، مكتبة أغنى، Noor، Daily/Audio، strict protection،
desktop/android builds.
**P3:** تنظيف وصيانة.

## 16. الحكم النهائي

- **كمنتج حيّ:** نعم، بدرجة جيدة، وبصدق بيانات أفضل من المتوقع.
- **كمنصة «مكتملة وموثقة»:** **لا** — الأدلة الحالية لا تسند هذا الادعاء.
- **كأساس للاستمرار:** نعم. الـbaseline نظيف، والاختبارات قوية، والفجوات
  معروفة وقابلة للتنفيذ.
