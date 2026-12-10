# تدقيق Git والمستودع والنشر

**لقطة:** 2026-12-09 21:0x +0400 (مع تحديث متزامن عند 21:48 — §8) · **المسار:** `K:\Knoux Projects\YaRasoolAllah\Base`

---

## 1) الهوية والارتباط البعيد

| العنصر | القيمة |
|---|---|
| Remote `origin` | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` |
| النوع | **public** |
| الفرع الافتراضي على GitHub | `main` |
| المصادقة | `gh` مسجّل باسم `daynightae-cmyk` |
| HEAD | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` |
| origin/main | نفس الـSHA |
| ahead / behind | `0 / 0` |
| شجرة العمل | 12 ملفًا غير متعقَّب فقط (تدقيق + لقطات + سكربتان) |

---

## 2) الفروع وworktrees وstash

| النوع | العدد | التفصيل |
|---|---|---|
| فروع محلية | 1 | `main` |
| فروع بعيدة | 1 | `origin/main` (+ `origin/HEAD`) |
| Worktrees | 1 | الرئيسي فقط |
| Stash | 0 | لا يوجد |
| عمليات Git جارية | 0 | لا merge/rebase/cherry-pick |

**لا يوجد أي عمل فريد محبوس في فرع.** كل ما نُفِّذ واعتُمد موجود على `main`.

---

## 3) الوسوم والـ refs الخاصة

| النوع | العدد | أمثلة |
|---|---|---|
| Tags | 2 | `absorbed/seerah-production-closure-24e2325f` (2026-11-21), `pre-reconcile-20261119` (2026-11-15) |
| `refs/recovery/*` | 50 | أرشيف `forensic-20261102` |
| `refs/cline/*` | 7 | checkpoints |
| `refs/codex/*` | 3 | turn-diffs |

**تقييم:** هذه الـ refs ليست فروع عمل نشطة؛ هي آثار أدوات (Cline/Codex/استرداد) لا تُدفع عادةً. لا خطر فقدان عمل منها، لكنها تساهم في حجم `.git` **816.7 MB**.

---

## 4) تاريخ الـ commits

| المقياس | القيمة |
|---|---|
| إجمالي الـ commits على `main` | **686** |
| أول commit | `1bfa84a` — 2026-09-23 «chore: import Al-Mubeen legacy baseline…» |
| توزيع شهري | سبتمبر 319 · أكتوبر 2 · نوفمبر 205 · ديسمبر 160 |

**توزيع المؤلفين:**

| المؤلف | العدد |
|---|---|
| `knoux x` | 383 |
| `Forensic Audit <audit@yarasoolallah.local>` | 259 |
| `daynightae-cmyk` | 80 |
| `TRAE Parent` | 16 |
| `daynightae-cmyk` (بريد مشوّه `2.9334805e+08…`) | 8 |
| `KNOUX Execution` | 7 |
| `overnight-agent` | 6 |
| `Amp` | 4 |
| آخرون | <4 |

**ملاحظة:** العدد الكبير من commits باسم `Forensic Audit` أثر لأدوات آلية سابقة، وليس مؤلفًا بشريًا. هذا يجعل `git log` أقل فائدة للتتبع البشري، لكنه لا يؤثر على صحة الشجرة.

**آخر 10 commits (متسلسلة، تدل على وتيرة العمل):**

```
321ff6f 2026-12-09 feat(hadith): rebuild /hadith … six-collection corpus
1c90a8b 2026-12-09 docs(evidence): keep the kids REF-05 before/after parity captures
6bb9190 2026-12-09 fix(kids): keep the story garden reachable from the dashboard explore rail
17655ad 2026-12-09 feat(kids): rebuild the REF-05 kids world from measured geometry and live DOM
e41cf50 2026-12-09 docs(handoff): autonomous reference-parity execution contract
dacacf0 2026-12-09 feat(assets): absorb the owner reference pack and visual-eval records into main
0913b91 2026-12-09 feat(seerah-world): pinnate palms, coherent rocks, butte horizons…
a23833d 2026-12-08 merge(kids): fold the 45-story reading transformation into main
674748a 2026-12-08 merge(batch3): fold the work-sadi-tafsir honest null-state into main
e148ec1 2026-12-08 feat(seerah): stone fortress builder, imported-prop runtime and 3D assets
```

---

## 5) GitHub: الإعدادات والحماية

| الفحص | النتيجة | الأثر |
|---|---|---|
| Branch protection على `main` | **404 — غير مفعّلة** | أي push مباشر يصل الإنتاج بلا مراجعة |
| Required checks | لا يوجد | CI قد يفشل بعد الدمج |
| Open PRs | 0 | لا عمل معلّق |
| آخر PR مدموج | #136 | الدورة السابقة أُغلقت |
| Actions Secrets | **لا شيء** | لا يمكن ضبط env عبر Actions |
| Actions Variables | **لا شيء** | نفس السبب |
| Releases | لا توجد | لا إصدار موسوم |

**توصية فورية:** تفعيل protection على `main` يتطلب: PR إلزامي، نجاح `quality` و`verify`، ومنع force-push. هذا إجراء إعدادات لا كود.

---

## 6) النشر (Vercel)

| Deployment ID | البيئة | SHA | الوقت |
|---|---|---|---|
| `8414777447` | Production | `321ff6f0fa59` | 2026-12-09T15:53:20Z |
| `8402477673` | Production | `6bb919047459` | 2026-12-09T07:16:14Z |
| `8402126688` | Production | `17655ade5f68` | 2026-12-09T06:56:14Z |
| `8396647945` | Production | `e41cf50597d2` | 2026-12-09T01:24:51Z |
| `8396334804` | Production | `dacacf08e7ce` | 2026-12-09T01:07:19Z |
| `8393065737` | Production | `0913b91b3e14` | 2026-12-08T22:18:20Z |

