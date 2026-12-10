# P0-02 — كتالوج المكتبة: ترويسات التخزين المؤقت

**التاريخ:** 2026-12-11 · **الأساس:** `bd8a7b7` (قبل التغيير)

## الواقع المقيس في الإنتاج (قبل أي تغيير)

```
curl -s -D - -o NUL -H "Accept-Encoding: br, gzip" https://www.yarasoolallah.it.com/data/library-catalog.v1.json
```

| المسبار | النتيجة |
|---|---|
| `Accept-Encoding: br, gzip` | **200 · `Content-Encoding: br` · 899,160B · 1.00s** |
| `Accept-Encoding: gzip` | 200 · 917,416B · 0.91s |
| `Accept-Encoding: identity` | 200 · 10,775,801B · 3.76s |
| `Cache-Control` | **`public, max-age=0, must-revalidate`** |

**تصحيح صريح لسجل الأوديت:** E-52/E-53 (2026-12-10) سجّلا «بلا Content-Encoding».
القياس اليوم يُظهر أن الإنتاج يضغط الآن (br). البند المتبقي من معيار القبول هو
`max-age=0` فقط.

## الإصلاح

`vercel.json` — كتلة `headers` جديدة (الـrewrites لم تُمسّ):

```json
{ "source": "/data/(.*)",
  "headers": [{ "key": "Cache-Control",
                "value": "public, max-age=3600, stale-while-revalidate=86400" }] }
```

الخادم self-hosted يخدم نفس المسار بـ`public, max-age=3600` أصلًا
(`server/static-json.ts` + `server/index.ts`)، فالتطابق محفوظ.

## معيار القبول

| البند | الحالة |
|---|---|
| أول تحميل `/library` ≤ 1MB مضغوط | ✅ مقيس: 899,160B br |
| `Content-Encoding` موجود | ✅ مقيس: `br` |
| `max-age` ليس 0 | ✅ بعد النشر — يُتحقق منه بـ`curl` على الإنتاج |

## ما لم يُنفَّذ (حدود صادقة)

- **لا sharding للكتالوج**: الملف 10.7MB الخام يبقى كما هو؛ الضغط يجعله 0.9MB.
  التفكيك (index + shards) مؤجل لأنه يمسّ 5 اختبارات تقرأ الملف الأحادي
  (`library-shelf-facade`, `library-reader-truth`, `library-stacks`,
  `library-3d-halls`, `core-wings-source-truth`) و3 مستهلكين في العميل.
- **لا `immutable` للحزم المهشّرة**: `/assets/` يخلط مخرجات Vite المهشّرة مع
  أصول `client/public/assets` غير المهشّرة (GLB)، فالقاعدة العامة خطر؛ يلزم
  أولًا فصل المسارين أو قاعدة بالامتداد تُختبر على نشر تجريبي.

## إعادة الإنتاج

```powershell
curl -s -D - -o NUL -H "Accept-Encoding: br, gzip" https://www.yarasoolallah.it.com/data/library-catalog.v1.json
curl -s -o NUL -H "Accept-Encoding: br, gzip" -w "size=%{size_download} time=%{time_total}`n" https://www.yarasoolallah.it.com/data/library-catalog.v1.json
```
