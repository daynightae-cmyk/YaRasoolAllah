# YaRasoolAllah — SOURCE REGISTER

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Based on:** `shared/source-registry.ts` (28 sources), `shared/knowledge-registry.ts` (65 works, 158 versions, 22 provider policies), live Jina verification of key providers  

---

## 1. SOURCE CLASSIFICATION LEGEND

| Status | Meaning |
|--------|---------|
| ✅ **CLEARED** | Rights decision `cleared` or `api_only` with production-ready resource |
| ⚠️ **NEEDS REVIEW** | Rights decision `needs_review`, `rights_review_pending`, or `item_by_item_review` |
| 🚫 **BLOCKED** | Rights decision `blocked`, `development_only`, or `reference_only` for production |
| 📦 **DEVELOPMENT ONLY** | Explicitly marked for development use only |

---

## 2. QURAN SOURCES

### 2.1 Tanzil Uthmani-min v1.1 — **CLEARED** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-tanzil-uthmani-min-1-1-acquired` |
| **Provider** | Tanzil Project |
| **Kind** | `primary_text` |
| **Canonical URL** | `https://tanzil.net/download/` |
| **Version** | `1.1-uthmani-min` |
| **Artifact SHA-256** | `2F531F9B1FC886DF06297D1A9D5D521FB1FA8A777CA68B3E1CB3E2491FDAD6AC` |
| **Checked At** | 2026-09-24T17:00:00+04:00 |
| **Editorial Status** | `verified` |
| **Rights Decision** | `cleared` |
| **License** | Tanzil Text License (CC BY 3.0 equivalent — verbatim copies, attribution required) |
| **License URL** | `https://tanzil.net/docs/Text_License` |
| **Attribution** | "Tanzil Project (tanzil.net)" / Arabic: "النص القرآني: مشروع تنزيل (tanzil.net)" |
| **Permissions** | `apiAccess: forbidden`, `caching: allowed`, `streaming: forbidden`, `offline: allowed`, `redistribution: allowed`, `commercial: allowed` |
| **Integration Mode** | `DOWNLOAD_ALLOWED` (file) |
| **Production Ready** | ✅ Yes |
| **Coverage** | 114 surahs / 6,236 verses — **complete mushaf** |
| **Notes** | Immutable artifact acquired and checksum-verified. Text is verbatim; no modifications permitted. Used as the sole Arabic Quran text in platform. |

### 2.2 Tanzil Uthmani v1.1 (Candidate) — **NEEDS REVIEW** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `src-tanzil-uthmani-1-1-candidate` |
| **Provider** | Tanzil Project |
| **Kind** | `primary_text` |
| **Canonical URL** | `https://tanzil.net/download/` |
| **Version** | `1.1-candidate-not-acquired` |
| **Rights Decision** | `needs_review` |
| **Blocker** | Artifact not acquired; license terms snapshot not saved; checksum not verified |
| **Notes** | Candidate entry only. Not usable until artifact downloaded, checksummed, and terms snapshotted. |

### 2.3 Quran Foundation Content API v4 — **NEEDS CREDENTIALS** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `src-quran-foundation-api` |
| **Provider** | Quran Foundation |
| **Kind** | `primary_text` |
| **Canonical URL** | `https://api.quran.foundation/content/api/v4` |
| **Version** | `v4` |
| **Rights Decision** | `needs_review` |
| **License URL** | `https://api-docs.quran.foundation/legal/developer-terms/` |
| **Credentials Required** | ✅ Yes (OAuth2 Client Credentials) |
| **Credentials Configured** | ❌ No |
| **Integration Mode** | `DIRECT_API` |
| **Production Ready** | ❌ No |
| **Prelive Limitation** | Only Surahs 1 & 2 available in prelive environment |
| **Production Access** | Granted immediately on Backend/server app creation in Developer Console |
| **Notes** | Requires project registration, OAuth2 credentials, and per-resource rights ledger entries for each translation/recitation. Not yet integrated. |

