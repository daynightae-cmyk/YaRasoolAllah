# 04 — ARCHITECTURE MAP
## خريطة المعمارية والمسارات والبيانات

---

## 1. الطبقات

```
[Browser / PWA / Capacitor WebView / Electron]
        │
        ├── React 19 + Vite + TypeScript
        │     ├── wouter routes (60+)
        │     ├── visual-golden shell (header 66px + sidebar 175px + stage)
        │     ├── TanStack Query + local JSON data
        │     └── Three.js lazy chunks (GLB worlds)
        │
        ├── /api/*  → Vercel rewrite
        │     ├── /api/public  → public content app (Quran, Hadith, Library…)
        │     └── /api/*       → gateway → Express app (auth, storage, IIIF)
        │
        ├── Express 4 (server/)
        │     ├── auth: JWT HS256, passkey, Google (off), phone (off)
        │     ├── storage: Drizzle ORM + PostgreSQL / MemStorage (tests)
        │     ├── content routes + reviews + assistant
        │     └── IIIF proxy + legacy 410 quarantine
        │
        └── PostgreSQL (Supabase in production)
              ├── quranSurahs / quranAyahs
              ├── hadithCollections / hadithRecords (4 samples)
              ├── knowledgeEntries / contentReviews
              ├── users / identities / passkeys
              └── progress / reading state
```

## 2. مداخل النشر

| الملف | الدور |
|---|---|
| `api/public.ts` | Vercel Function للمحتوى العام؛ rewrites `/api/content/*` |
| `api/gateway.ts` | Vercel Function للـAPI العام (Express handler) |
| `api/[...path].ts` | fallback |
| `server/index.ts` | تشغيل Express محليًا/إنتاجيًا |
| `server/create-app.ts` | تركيب التطبيقات |
| `server/create-public-content-app.ts` | تطبيق المحتوى العام |
| `vercel.json` | rewrites + cache headers؛ 60s maxDuration للـpublic |

## 3. الواجهة

- **Shell:** `client/src/visual-golden/components/shell/InstitutionShell.tsx`
  + `InstitutionSidebar.tsx` + `InstitutionHeader.tsx`.
- **Home:** `client/src/visual-golden/pages/HomePage.tsx`
- **Visual golden pages:** Quran, Hadith, Seerah, Atlas, Relationships, Kids,
  Library, Sources, Noor, Daily, Audio…
- **الأطفال:** `visual-golden/pages/KidsPage.tsx`, `KidsTVRoom`, `KidsWorldScene`,
  `KidsFeaturedStories`, `KidsFamilyActivities`, ألعاب `ColoringStudio`,
  `KidsQuizGarden`, `StoryTheatre`.
- **الحركة:** Framer Motion + CSS tokens؛ reduced-motion عبر
  `useEffectiveMotion`.

## 4. خريطة المسارات (مختصرة)

| العائلة | المسارات |
|---|---|
| الدخول | `/access`, `/login` |
| الرئيسية | `/`, `/home` |
| السيرة | `/who-is-muhammad`, `/who-is-muhammad/:chapter`, `/seerah`, `/seerah/world`, `/seerah/database`, `/seerah/terrain`, `/seerah/aws`, `/relationships`, `/atlas`, `/prophetic-day`, `/24-hours` |
| القرآن | `/quran`, `/tafsir`, `/quran-audio`, `/daily-verse` |
| الحديث | `/hadith`, `/sunnah` |
| المكتبة | `/library`, `/library/work/:workId`, `/digital-library`, `/books`, `/sources` |
| الأطفال | `/kids`, `/kids/library`, `/children-tv` |
| الوسائط | `/noor`, `/media-theater`, `/media-review`, `/audio` |
| اليوم/العبادة | `/daily`, `/prayer-guide`, `/daily-reminders`, `/calendar`, `/digital-tasbih`, `/qibla-compass` |
| المعرفة | `/islamic-knowledge`, `/five-pillars`, `/women-in-islam`, `/basirah`, `/al-mufti-al-mubeen`, `/ai-assistant` |
| الإدارة | `/dashboard`, `/content-management`, `/islamic-ai-management`, `/bab-alsamaa-settings` |

## 5. المصادر والـregistries

| الملف | المحتوى |
|---|---|
| `shared/source-registry.ts` | 21 مصدرًا + rights ledger + provider resources |
| `shared/knowledge-registry.ts` | works / versions / provider policies / media assets (0) |
| `shared/evidence-contract.ts` | حالات الأدلة والتسميات |
| `client/public/data/hadith/index.json` | 34,153 حديثًا (6 مجموعات) |
| `client/public/data/quran/*` | corpus + ترجمات |
| `_data-staging/00_MASTER_INDEX` | جرد staging + SHA |

## 6. الهوية والتخزين

- **JWT:** HS256؛ `getJwtSecret` يفشل مغلقًا عند غياب السر.
- **Passkey:** `@simplewebauthn/server` + browser؛ rpID إنتاجي
  `yarasoolallah.it.com`.
- **Biometric:** مُعلَن مفعّلًا (WebAuthn platform authenticator).
- **Google:** كود موجود (`server/auth-google.ts`) لكن غير مهيأ؛ `/start` 501.
- **Phone:** كود موجود لكن `smsProvider=none`؛ معطّل بصدق.
- **Identity store:** `PgIdentityStore` في الإنتاج (عبر health + عقد الاختيار)
  و`MemStorage`/ملف في الاختبارات.
- **Sessions:** cookie + JWT؛ لا Redis.

## 7. البيانات والحدود

| المجال | المصدر الفعلي | الحد |
|---|---|---|
| Quran | Postgres (tanzil) | 114/6,236 |
| Hadith | Postgres 4 samples + client JSON 34,153 | لا search كامل |
| Library | Open Library/OpenITI metadata + `_data-staging` | لا نصوص/PDFs |
| Seerah | بيانات محلية/DB | 206 سجلًا، 0 توقيع |
| Media | `mediaAssetRegistry = []` | 0 حقوق |
| Worlds | 7 GLB static | 0 animation/rig |
| Audio | MP3Quran streaming | لا إعادة استضافة |

## 8. المخاطر المعمارية

1. **حجم البيانات في العميل:** `visual-golden` 155MB و`data` 48.68MB — يجب
   تقسيم/تحميل عند الطلب، لا حزم كل شيء.
2. **حدود Vercel:** 60s maxDuration وcold starts؛ لا worker دائم.
3. **Rate limit في الذاكرة:** لا يعمل عبر instances.
4. **ازدواج مصادر الحديث:** client corpus vs DB samples — قرار منتج مطلوب.
5. **IIIF proxy:** يعتمد مزودين خارجيين محجوبين تاريخيًا.
6. **`review-gates` chunk:** 805KB gzip — أثر مباشر على FCP/LCP.

## 9. ما لم يُفحص

- Android build / Capacitor runtime.
- Electron packaging.
- DB migrations الحقيقية على Supabase.
- Vercel runtime logs / build metadata.
- PWA offline behavior.