النشر الحالي يطابق HEAD. الواجهة تُخدَم، لكن `/api/health` = 503 لأن متغيرات البيئة غير مضبوطة في المشروع. **ملاحظة:** غياب Secrets على GitHub لا يعني غيابها على Vercel؛ لكن النتيجة الفعلية (503) تثبت أن Vercel نفسه لا يملك `JWT_SECRET`/`DATABASE_URL` وقت الفحص.

---

## 7) CI على HEAD

| Workflow | Run ID | النتيجة |
|---|---|---|
| Quality Gates | `48341427517` | **success** (~4m20s) |
| Visual Golden Verify | `48341427617` | **success** |

Check-runs على الـcommit نفسه: `quality: success`, `verify: success`.

---

## 8) فحص النظافة والأسرار (نطاق محدود)

| الفحص | النتيجة |
|---|---|
| `.env` متعقَّب؟ | لا. فقط `.env.example` |
| أنماط مفاتيح (`sk-…`, `oc_sk_…`, `AKIA…`, private keys) في ملفات متعقَّبة غير توثيقية | **لا نتائج** |
| ملفات `.env.*` متعقَّبة | لا (`.gitignore` يغطي `.env`, `.env.*` مع استثناء المثال) |
| لقطات/سكربتات غير متعقَّبة | 12 ملفًا (معلنة) |

**حدود الفحص:** البحث النصي لا يغطي الأسرار المخزّنة في تاريخ Git القديم ولا في الصور/الملفات الثنائية. الجلسات القديمة ذكرت «Exposed sk- API key»؛ لم يظهر المفتاح في الشجرة الحالية، لكن **يجب** إجراء فحص تاريخ كامل (`gitleaks`/`trufflehog`) قبل الإطلاق، والتأكد من إبطال أي مفتاح تسرّب سابقًا.

---

## 9) المخاطر المرتبطة بـGit

| # | الخطر | الشدة | المعالجة |
|---|---|---|---|
| G1 | لا branch protection | عالية | تفعيل ruleset قبل أي عمل جماعي |
| G2 | `.git` بحجم 816.7 MB | متوسطة | `git gc`/فحص الأصول الكبيرة؛ لا حذف تاريخ بلا تفويض |
| G3 | 50 ref أرشيفية | منخفضة | أرشفة اختيارية، ليست حاجة عاجلة |
| G4 | commits آلية كثيرة تُربك التتبع | منخفضة | توحيد هوية الأدوات مستقبلًا |
| G5 | عمل جلسة أخيرة غير متعقَّب | متوسطة | إما يُعتمد أو يُوثّق كأثر |
| G6 | إعادة كتابة/force-push محتملة | عالية | ممنوعة بلا تفويض صريح وخطة استرداد |

---

## 10) الحكم

**Git سليم ومتزامن، ولا يوجد عمل فريد ضائع.** النواقص إعدادات (protection/secrets) وأثر أدوات، وليست مشاكل في سلامة المستودع. أكبر خطر تشغيلي هو أن أي push مباشر إلى `main` يُنشر تلقائيًا على الإنتاج بلا بوابات مراجعة.

---

## 11) ⚠️ تحديث متزامن (21:48 → 22:16 +0400): commits محلية غير مدفوعة

| البند | القيمة |
|---|---|
| commits جديدة | 3 متتالية: `9826d46` (21:48 مكتبة + مصدر IIIF) · `4f2e54a` (22:01 المصادر REF-02/REF-21) · `4504093` (22:16 القرآن REF-03/REF-63) |
| الحالة | **ahead 3 / behind 0** — لم يُدفع أيٌّ منها |
| سبب عدم الدفع | `git push origin main` → **403** — GitHub يطلب التحقق من بريد الحساب (`daynightae-cmyk`) |
| الأثر | الإنتاج ما زال على `321ff6f`؛ CI لم يعمل على هذه الـcommits؛ الميزات الجديدة **غير منشورة** |
| تعديلات غير محفوظة | `docs/evidence/BLOCKERS_20261209.md` (+1 سطر) · `scripts/capture-library-detail.mjs` · `artifacts/knowledge-engine/` (10 وثائق جديدة) |
| `9826d46` بالتفصيل | 20 ملفًا · +1,781/−14 · 9 لقطات «بعد» + `verdict.md` + `02-after-metrics.json` + `LibraryWorkDetail.tsx/.module.css` + تعديلات `server/iiif.ts` و`shared/iiif.ts` و`client/.../services/iiif.ts` + `server/iiif.test.ts` + `scripts/capture-library-parity.mjs` |

**ما تحقّقتُ منه مستقلًا عن هذا الـcommit:**
- `npx tsc --noEmit` → **exit 0**.
- 16 ملف اختبار (مكتبة/IIIF/حديث) → **113 اختبارًا · 112 ناجح · 1 فاشل**: `scripts/iiif-reader.test.ts:28` (يتوقع `live_check_required` لـGallica بعد أن صار `provider_blocked`).
- `/api/content/iiif/manifest?url=…iiif.archive.org…` محليًا → **200** بمانيفست 188KB.
- مراجعة `server/iiif.ts`: إضافة `iiif.archive.org` إلى allowlist، وترقية HTTP→HTTPS **محصورة** في روابط الحقوق المعروفة — لا إضعاف في حارس SSRF.

**الخلاصة:** الشجرة نفسها سليمة، لكن هناك **commit جاهز تقنيًا وغير قابل للنشر** بسبب حساب GitHub، و**حزمة p0 حمراء** يجب إصلاحها قبل أي دفع.