### 2.4 AlQuran Cloud Translations API — **CLEARED (API_ONLY)** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-alquran-cloud-translations` |
| **Provider** | AlQuran Cloud / Islamic Network |
| **Kind** | `translation` |
| **Canonical URL** | `https://api.alquran.cloud/v1/` |
| **Version** | REST v1 |
| **Rights Decision** | `api_only` |
| **License URL** | `https://alquran.cloud/terms-and-conditions` |
| **Credentials Required** | ❌ No (keyless) |
| **Credentials Configured** | ✅ Yes (backend proxy) |
| **Integration Mode** | `DIRECT_API` |
| **Production Ready** | ✅ Yes |
| **Allowlist** | `en.sahih`, `fr.hamidullah`, `ur.jalandhry` |
| **Attribution** | "Translation via AlQuran Cloud; translator named per edition" |
| **Permissions** | `apiAccess: allowed`, `caching: forbidden`, `streaming: forbidden`, `offline: forbidden`, `redistribution: forbidden` |
| **Notes** | Live per-surah fetch via backend. No corpus bundling. Translator attribution shown in reader. |

### 2.5 QuranEnc Translations — **CLEARED** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-quranenc-translations` |
| **Provider** | QuranEnc.com |
| **Kind** | `translation` |
| **Canonical URL** | `https://quranenc.com/en/home/api` |
| **Versions** | `english_rwwad 1.0.19`, `urdu_junagarhi 1.1.3` |
| **Rights Decision** | `cleared` |
| **License URL** | `https://quranenc.com/en/home/api` |
| **Attribution** | "Translation source: QuranEnc.com; publisher/translator shown per edition" |
| **Permissions** | `apiAccess: allowed`, `caching: allowed`, `streaming: forbidden`, `offline: unknown`, `redistribution: allowed`, `commercial: unknown` |
| **Integration Mode** | `CACHE_ALLOWED` |
| **Production Ready** | ✅ Yes |
| **Notes** | QuranEnc explicitly permits download and republication if text unmodified, source credited, version shown, transcript info retained, updates followed, no inappropriate ads. Arabic Quran text remains separate Tanzil resource. |

### 2.6 QuranEnc Al-Muyassar Tafsir — **CLEARED (API_ONLY)** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-quranenc-muyassar-tafsir` |
| **Provider** | QuranEnc.com |
| **Kind** | `commentary` |
| **Canonical URL** | `https://quranenc.com/ar/browse/arabic_moyassar` |
| **Version** | Live API metadata |
| **Rights Decision** | `api_only` |
| **Integration Mode** | `DIRECT_API` |
| **Production Ready** | ✅ Yes |
| **Attribution** | "QuranEnc.com · التفسير الميسر" |
| **Permissions** | `apiAccess: allowed`, `caching: forbidden`, `streaming: forbidden`, `offline: forbidden`, `redistribution: forbidden` |
| **Notes** | Live API display only. No corpus bundle/cache. Plain-text rendering. Visible version/last-update metadata from API. |

---

## 3. HADITH SOURCES

### 3.1 Sunnah.com API — **NEEDS CREDENTIALS** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `src-sunnah-api` |
| **Provider** | Sunnah.com |
| **Kind** | `hadith` |
| **Canonical URL** | `https://sunnah.stoplight.io/docs/api/` |
| **Rights Decision** | `needs_review` |
| **Credentials Required** | ✅ Yes (API Key via `X-API-Key` header) |
| **Credentials Configured** | ❌ No |
| **Integration Mode** | `DIRECT_API` |
| **Production Ready** | ❌ No |
| **Coverage** | Partial — only collections Sunnah.com chooses to expose |
| **Notes** | Requires API key (request via GitHub issue). Must attribute grade to named assessor. Rights review required before production ingestion. No scraping permitted. |

### 3.2 Dorar Reference — **EXTERNAL LINK ONLY** 🚫

| Property | Value |
|----------|-------|
| **Source ID** | `src-dorar-reference` |
| **Provider** | Dorar |
| **Kind** | `hadith` |
| **Canonical URL** | `https://dorar.net/hadith` |
| **Rights Decision** | `rights_review_pending` |
| **Integration Mode** | `EXTERNAL_LINK` (metadata only) |
| **Production Ready** | ❌ No |
| **Notes** | Editorial/reference lookup only. No API contract. No corpus ingestion. |

