# تدقيق CI/CD

**HEAD:** `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` · **تاريخ الفحص:** 2026-12-09

---

## 1) الـworkflows

| Workflow | الملف | التشغيل | المهلة |
|---|---|---|---|
| Quality Gates | `.github/workflows/quality.yml` | push + PR إلى `main` | 20 دقيقة |
| Visual Golden Verify | `.github/workflows/visual-golden-verify.yml` | push + PR إلى `main` | 20 دقيقة |

### Quality Gates — الخطوات الفعلية

1. `npm ci`
2. `npm run test:p0` — **~120 ملف اختبار** (auth, security, kids, hadith, quran, library, IIIF, atlas, seerah, accessibility…)
3. `npm run check` (tsc)
4. `npm run test:mushaf`
5. `npm run lint` (client/server/api/shared/scripts)
6. `npm run validate:sources`
7. `npm run validate:kids-youtube`
8. `npm run build`
9. **Library reading + audiobook gate browser smoke** — يشغّل السيرفر بـ`JWT_SECRET` مؤقت و`ALLOW_EPHEMERAL_PERSISTENCE=1`، ويشغّل Chromium ضد `http://127.0.0.1:3000/library`
10. رفع أثر `library-reading-smoke`
11. `git diff --check origin/main...HEAD`

### Visual Golden Verify — الخطوات الفعلية

1. `npm ci`
2. `npm run check`
3. `npm run validate:sources`
4. `npm run build`
5. تشغيل السيرفر بـenv مؤقت
6. `scripts/smoke-visual-golden.mjs` عبر Google Chrome/Chromium
7. رفع أثر `visual-golden-smoke`
8. `git diff --check origin/main...HEAD`

---

## 2) نتيجة HEAD

| Workflow | Run ID | النتيجة | المدة |
|---|---|---|---|
| Quality Gates | `48341427517` | **success** | ~4m20s |
| Visual Golden Verify | `48341427617` | **success** | ~4m20s |

Check-runs على الـcommit: `quality: success`, `verify: success`.

---

## 3) ماذا يثبت CI فعلًا؟

**يثبت:**
- أن ~120 عقدًا آليًا يمر على هذه اللقطة.
- أن TypeScript نظيف.
- أن البناء ينجح.
- أن lint/source-governance/YouTube registry سليمة.
- أن smoke متصفح حقيقي يفتح `/library` ويصوّر.
- أن لقطات visual-golden تُنتَج.
- أن الشجرة بلا مشاكل whitespace.

**لا يثبت:**
- أن الإنتاج مضبوط (env) — CI يستخدم `JWT_SECRET` مؤقتًا و`ALLOW_EPHEMERAL_PERSISTENCE=1`.
- أن كل راوتر محمّل في Vercel (404 QuranEnc مرّ من غير اكتشاف).
- أن البحث الخادمي يعيد نتائج (DB CI ephemeral).
- أن IIIF يعمل (لا اتصال بمزوّد في الاختبار).
- أن الأداء ضمن ميزانية (لا قياس حجم).
- أن الأمن خالٍ من ثغرات التبعيات (لا `npm audit`).
- أن parity البصري مقيس (visual-golden smoke يتحقق من الوجود/اللقطات لا من التشابه).

---

## 4) فجوات CI/CD

| # | الفجوة | الأثر | الإصلاح |
|---|---|---|---|
| C1 | لا خطوة `npm audit`/SCA | ثغرة critical تمر | إضافة audit مع حد أقصى |
| C2 | لا ميزانية حجم حزمة | 12MB chunk يمر | فشل عند تجاوز الحد |
| C3 | لا اختبار «mount parity» | 404 إنتاجي يمر | مقارنة راوترات create-app/create-public |
| C4 | لا smoke على الإنتاج بعد النشر | env المفقود لم يُكتشف | خطوة post-deploy probe |
| C5 | CI يعتمد env مؤقتًا | نجاح لا يعني قابلية الإنتاج | إضافة job «production config contract» |
| C6 | لا اختبار تبعية الشبكة الخارجية | IIIF/Gallica يفشل بصمت | اختبار مزوّد بديل/fallback |
| C7 | لا branch protection | يمكن دمج فاشل | ruleset |
| C8 | لا cache للأصول الثقيلة | CI أبطأ من اللازم | تحسين لاحق |

---

## 5) النشر (CD)

| البند | الواقع |
|---|---|
| المزوّد | Vercel (Production) |
| الربط | تلقائي مع push إلى `main` |
| آخر نشر | `8414777447` — SHA `321ff6f0fa59` — 2026-12-09T15:53Z |
| Build command | `npm run build` (Vite + esbuild للـserver) |
| Serverless API | `api/public.ts` مع `maxDuration: 60` |
| Health بعد النشر | **503** — لا gate يمنع نشرًا غير مضبوط |
| Rollback | متاح عبر Vercel، غير موثّق في المستودع |

**الخلاصة:** CI أخضر وجودة العقود جيدة، لكن **CD بلا بوابة تحقق بعد النشر**؛ ولذلك وصل نشر بلا env صالح إلى الإنتاج وظهر كـ503 دون أن يوقفه شيء.
