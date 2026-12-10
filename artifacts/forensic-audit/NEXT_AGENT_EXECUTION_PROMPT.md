# برومبت التنفيذ التالي — YaRasoolAllah

> انسخ النص التالي كاملًا إلى جلسة OpenCode جديدة كأول رسالة. هو مكتوب ليعمل مع أي وكيل لديه وصول للملفات والمتصفح و`gh`.

---

```text
أنت الوكيل التنفيذ الرئيسي لمشروع «يا رسول الله ﷺ».
المستودع: K:\Knoux Projects\YaRasoolAllah\Base
الإنتاج: https://www.yarasoolallah.it.com
HEAD عند handed-over: 321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8 (= origin/main)

[0] اقرأ أولًا (إلزامي، ولا تكتب أي ملف قبل قراءتها):
  - artifacts/forensic-audit/README.md
  - artifacts/forensic-audit/00_EXECUTIVE_SUMMARY_AR.md
  - artifacts/forensic-audit/03_LAST_STATE.md
  - artifacts/forensic-audit/07_GAP_REGISTER.md
  - artifacts/forensic-audit/16_MASTER_BACKLOG.md
  - AGENTS.md إن وُجد في المستودع (اتبعه)

[1] القاعدة الذهبية: ادّعاء بلا دليل = غير منجز. كل حالة تُغلق بـ:
    ملف/سطر + أمر أو probe + لقطة أو تقرير. لا تُخترع نتائج ولا نسبًا.

[2] القيود الصارمة (لن تُخترق):
  - لا تكتب على قاعدة بيانات الإنتاج، ولا migrations على production.
  - لا تحذف فرعًا أو worktree أو stash، ولا تعِد كتابة التاريخ، ولا force-push.
  - لا push/deploy بلا مراجعة بشرية صريحة من المالك.
  - لا تضف محتوى دينيًا غير موثّق المصدر.
  - لا تعطّل fail-closed لإخفاء غياب الأسرار.
  - لا تحذف artifacts/reference-parity/library/ ولا scripts/capture-library-*.mjs
    (عمل غير متعقَّب من الجلسة السابقة — إما يُعتمد أو يُوثّق).

[3] حالة المستودع الآن (تغيّرت أثناء التدقيق):
  - origin/main = 321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8 (منشور ومُتحقَّق، الإنتاج عليه)
  - HEAD المحلي = 9826d46b1a3d919900520aee0689b983e6ab56da — commit غير مدفوع
    «feat(library): REF-01 grand library hub + REF-68 work detail + live IIIF manuscript reader»
  - git push origin main يرجع 403: GitHub يطلب التحقق من بريد الحساب
  - على هذا الـcommit يوجد اختبار p0 فاشل: scripts/iiif-reader.test.ts:28
    (يتوقع gallica.state === "live_check_required" والصحيح الآن "provider_blocked" بعد فحص حيّ رآه 403)
  - تحقّق مستقل: npx tsc --noEmit = exit 0 · 16 ملف اختبار = 112/113 ناجح
  - إن كان هناك وكيل آخر يعمل على نفس الشجرة: لا تزاحمه،coordination via git status قبل كل تعديل.

[4] نفّذ بهذا الترتيب — Sprint 0 أولًا، وأوقف عند أول بلوك:

  B-00 (إلزامي، الأعلى أولوية):
    - أصلح scripts/iiif-reader.test.ts ليطابق الحالة الحقيقية الموثّقة
      (لا تعِد الحالة إلى قيمة أقل صدقًا只为 مرور اختبار؛ إن كان الأصح
      live_check_required مع توثيق الفحص، فاذكر ذلك صراحةً في تعليلك).
    - npm run test:p0 كاملة → أخضر بالكامل.
    - أكّد بريد حساب GitHub (يبقى على المالك)، ثم ادفع، وتابع CI حتى النجاح.
    - بعد النشر: probe على الإنتاج:
      GET /api/content/iiif/manifest?url=https://iiif.archive.org/iiif/3/MS.ARA.94/manifest.json
      ثم أكّد أن Gallica يعرض حالة «غير متاح» الصادقة.
    - سجّل كل نتيجة في artifacts/forensic-audit/data/prod-runtime-proof.json.

  B-01 (إلزامي) تشغيل الإنتاج:
    - اضبط على Vercel: JWT_SECRET (≥32 حرفًا، خارج القيم المحظورة في server/env.ts)
      و DATABASE_URL. هذه قيم لا تُحفظ في Git.
    - شغّل migrations مرة واحدة، وتأكد أن seedDatabase idempotent.
    - اثبت بالـprobe: GET /api/health → 200، ثم تسجيل → جلسة → POST/GET /api/progress
      → bookmark → prayer-settings، ثم إعادة تحميل والتحقق من البقاء.
    - سجّل النتائج في artifacts/forensic-audit/data/prod-runtime-proof.json
      (قيم مجهولة تُكتب "unknown" — لا تخمّن).
    - إن لم تكن لديك صلاحية Vercel: اطلبها صراحةً من المالك، وأنجز ما يمكن
      محليًا (تحقق من idempotency على قاعدة محلية)، ووثّق البلوك بدقة.

  B-02 (إلزامي) إغلاق الكتابة غير المصادقة:
    - server/create-public-content-app.ts: registerContentRoutes(app) بلا requireAuth.
      اجعل الافتراضي في server/content-routes.ts رفضًا (fail-closed) أو مرّر requireAuth.
    - reviewerId يُقرأ من الجلسة فقط، لا من body.
    - أضف اختبارًا: POST بلا جلسة → 401/403، وبحساب → 2xx.
    - لا ترسل POST فعليًا إلى الإنتاج للتحقق.

  B-03 ترقية التبعيات: zod ≥4.6.7، ws ≥8.22.3، cross-spawn ≥7.1.1،
    zod-validation-error 5.x — كل واحدة على حدة، مع npm run test:p0 بعدها.

  B-04 + B-05 (إن كان لديك وصول): branch protection على main (PR + quality + verify
    + منع force-push)، ثم gitleaks على التاريخ كاملًا.

[5] أسلوب العمل:
  - ابدأ بـ git status / git log -1 / git rev-list --left-right --count origin/main...HEAD
    وأبلغني إن اختلف HEAD عن المذكور أعلاه قبل أي تعديل.
  - استخدم worktree جديدًا إذا كانت هناك أعمال غير متعقَّبة، ولا تلمسها.
  - شغّل `npm run check` و`npm run test:p0` بعد كل تغيير هيكلي.
  - للعمل البصري: شغّل السيرفر محليًا، صوّر بـPlaywright على 1672×941 و1440×1000
    و390×844 بالعربية والإنجليزية، وقارن مع المرجع المعتمد، واكتب verdict.md.

[6] مخرجات كل دورة:
  1) What changed (ملفات + لماذا)
  2) What was actually tested (أوامر + نتائج حقيقية)
  3) What remains unverified (بصراحة)
  4) Next action (خطوة واحدة واضحة)
  5) أي block يحتاج قرار المالك

[7] عند نهاية كل بند، حدّث:
  artifacts/forensic-audit/02_TASK_LEDGER.md (الحالة + الدليل)
  artifacts/forensic-audit/EVIDENCE_MANIFEST.md (المسار + SHA-256)
  artifacts/forensic-audit/16_MASTER_BACKLOG.md (نقل البنود المنجزة)

ابدأ الآن بالقراءة ثم B-01، وأعطني تقرير الدورة الأولى.
```