### 3.3 Six Canonical Collections (Metadata Only) — **DEVELOPMENT SAMPLES**

| Collection | Compiler | Death (AH) | Total Hadith | Platform Status |
|------------|----------|------------|--------------|-----------------|
| Sahih al-Bukhari | Al-Bukhari | 256 | 7,563 | `isAvailable: false` |
| Sahih Muslim | Muslim ibn al-Hajjaj | 261 | 3,033 | `isAvailable: false` |
| Sunan Abu Dawud | Al-Sijistani | 275 | 5,274 | `isAvailable: false` |
| Jami' al-Tirmidhi | Al-Tirmidhi | 279 | 3,956 | `isAvailable: false` |
| Sunan al-Nasa'i | Al-Nasa'i | 303 | 5,758 | `isAvailable: false` |
| Sunan Ibn Majah | Ibn Majah | 273 | 4,341 | `isAvailable: false` |

**Development Samples (4):** All marked `content_availability: development_sample`, `editorial_review_status: editorial_review_pending`, provenance: "سجل تطوير محلي؛ بيانات الطبعة والمقابلة الخطية غير مثبتة بعد."

---

## 4. BOOK / MANUSCRIPT SOURCES (OpenITI)

### 4.1 OpenITI RELEASE (Pinned Bibliographic Metadata) — **VERIFIED** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-openiti-release-pinned` |
| **Provider** | OpenITI |
| **Kind** | `catalog_metadata` |
| **Canonical URL** | `https://github.com/OpenITI/RELEASE/tree/cfc4157a3cf2054c0888f133970a4eaa3e22e58c` |
| **Version** | `cfc4157a3cf2054c0888f133970a4eaa3e22e58c` (immutable commit) |
| **Checked At** | 2026-09-24T17:00:00+04:00 |
| **Editorial Status** | `verified` |
| **Notes** | Fixed reference for work records and digital version identifiers. Bibliographic verification only; full text and edition rights reviewed per version. |

### 4.2 OpenITI Historical Full Texts (Pinned) — **CLEARED** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-openiti-historical-texts-pinned` |
| **Provider** | OpenITI |
| **Kind** | `primary_text` |
| **Canonical URL** | Same as above |
| **Version** | Same immutable commit |
| **Rights Decision** | `cleared` |
| **License** | OpenITI public-domain policy for historical texts dated 1900 or earlier |
| **License URL** | `https://openiti.org/docs/Copyright_Questions.html` |
| **Attribution** | "Open Islamicate Texts Initiative (OpenITI), pinned RELEASE commit" |
| **Permissions** | `apiAccess: allowed`, `caching: allowed`, `streaming: forbidden`, `offline: unknown`, `redistribution: allowed`, `commercial: unknown` |
| **Integration Mode** | `CACHE_ALLOWED` |
| **Production Ready** | ✅ Yes |
| **Reader Budget** | 32 MiB max decoded text |
| **Works Registered** | 65 works across seerah, history, tafsir, hadith, adab |
| **Digital Versions** | 158 versions pinned to same commit |
| **Notes** | Only texts dated ≤1900 CE covered by public-domain claim. Modern editions excluded. Scholarly review of edition/text still pending per work. |

### 4.3 OpenITI Metadata (Candidate) — **NEEDS REVIEW** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `src-openiti-metadata-candidate` |
| **Provider** | OpenITI |
| **Kind** | `catalog_metadata` |
| **Rights Decision** | `needs_review` |
| **Notes** | Unpinned version. Must pin commit and save terms before ingestion. |

---

## 5. AUDIO SOURCES

### 5.1 MP3Quran.net Streaming API — **CLEARED** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-mp3quran-streaming` |
| **Provider** | MP3Quran.net |
| **Kind** | `audio_recording` |
| **Canonical URL** | `https://www.mp3quran.net/ar/api/2` |
| **Version** | API v3 / provider policy checked 2026-09-25 |
| **Checked At** | 2026-09-25T11:35:00+04:00 |
| **Editorial Status** | `verified` |
| **Rights Decision** | `cleared` |
| **License** | MP3Quran published site-use permission |
| **License URL** | `https://www.mp3quran.net/ar/privacy` |
| **Attribution** | "MP3Quran.net" |
| **Permissions** | `apiAccess: allowed`, `caching: allowed`, `streaming: allowed`, `offline: unknown`, `redistribution: allowed`, `commercial: unknown` |
| **Integration Mode** | `DIRECT_API` (streams from provider) |
| **Production Ready** | ✅ Yes |
| **Notes** | Provider explicitly permits visitors/developers to copy site material or use site links. Audio remains hosted by MP3Quran. No local re-hosting. No fabricated duration/reciter/riwayah claims. |

