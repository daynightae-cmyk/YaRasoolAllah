# P0-07 — sitemap + robots

**التاريخ:** 2026-12-11 · **الأساس:** `bd8a7b7`

## المشكلة المقيسة

`/sitemap.xml` = **404** في الإنتاج، و`client/public/robots.txt` بلا سطر `Sitemap:`.

## الإصلاح

1. `client/public/sitemap.xml` جديد — 30 مسارًا عامًا على
   `https://www.yarasoolallah.it.com` (النطاق غير المسبوق بـwww يرد 308 إلى www).
   بلا `<lastmod>` — لا تواريخ مخترعة.
2. `client/public/robots.txt` — أُضيف `Sitemap: https://www.yarasoolallah.it.com/sitemap.xml`.

المسار المرقّط مستثنى من catch-all في `vercel.json` (`.*\\.`)، فيُخدم الملف
كأصل ثابت لا كـSPA shell.

## الاختبار الجديد

`scripts/sitemap-contract.test.ts` (مضاف إلى `npm run test:p0`):

- الملف well-formed (`<?xml …>` + `urlset` + `</urlset>`، عدد `<url>` = عدد `<loc>`).
- كل URL مطلق على أصل الإنتاج، بلا query، وبلا تكرار.
- **كل مسار في الـsitemap معلَن في `client/src/App.tsx`** (يُقرأ الملف نفسه، لا
  قائمة يدوية) — يمنع إعلان URL ميت.
- لا مسار خاص: `/access` · `/login` · `/dashboard` · `/content-management` ·
  `/media-review` · `/bab-alsamaa-settings`.
- `robots.txt` يشير إلى الـsitemap.

`npm run test:p0` = **1128/1128**.

## ما لم يُنفَّذ

- **حماية `main` (branch protection)**: `BLOCKED_OWNER` — `gh` غير مُصادق في هذه
  البيئة، وتفعيل الحماية يتطلب صلاحية مالك المستودع. الفحوص المطلوب تفعيلها:
  `quality` (Quality Gates) و`verify` (Visual Golden Verify)؛
  `verify-public-contracts` path-filtered ولا يصلح كـrequired check.
- **إثبات SHA النشر على Vercel**: `BLOCKED_VERIFICATION` — لا `VERCEL_TOKEN`.
- لا JSON-LD ولا canonical/OG (P1-06).