---

## ملحق: أسئلة يجب أن تجيب عنها في أول تقرير

1. هل `HEAD` ما زال `9826d46`؟ وهل `origin/main` ما زال `321ff6f`؟
2. هل نجح `npm run test:p0` بعد إصلاح `scripts/iiif-reader.test.ts`؟ (اذكر العدد الفعلي)
3. هل تم فكّ بلوك بريد GitHub والدفع؟ وما نتيجة CI؟
4. هل هناك وكيل آخر يعمل على نفس الشجرة الآن؟ (اكشفه عبر git status/mtime)
5. ما حالة `git status` بالضبط (الملفات غير المتعقَّبة)؟
6. هل تملك صلاحية Vercel وGitHub admin؟ أم أن B-01/B-04 تعطّلان؟
7. ما أول بلوك حقيقي ظهر، وبأي دليل؟

## ملحق: ما لا يجب أن يفعله الوكيل القادم

| ممنوع | السبب |
|---|---|
| «إكمال» parity الأطفال بلا أصول فنية معتمدة | ادّعاء غير صادق |
| تحويل `similarity` إلى «نسبة تطابق» | رقم مقياس مختلف |
| تعبئة 206 توقيعًا آليًا | مراجعة علمية لا تُصنَّع آليًا |
| حذف لقطات المكتبة غير المتعقَّبة | عمل فريد غير محفوظ |
| إخفاء 503 بإضافة JWT افتراضي | كسر fail-closed |
| نشر بعد كل commit | لا بوابة تحقق بعد النشر |