### 5.2 EveryAyah — **NEEDS LICENSE REVIEW** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `provider-everyayah` (in provider policy registry) |
| **Provider** | EveryAyah |
| **Domain** | `audio` |
| **Rights State** | `needs_license_review` |
| **Content Availability** | `catalog_only` |
| **Notes** | No recordings bundled. License review required per recitation/resource. |

### 5.3 QuranicAudio — **EXTERNAL LINK ONLY** 🚫

| Property | Value |
|----------|-------|
| **Source ID** | `provider-quranic-audio` |
| **Provider** | QuranicAudio |
| **Rights State** | `external_link_only` |
| **Content Availability** | `external_link_only` |
| **Notes** | External discovery link only pending recording-level permission. |

### 5.4 LibriVox Arabic Audiobooks — **NEEDS REVIEW** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `src-librivox-audiobooks-candidate` |
| **Provider** | LibriVox |
| **Kind** | `audio_recording` |
| **Rights Decision** | `needs_review` |
| **License** | LibriVox public-domain policy — US-cleared; non-US status requires verification |
| **License URL** | `https://librivox.org/pages/public-domain/` |
| **Notes** | Human-read recordings split by chapter. No production streaming until item-level review proves recording, reader, edition, and legal jurisdiction. |

### 5.5 Quran Foundation Audio — **NEEDS CREDENTIALS** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | Part of `src-quran-foundation-api` |
| **Provider** | Quran Foundation |
| **Kind** | `audio_recording` |
| **Rights State** | `needs_credential` |
| **Notes** | Separate rights ledger required per recitation resource. |

---

## 6. MAP / GEOGRAPHIC SOURCES

| Provider | Source ID | Rights State | Content Availability | Notes |
|----------|-----------|--------------|---------------------|-------|
| OpenStreetMap | `provider-osm` | `cleared_with_attribution` | `catalog_only` | ODbL — attribution + share-alike. No dataset bundled. Public tile servers not production entitlement. |
| Natural Earth | `provider-natural-earth` | `cleared_with_attribution` | `catalog_only` | Public domain. Candidate physical context; not bundled. |
| GeoNames | `provider-geonames` | `cleared_with_attribution` | `catalog_only` | CC BY. Modern place-names. Not evidence of historical military positions. |
| NASADEM | `provider-nasadem` | `needs_license_review` | `catalog_only` | Candidate terrain relief. Requires NASA Earthdata auth. Not acquired. |

**All map sources:** Modern geographic context only. **No historical military positions claimed.**

---

## 7. MANUSCRIPT / MEDIA INSTITUTIONS (All ITEM-BY-ITEM REVIEW)

| Institution | Provider ID | Rights State | Production Assets |
|-------------|-------------|--------------|-------------------|
| Qatar Digital Library | `provider-qdl` | `item_by_item_review` | 0 |
| BnF Gallica | `provider-gallica` | `item_by_item_review` | 0 |
| Library of Congress | `provider-loc` | `item_by_item_review` | 0 |
| Internet Archive | `provider-ia` | `item_by_item_review` | 0 |
| Wikimedia Commons | `provider-commons` | `item_by_item_review` | 0 |
| British Library | `provider-british-library` | `item_by_item_review` | 0 |
| NYPL Digital Collections | `provider-nypl` | `item_by_item_review` | 0 |

**Status:** All are **candidate institutions only**. Zero production assets registered. IIIF manifests from Gallica/QDL currently return HTTP 403/502 via server proxy (per `BLOCKERS_20261209.md`).

**Working IIIF source:** BULAC Qur'an manuscript via Internet Archive IIIF (Presentation API v3, 468 folios, Public Domain Mark 1.0) — added as live-checkable source.

