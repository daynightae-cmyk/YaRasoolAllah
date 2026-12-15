# 06_SCORECARD.md — بطاقة تقييم المنصة
## Ya Rasool Allah · 2026-12-15

> **نظام التسعير:** 14 محور × 5 نقاط = 70 كحد أقصى، لكن **سقف 60 مع P0** (أي P0 مفتوح يسقف الدرجة الكلية بـ 60).
> **الدرجات:** 5=ممتاز، 4=جيد، 3=مقبول، 2=يحتاج عمل، 1=حرج، 0=فشل.

---

## المحاور والدرجات

| # | المحور | الدرجة (5) | التبرير (مختصر) | P0s المؤثرة |
|---|--------|------------|-------------------|-------------|
| 1 | **Git Health** | 1 | HEAD 8a/46b؛ 17 recovery/*؛ main خلف؛ 0 tags للملفات المهمة | T01-001, T01-002 |
| 2 | **Unique Work Preservation** | 2 | 92 مسار UNIQUE_DIVERGED؛ 4 فروع بنفس الـ4 commits؛ _recovery محجوبة حقوق | T03-001, T03-002, T03-006 |
| 3 | **Build System** | 2 | بناء ينجح لكن chunks ضخمة (10.5 MB review-gates، 3.7 MB index)؛ لا sourcemaps | T07-001, T07-002 |
| 4 | **Type Safety** | 3 | check/lint أخضر؛ لكن 28 `as any`، 2 dangerouslySetInnerHTML، child_process | T05-001, T05-002, T05-003 |
| 5 | **Test Honesty** | 4 | 1181 اختبار، 1 فشل فقط (multilingual closure)، 0 skipped، 0 .only | T06-001 |
| 6 | **Runtime Performance** | 1 | Bundles ضخمة → LCP/INP risk؛ dev 11s، HMR 3.5s؛ three.js في أول تحميل | T08-004, T08-001 |
| 7 | **Dev Loop Velocity** | 3 | check/lint/test/build كلها ضمن الميزانية؛ لكن dev/HMR أبطأ من الهدف | T08-003, T08-002 |
| 8 | **Visual Fidelity** | 2 | أدلة بصرية موجودة لكن no-scroll unverified؛ Seerah 3D ثقيل؛ RTL/manual only | T09-001, T09-002, T09-003 |
| 9 | **Accessibility** | 2 | لا skip link، لا main landmark، clickable divs، focus-visible gaps؛ lang/rtl صحيح | T10-001, T10-002, T10-003 |
| 10 | **Security** | 1 | **6 إشارات حمراء P0/P1**: NVIDIA rate-limit، JWT revocation، RLS، SSRF، CSRF، deps | T11-001..004, T11-005 |
| 11 | **Data Integrity** | 1 | Hadith corpus gap، Seerah 0/206 signed، media 0 rights، QuranEnc NOT_ACQUIRED | T12-001..004, T12-005 |
| 12 | **API Contracts** | 2 | 47 routes، CORS/Zod/errors جيد؛ لكن AI rate-limit، revocation، RLS، SSRF، dev endpoint | T13-001..005 |
| 13 | **CI/CD & Deploy** | 1 | **Prod SHA unverified**، آخر deploy أقدم من main، HEAD CI not run، secrets gap | T14-001..003, T14-007 |
| 14 | **Documentation Truth** | 1 | MASTER_EXECUTION_PROMPT baseline منقضي P0؛ SCORECARD مشروع آخر؛ ملفات مفقودة | T15-001..003, T15-004 |

---

## المجموع والنتيجة

| المعيار | القيمة |
|----------|--------|
| **مجموع الدرجات الخام** | 27 / 70 |
| **P0s مفتوحة** | 8 (Git, Unique Work, Security×4, Data×2, CI/CD, Docs) |
| **السقف مع P0** | 60 |
| **الدرجة النهائية** | **27 / 60** |
| **التقييم** | **CONDITIONAL** — المنصة تعمل (production healthy) لكن لديها P0 blockers تمنع ادعاء "مكتملة وموثقة" |

---

## تفصيل P0s الثمانية

| # | P0 | المسار | الوصف | التأثير |
|---|----|-------|--------|---------|
| 1 | Git | T01-001 | HEAD 8a/46b behind origin/main | عمل فريد معزول؛ drift خطر |
| 2 | Unique Work | T03-001 | 92 مسار UNIQUE_DIVERGED غير مدموج | فقدان عمل محتمل |
| 3 | Security | T11-001 | NVIDIA Assistant بلا rate-limit | استنفاد الحصة/التكلفة |
| 4 | Security | T11-002 | JWT بلا إبطال (12h TTL) | توكن مسروق = وصول مطول |
| 5 | Security | T11-003 | RLS معطّل في PostgreSQL | لا دفاع ثاني؛ تسرب بيانات |
| 6 | Security | T11-004 | SSRF محتمل في ingestion (Jina) | وصول metadata داخلي |
| 7 | Data | T12-001 | Hadith corpus 34k local-only، DB empty | UI تعرض بيانات غير موجودة في API |
| 8 | Data | T12-002 | Media 0 rights-cleared | لا وسائط قابلة للخدمة |
| 9 | CI/CD | T14-001 | Production SHA غير قابل للتحقق | لا يمكن إثبات تكافؤ النشر |
| 10 | Docs | T15-001 | MASTER_EXECUTION_PROMPT baseline كاذب | وكلاء يعملون على واقع خاطئ |

> ملاحظة: P0s الأمن والبيانات والـCI/CD والوثائق = 8 إجمالية (بعضها مشترك بين مسارات).

---

## خارطة الطريق للإصلاح (مستخلصة من النتائج)

1. **WP-00** شبكة أمان: bundle جديد + tag + أرشفة BACKUP items
2. **WP-01** دمج كل UNIQUE_* حسب MergeOrder (16 فاصلًا)
3. **WP-02** مسح BUILD_OUTPUT/CACHE/EMPTY (733 MB)
4. **WP-R1** Security P0s: NVIDIA rate-limit + JWT revocation + RLS + SSRF validation
5. **WP-R2** Data P0s: Hadith corpus import مع حقوق/مراجعة + media rights clearance
6. **WP-R3** CI/CD: Vercel token + deploy origin/main + verify SHA
7. **WP-R4** Docs: تحديث MASTER_EXECUTION_PROMPT baseline الحالي
8. **WP-R5** Performance: Code-split review-gates (10.5 MB) + lazy-load quranCorpus/three.js
9. **WP-R6** Accessibility: skip link + main landmark + focus-visible + clickable divs
10. **WP-R7** Visual: no-scroll verification + Seerah 3D optimization + RTL automation
11. **WP-R8** Repo unification: single data source + sync script + gitignore artifacts
12. **WP-R9** Git hygiene: fast-forward main + tag milestones + gc --aggressive
13. **Gate** التحقق: `npm run check && npm run lint && npm run test:p0 && npm run build`
14. **Gate** النشر: `HEAD == origin/main` + CI green + Vercel deployment proof
15. **Report** REPAIR_CLOSED target=YRA status=PASS