# 08 — INTEGRATION AUDIT
## التكاملات الفعلية: ما يعمل، وما هو معلّق، وما هو محجوب

**القياس:** 2026-12-11T19:03Z + قراءة الـregistries والكود.
**القاعدة:** «مذكور في الكود» ≠ «مفعل في الإنتاج». كل صف يحمل حالة.

---

## 1. API الإنتاج

| التكامل | المسار | الحالة | الدليل |
|---|---|---|---|
| Health | `/api/health` | **LIVE** | 200 · persistence=postgres |
| Auth methods | `/api/auth/methods` | **LIVE** | password/passkey/biometric true؛ google/phone false |
| Passkey | `/api/auth/passkey/*` | **LIVE (مُعلن)** | WebAuthn rpID إنتاجي؛ دورة كاملة لم تُختبر هنا |
| Google OAuth | `/api/auth/google/*` | **DISABLED** | `/start` = 501 · `configured:false` |
| Phone OTP | `/api/auth/phone/*` | **DISABLED** | `smsProvider:none` |
| Quran surahs | `/api/content/surahs` | **LIVE** | 114 · 24,508B |
| Quran ayahs | `/api/content/surahs/1/ayahs` | **LIVE** | نص عربي · 1,540B |
| Hadith collections | `/api/content/hadith/collections` | **LIVE** | 6 · 3,475B |
| Hadith status | `/api/content/hadith/status` | **LIVE/HONEST** | 4 samples · fullCorpusAvailable=false |
| Hadith search | `/api/content/hadith/search` | **LIVE/DEGRADED** | `q=mercy` → `[]`؛ النتائج من 4 عينات فقط |
| Library search | `/api/content/library/search` | **LIVE/FLAKY** | 503 مرة ثم 200؛ metadata-only |
| Knowledge | `/api/content/knowledge` | **LIVE** | 11 مدخلًا · 12,345B |
| Sitemap/robots | `/sitemap.xml`, `/robots.txt` | **LIVE** | 200 |
| IIIF proxy | `/api/iiif/*` | **CODE + ALLOWLIST** | لا مسبار جديد؛ تاريخيًا 403→502 |
| Legacy demo | `/api/daily-verse` … | **410 QUARANTINED** | `DEMO_ENDPOINT_REMOVED` |

**ملاحظة 503:** أول استدعاء لبحث المكتبة أعاد 503 (108B)، ثم 200 (1,390B)
بعد ثوانٍ. هذا يمنع وسم المكتبة `STABLE`؛ يحتاج timeout/retry/instrumentation.

## 2. المصادر والمحتوى

| المصدر | نوع التكامل | الحقوق | الحالة |
|---|---|---|---|
| Tanzil Uthmani | corpus مثبت `1.1` | نص قرآني، شروط Tanzil | **ACQUIRED / LIVE** |
| Yusuf Ali + Pickthall | ترجمات public-domain | متوافق | **ALIGNED** |
| QuranEnc (tafsir/translations) | API display only؛ لا bundle | attribution + عدم تعديل | **PARTIAL** — لا ادعاء ingestion |
| Hadith — fawazahmed0 | client JSON 34,153 | Unlicense | **CLIENT CORPUS** |
| Hadith — DB | 4 samples | review-pending | **DEV SAMPLES ONLY** |
| OpenITI | release `cfc4157a…`؛ 150 نسخة | public-domain historical + version review | **METADATA + بعض النصوص** |
| Open Library | search metadata | metadata | **LIVE metadata-only** |
| Internet Archive/Perseus | external links | **RIGHTS_UNCLEAR** | **روابط فقط، لا قراءة داخلية** |
| Gallica/QDL | IIIF allowlist | item-by-item | **BLOCKED تاريخيًا** |
| MP3Quran | streaming API | streaming only؛ rehost forbidden | **PARTIAL** |
| kids YouTube | embed رسمي بقناة معروفة | embed | **CONFIGURED/EMBED** |
| Media assets | `mediaAssetRegistry=[]` | — | **0 CLEARED** |

## 3. ما هو «تكامل وهمي» يجب ألا يُدّعى

1. **«بحث الحديث الكامل»** — غير موجود في DB. الفهرس الكامل في العميل فقط.
2. **«QuranEnc مدمج»** — الـregistry يصف API display؛ لا إثبات استيراد.
3. **«المكتبة تقرأ كل الكتب»** — metadata + بعض نصوص OpenITI؛ لا PDFs.
4. **«IIIF يعمل»** — allowlist موجود، لكن المزودين حجبوا تاريخيًا.
5. **«الوسائط مكتملة»** — صفر أصل rights-cleared.
6. **«Google/Phone جاهزان»** — معطلان إنتاجيًا.
7. **«كل زر يعمل»** — لا E2E sweep؛ توجد contract tests فقط.

## 4. عقود التكامل المُختبَرة

- `server/auth.test.ts` — register/login/demo rejection.
- `server/content-routes-auth.test.ts` — حماية الكتابة.
- `server/public-route-contract.test.ts` — المسارات العامة.
- `server/iiif.test.ts` + `server/iiif-mount.test.ts` — allowlist وحدود.
- `scripts/mp3quran-stream.test.ts` — streaming فقط.
- `scripts/quranenc-translations.test.ts` — عرض API، لا bundle.
- `scripts/hadith-corpus-integrity.test.ts` — 34,153 و379 مستبعد.
- `scripts/media-review-integrity.test.ts` — 0 assets.
- `scripts/native-api-origin.test.ts` — CORS للأصل الأصلي.

## 5. الفجوات ذات الأولوية

| # | الفجوة | الأثر | الإجراء |
|---|---|---|---|
| I-01 | DB لا يحوي الفهرس الكامل | بحث حديث ضعيف | استيراد corpus مع حقوق/مراجعة، أو وسم local-only صريح |
| I-02 | 4 samples تُعرض كأنها مجموعة | خطر تضليل | إبقاء `fullCorpusAvailable=false` + UI صريح |
| I-03 | مكتبة 503 متقطع | تجربة سيئة | timeout + retry + مؤشر حالة |
| I-04 | لا shared rate limiter | إساءة استخدام | Upstash/Redis أو حد platform |
| I-05 | IIIF محجوب | مخطوطات ناقصة | مزود بديل + كاش manifests |
| I-06 | 0 وسائط حقوقية | Noor/Media ناقص | حقوق قبل أي عرض |
| I-07 | Google/phone معطلان | طرق دخول أقل | إعداد المالك أو إخفاء كامل |

## 6. الحكم

التكاملات **أساسية لكنها ليست كاملة**: القرآن والهوية والمصادر تعمل بصدق؛
الحديث والمكتبة والوسائط والمخطوطات جزئية أو محجوبة. أي وصف للمنصة يجب أن
يعكس هذه الدرجات، لا أن يسطّحها إلى «كل شيء يعمل».