---

## 8. CHILDREN'S CONTENT SOURCE

### 8.1 Platform-Original Adaptations — **EDITORIAL REVIEW PENDING** ⚠️

| Property | Value |
|----------|-------|
| **Source ID** | `src-children-original-adaptations` |
| **Provider** | YaRasoolAllah editorial studio |
| **Kind** | `educational_adaptation` |
| **Version** | `2026-09-23` |
| **Editorial Status** | `editorial_review_pending` |
| **Adaptation Label** | `platform_original_not_a_direct_quote` |
| **Depiction Policy** | `no_prophetic_depiction` |
| **Production Label** | `platform_original` |
| **Stories Registered** | 45 (5 modules) |
| **Age Bands** | 6-8, 9-12, 13-15 |
| **Source References** | Each story links to `sourceIds` (e.g., Bukhari Adab, Nawawi Riyad) |
| **Review Status** | All `scholarly_review_pending` |
| **Notes** | Explicitly NOT direct quotes. Educational adaptations with age-appropriate language. No prophetic depiction. External channel credit requires signed permission + public URL + source registry row. |

---

## 9. DAILY / UTILITY SOURCES

### 9.1 AlAdhan Prayer Times API — **API_ONLY** ✅

| Property | Value |
|----------|-------|
| **Source ID** | `src-aladhan-api` |
| **Provider** | AlAdhan |
| **Kind** | `provider_policy` |
| **Canonical URL** | `https://aladhan.com/prayer-times-api` |
| **Version** | `v1` |
| **Rights Decision** | `verified` (api_only) |
| **Production Use** | Live calculation with visible method attribution. No claim of universal single-method correctness. |
| **Attribution** | "Prayer calculations: AlAdhan API" |

---

## 10. DEVELOPMENT-ONLY SOURCES (NEVER PRODUCTION)

| Source ID | Provider | Kind | Rights Decision | Purpose |
|-----------|----------|------|-----------------|---------|
| `src-quran-development-sample` | Local | `internal_development_sample` | `development_only` | Limited Quran sample for dev; forbidden for production |
| `src-library-development-catalog` | Local | `catalog_metadata` | `reference_only` | Bibliographic index + external links only |

---

## 11. SOURCE REGISTER SUMMARY

| Category | Total | Cleared | Needs Review | Blocked/Dev Only |
|----------|-------|---------|--------------|------------------|
| Quran (text) | 3 | 2 | 1 | 0 |
| Quran (translation/tafsir) | 3 | 3 | 0 | 0 |
| Hadith | 3 | 0 | 2 | 1 |
| Books (OpenITI) | 3 | 2 | 1 | 0 |
| Audio | 5 | 1 | 3 | 1 |
| Maps | 4 | 3 | 1 | 0 |
| Manuscript Institutions | 9 | 0 | 9 | 0 |
| Children's Content | 1 | 0 | 1 | 0 |
| Daily/Utility | 1 | 1 | 0 | 0 |
| Development-only | 2 | 0 | 0 | 2 |
| **TOTAL** | **34** | **12** | **18** | **4** |

---

## 12. ATTRIBUTION REQUIREMENTS (Production)

| Source | Required Attribution |
|--------|---------------------|
| Tanzil Quran | "النص القرآني: مشروع تنزيل (tanzil.net)" / "Quran text: Tanzil Project (tanzil.net)" |
| AlQuran Cloud Translations | "Translation via AlQuran Cloud; translator named per edition" |
| QuranEnc Translations | "Translation source: QuranEnc.com; publisher/translator shown per edition" |
| QuranEnc Al-Muyassar | "QuranEnc.com · التفسير الميسر" |
| MP3Quran Audio | "Audio stream: MP3Quran.net" |
| OpenITI Historical Texts | "Open Islamicate Texts Initiative (OpenITI), pinned RELEASE commit" |
| AlAdhan Prayer Times | "Prayer calculations: AlAdhan API" |
| Children's Adaptations | "Platform-original educational adaptation — not a direct quotation" + source work reference |

---

**End of Source Register**  
*All entries traceable to `shared/source-registry.ts`, `shared/knowledge-registry.ts`, and live Jina verification at 2026-12-09.*