# التسجيلات المعلقة (Pending Integrations)

| # | التكامل | المتغير الناقص (الاسم فقط، لا القيمة) | الحالة | التأثير | الإجراء المؤقت |
|---|----------|--------------------------------------|--------|--------|--------------|
| 1 | Supabase كتابة (تقدم الأطفال، نقاط، شارات) | `SUPABASE_DATABASE_URL` موجود للقراءة فقط (READ ONLY). لا متغير كتابة إضافي. | Class A — خارجي | لا يمكن كتابة `progress_events` / `points_ledger` / `child_badges` إلى Supabase السحابي من العميل مباشرة. | التقدم يُحفظ محليًا عبر `localStorage` (zائر) باستخدام `client/src/core/local-store.ts`؛ المزامنة عند تسجيل الدخول تُربط لاحقًا عبر RPC آمن عندما يصبح writable متاحًا ومفحوصًا. |
| 2 | Supabase Storage bucket (أعمال المرسم World 05) | `SUPABASE_STORAGE_BUCKET` (اسم دلو) | Class A — خارجي | لا توجد دلو Raising للأعمال الفنية. | World 05 يعمل محليًا (تصدير PNG محلي، تصدير بدون رفع) حتى يتوفر دلو مع RLS. |
| 3 | تلاوة القرآن مرخصة (صوت) | `QURAN_AUDIO_SOURCE` / مفتاح مزود التلاوة | Class A — خارجي | لا تلاوة صوتية موثقة مرفقة بعد. | World 01 يستخدم نص القرآن الموثق (Tanzil) والنصوص المكتوبة؛ الصوت يُضاف عندما يتوفر مصدر مرخص. |
| 4 | بناء الإنتاج على Windows | `npm run build` (vite minify) | Class B — بيئي | esbuild minify ينهار بـ Go panic على Windows مع ملفات البيانات الكبيرة. | `npx vite build --minify false` + `npx esbuild server/index.ts` ينجحان؛ البناء على CI (Linux) موصى به للإنتاج. |
| 5 | النشر عبر GitHub Actions (`Deploy Production`) | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (أسماء فقط) | Class A — خارجي | الـ workflow يتخطى خطوة النشر عندما تكون الأسرار غير مهيأة (يسجل notice ولا ينشر). النشر الفعلي يحدث عبر Vercel Git integration عند push إلى `main`. | تم التحقق يدويًا أن bundle الإنتاج الحالي يحوي شيفرة `fd010f62` (راجع `docs/baseline-report.md` §10)؛ يُستكمل التحقق الآلي للـ SHA عند إضافة الأسرار. |

**قاعدة:** لا يُوقف أي تعليق خارجي تنفيذ العوالم المتبقية. كل عالم يُكمَّل وظيفيًا محليًا وتُدوّن تبعيته الخارجية هنا.
