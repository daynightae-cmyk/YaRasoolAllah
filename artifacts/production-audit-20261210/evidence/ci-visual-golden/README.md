# CI — Visual Golden Verify: كسر سابق وإصلاحه

**التاريخ:** 2026-12-11

## الواقع المقيس (GitHub Actions API، مستودع عام)

| SHA | Quality Gates | Visual Golden Verify |
|---|---|---|
| `a0cb18e4` | success | **success** |
| `017aea31` (P0-01: media gate + lazy catalog) | success | **failure** |
| `bd8a7b71` (أساس هذه الجلسة) | success | **failure** |
| `df454e7b` (P0-01b) | success | **failure** |
| `3395dfae` (P0-02/04/05/06/07) | success | **failure** |

الخطوة الفاشلة: `Capture live visual golden screenshots`.

## السبب

`017aea31` جعل `KidsTVRoom` (الذي يملك الكتالوج القابل للتشغيل ~670KB) يُركَّب
عند فتح «عالم القصص» فقط:

```tsx
<div id="kids-tv-room" hidden={world !== "stories"}>
  {world === "stories" ? <Suspense …><KidsTVRoom …/></Suspense> : null}
</div>
```

لكن حالة الاختبار `kids-transport-1440-rtl` كانت تفتح `/kids` وتنتظر
`[aria-label="ريموت مسرح النور"]` مباشرة — فتنتهي المهلة. الاختبار لم يُحدَّث مع
تغيّر السلوك، فانكسر CI منذ ذلك الـSHA.

إعادة الإنتاج محليًا قبل الإصلاح:
`Error: Timed out waiting for kids-transport-1440-rtl theatre remote`.

## الإصلاح

`scripts/smoke-visual-golden.mjs` — الحالة تفتح المسرح كما يفعله الزائر:

```js
{ name: "kids-transport-1440-rtl", path: "/kids", …, openTvRoom: true, assertTransportEnabled: true }
```

```js
if (item.openTvRoom) {
  await waitFor(session, 'document.querySelector(\'[data-kids-card="video"]\') !== null', …, 200);
  await evaluate(session, 'document.querySelector(\'[data-kids-card="video"]\').click(); true');
}
```

لم يُغيَّر سلوك المنتج ولا بوابة الأداء — فقط الاختبار صار يفتح ما يجب فتحه قبل
أن يحكم على أزرار الريموت.

## التحقق المحلي

```powershell
$env:CHROME_PATH="…\chrome.exe"; $env:VISUAL_BASE_URL="http://127.0.0.1:3000"
node scripts/smoke-visual-golden.mjs
```

| التشغيل | النتيجة |
|---|---|
| `SMOKE_CASES=kids-transport-1440-rtl` | `{"ok":true,"captured":1}` |
| المجموعة الكاملة | `{"ok":true,"captured":44}` |
