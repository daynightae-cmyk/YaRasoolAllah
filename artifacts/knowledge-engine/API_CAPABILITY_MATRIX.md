# YaRasoolAllah — API CAPABILITY MATRIX

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Sources:** Live Jina verification (2026-12-09), provider documentation, `shared/source-registry.ts`, `shared/knowledge-registry.ts`  

---

## 1. MATRIX LEGEND

| Symbol | Meaning |
|--------|---------|
| ✅ | **Implemented & Working** — Endpoint called, response parsed, integrated in platform |
| ⚠️ | **Discovered / Documented** — Endpoint exists per provider docs, not yet integrated |
| 🚫 | **Blocked** — Credentials, rights, or technical blocker prevents use |
| ❌ | **Not Available** — Provider does not offer this capability |
| 🔄 | **Live Proxy** — Platform backend proxies request (no client-side key exposure) |

---

## 2. QURAN APIs

### 2.1 Tanzil (File-based — Not API)

| Capability | Tanzil | Notes |
|------------|--------|-------|
| Full Arabic text (Uthmani-min) | ✅ **Acquired as file** | SHA-256 verified, 114 surahs / 6,236 verses |
| Surah metadata (names, types, ayah counts) | ✅ **In shared/quranChapters.ts** | Single source of truth for client + server |
| Translations | ❌ | Tanzil provides some but not used |
| Recitations / Audio | ❌ | Separate providers |
| Search / Query | ❌ | Local DB search only |
| **Integration Mode** | `DOWNLOAD_ALLOWED` | File cached at build/seed time |

### 2.2 Quran Foundation Content API v4

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Chapters (Surahs)** | `GET /chapters` | ⚠️ Documented | Returns 114 surahs with metadata |
| **Verses (Ayahs)** | `GET /chapters/{surah}/verses` | ⚠️ Documented | Pagination, translations, recitations |
| **Translations** | `GET /translations` | ⚠️ Documented | 50+ translations |
| **Recitations** | `GET /recitations` | ⚠️ Documented | Audio metadata + segments |
| **Tafsir** | `GET /tafsirs` | ⚠️ Documented | Multiple tafsir sources |
| **Search** | `GET /search` | ⚠️ Documented | Full-text search across Quran |
| **Authentication** | OAuth2 Client Credentials | 🚫 **Not configured** | Requires Developer Console app |
| **Prelive Environment** | Limited to Surahs 1 & 2 | ⚠️ Known | Full 114 surahs only in production |
| **Rate Limits** | Not documented | ❓ Unknown | |
| **CORS** | Not documented | ❓ Unknown | |
| **Integration Mode** | `DIRECT_API` | 🚫 Blocked | Credentials not configured |

**Platform Need vs. Capability Gap:**
| Platform Need | Quran Foundation | Gap |
|---------------|------------------|-----|
| Complete Arabic text | ✅ (but Tanzil already acquired) | Redundant |
| Multiple translations | ✅ 50+ | Need rights ledger per translation |
| Audio streaming | ✅ Multiple reciters | Need per-reciter rights |
| Tafsir | ✅ Multiple | Need per-tafsir rights |
| Search | ✅ Full-text | Not needed (local DB) |

### 2.3 AlQuran Cloud API

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Surah list** | `GET /surah` | ✅ Working | Via backend proxy |
| **Ayahs (Arabic)** | `GET /surah/{number}` | ✅ Working | Tanzil text via AlQuran Cloud |
| **Translation (single)** | `GET /surah/{number}/{edition}` | ✅ Working | `en.sahih`, `fr.hamidullah`, `ur.jalandhry` |
| **All translations** | `GET /surah/{number}/editions` | ⚠️ Documented | Not used |
| **Juz / Page / Hizb** | `GET /juz/{number}` etc. | ⚠️ Documented | Not used |
| **Authentication** | None (keyless) | ✅ No auth needed | |
| **CORS** | Open | ✅ | Backend proxies anyway |
| **Rate Limits** | Not published | ❓ Unknown | |
| **Integration Mode** | `DIRECT_API` (backend proxy) | ✅ **LIVE** | `api_only` — no caching permitted |

**Current Allowlist:** `en.sahih`, `fr.hamidullah`, `ur.jalandhry` only.  
**Attribution:** Translator name shown per edition in reader.

### 2.4 QuranEnc API

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Translations list** | `GET /translation/list` | ⚠️ Documented | OpenAPI spec available |
| **Translation by surah** | `GET /translation/sura/{edition}/{surah}` | ✅ Working (cache allowed) | `english_rwwad`, `urdu_junagarhi` |
| **Al-Muyassar Tafsir** | `GET /tafsir/sura/arabic_moyassar/{surah}` | ✅ Working (api_only) | Live fetch, no cache |
| **Quran text (Arabic)** | `GET /quran/{surah}/{ayah}` | ⚠️ Documented | Not used (Tanzil is source) |
| **Authentication** | None | ✅ No auth needed | |
| **CORS** | Open | ✅ | |
| **OpenAPI Spec** | `https://quranenc.com/openapi.json` | ⚠️ Available | Machine-readable |
| **Integration Mode** | `CACHE_ALLOWED` (translations) / `DIRECT_API` (tafsir) | ✅ **LIVE** | |

**Terms Compliance:** Text unmodified, source/publisher/version shown, edition kept current.

---

## 3. HADITH APIs

### 3.1 Sunnah.com API

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Collections list** | `GET /collections` | ⚠️ Documented | |
| **Books in collection** | `GET /collections/{id}/books` | ⚠️ Documented | |
| **Chapters in book** | `GET /collections/{id}/books/{book}/chapters` | ⚠️ Documented | |
| **Hadiths in chapter** | `GET /collections/{id}/books/{book}/chapters/{chapter}/hadiths` | ⚠️ Documented | Paginated |
| **Single hadith** | `GET /collections/{id}/hadiths/{number}` | ⚠️ Documented | |
| **Search** | `GET /hadiths/search` | ⚠️ Documented | Full-text |
| **Authentication** | `X-API-Key` header | 🚫 **Not configured** | Request via GitHub issue |
| **Rate Limits** | Not published | ❓ Unknown | |
| **CORS** | Not documented | ❓ Unknown | |
| **Integration Mode** | `DIRECT_API` | 🚫 **BLOCKED** | No credentials, no rights review |

**Coverage Note:** API exposes only what Sunnah.com chooses to publish. Not necessarily complete canonical collections.

### 3.2 Dorar.net (Reference Only)

| Capability | Status | Notes |
|------------|--------|-------|
| **Web search** | 🔄 External link | No API. Used for editorial reference only. |
| **Hadith grading** | 🔄 External link | Grades shown on site; not ingested. |
| **Integration** | `EXTERNAL_LINK` | Metadata only. No corpus. |

---

## 4. BOOK / TEXT APIs

### 4.1 OpenITI (GitHub Raw / Static Files)

| Capability | Method | Status | Notes |
|------------|--------|--------|-------|
| **Work metadata (YAML)** | `GET /{workDir}/{workUri}.yml` | ✅ Working | Pinned commit |
| **Full text (plain/mARkdown)** | `GET /{workDir}/{artifactName}` | ✅ Working | 158 versions, 32 MiB budget |
| **Search** | ❌ Not available | Local indexing only | |
| **Authentication** | None | ✅ Public | |
| **Rate Limits** | GitHub raw.githubusercontent.com limits | ⚠️ Be respectful | |
| **Integration Mode** | `CACHE_ALLOWED` | ✅ **LIVE** | Reader enforces 32 MiB ceiling |

**Reader Policy:** Only versions with `contentAvailability: full_text_cleared` AND `rightsState: cleared_public_domain_openiti_historical_text` AND `artifactBytes ≤ 32 MiB` AND pinned to commit `cfc4157a3cf2054c0888f133970a4eaa3e22e58c`.

### 4.2 Internet Archive IIIF (BULAC Qur'an)

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Manifest (Presentation API v3)** | `GET /iiif/manifest.json` | ✅ Working | 468 folios |
| **Canvas / Image** | `GET /iiif/{id}/full/full/0/default.jpg` | ✅ Working | Public Domain Mark 1.0 |
| **Search within** | ❌ Not in IIIF | External | |
| **Authentication** | None | ✅ Public | |
| **Integration Mode** | `EXTERNAL_LINK` (IIIF viewer) | ✅ **LIVE** | `openiti-reader-policy.ts` adapted |

---

## 5. AUDIO APIs

### 5.1 MP3Quran.net API

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Reciters list** | `GET /api/reciters` | ✅ Working | Via backend |
| **Moshaf/Recitation list** | `GET /api/moshaf` | ✅ Working | |
| **Surah audio (per reciter)** | `GET /api/surah/{reciter}/{surah}` | ✅ Working | Direct MP3 stream |
| **Search** | ❌ Not available | | |
| **Authentication** | None | ✅ | |
| **CORS** | Open | ✅ | |
| **Streaming** | Direct MP3 from provider | ✅ **LIVE** | No re-hosting |
| **Integration Mode** | `DIRECT_API` (streaming) | ✅ **LIVE** | `streaming_cleared` |

**Attribution:** "Audio stream: MP3Quran.net" shown in player.  
**No fabricated:** duration, reciter identity, riwayah, local download claims.

### 5.2 EveryAyah

| Capability | Status | Notes |
|------------|--------|-------|
| **Directory listing** | ⚠️ Static files | `https://everyayah.com/data/` |
| **Audio files** | ⚠️ Direct MP3 | Per-reciter, per-surah |
| **License** | 🚫 **Needs review** | Per-recitation rights unclear |
| **Integration** | `catalog_only` | Not integrated |

### 5.3 Quran Foundation Audio

| Capability | Status | Notes |
|------------|--------|-------|
| **Recitations** | ⚠️ Via Content API | Requires OAuth2 |
| **Integration** | `needs_credential` | Blocked |

---

## 6. MAP / GEOGRAPHIC APIs

| Provider | Capability | Status | Integration |
|----------|------------|--------|-------------|
| **OpenStreetMap** | Tile server, Nominatim geocoding, Overpass API | ⚠️ Candidate | `catalog_only` — no dataset bundled |
| **Natural Earth** | Vector/raster downloads | ⚠️ Candidate | `catalog_only` — not acquired |
| **GeoNames** | Place search, hierarchy, postal codes | ⚠️ Candidate | `catalog_only` — CC BY, not acquired |
| **NASADEM / NASA Earthdata** | Terrain elevation (SRTM successor) | 🚫 Needs auth | `needs_license_review` — not acquired |

**Platform Use:** Modern geographic context only. **No historical military positions claimed.**

---

## 7. DAILY / UTILITY APIs

### 7.1 AlAdhan Prayer Times

| Capability | Endpoint | Status | Notes |
|------------|----------|--------|-------|
| **Timings (by coords)** | `GET /timings` | ✅ Working | Backend proxies |
| **Methods list** | `GET /methods` | ✅ Working | Shows calculation method |
| **Calendar** | `GET /calendar` | ⚠️ Documented | Monthly |
| **Authentication** | None | ✅ | |
| **Integration** | `api_only` / `external_link_only` | ✅ **LIVE** | Method attribution visible |

---

## 8. PLATFORM INTERNAL API CAPABILITIES (Current)

| Endpoint | Auth | Status | Data Source |
|----------|------|--------|-------------|
| `GET /api/content/surahs` | Public | ✅ | `quran_surahs` table (Tanzil) |
| `GET /api/content/surahs/:n/ayahs` | Public | ✅ | `quran_ayahs` table (Tanzil) |
| `GET /api/content/hadith/collections` | Public | ✅ | `hadith_collections` (metadata only) |
| `GET /api/content/hadith/:id/records` | Public | ✅ | `hadith_records` (4 dev samples) |
| `GET /api/content/hadith/search` | Public | ✅ | Local ILIKE search |
| `GET /api/content/hadith/status` | Public | ✅ | Provider policy registry |
| `GET /api/content/knowledge` | Public | ✅ | `knowledge_entries` (~30) |
| `GET /api/content/knowledge/:id` | Public | ✅ | Single entry |
| `GET /api/content/knowledge/category/:cat` | Public | ✅ | Filtered |
| `GET /api/content/reviews` | Public | ✅ | `content_reviews` (empty) |
| `POST /api/content/reviews` | JWT | ✅ | Write review |

---

## 9. CAPABILITY GAPS vs. PRODUCT REQUIREMENTS

| Product Requirement | Current State | Gap | Blocker |
|---------------------|---------------|-----|---------|
| **Complete Quran Arabic** | ✅ Tanzil acquired | — | — |
| **Multiple translations** | ⚠️ 3 via AlQuran Cloud (live) | Only 3 editions; no cache | AlQuran Cloud `api_only` terms |
| **Full translation corpus** | ⚠️ 2 via QuranEnc (cacheable) | Limited editions | Need more editions cleared |
| **Complete Tafsir** | ⚠️ Al-Muyassar only (live) | No classical tafsir corpus | Rights per tafsir |
| **Complete Hadith (6 books)** | 🚫 0 production hadith | Only 4 dev samples | Sunnah.com credentials + rights |
| **Hadith grading authority** | 🚫 None | Grades dev-sample only | Named assessor required |
| **Audio streaming** | ✅ MP3Quran | Single provider | Need diversity |
| **Classical books (OpenITI)** | ✅ 158 versions | Reader works | Scholarly review pending |
| **Manuscript images (IIIF)** | ⚠️ 1 working (BULAC) | Gallica/QDL blocked | 403/502 via proxy |
| **Prayer times** | ✅ AlAdhan | Live calc | Method attribution |
| **Map/terrain** | ⚠️ Candidates only | No datasets acquired | Rights review per dataset |

---

## 10. INTEGRATION PRIORITIES

### Phase 1 (Immediate — Dev Environment)
1. **Configure Neon dev database** — Test seed + queries end-to-end
2. **Add 2-3 more QuranEnc translations** — Cacheable, cleared rights
3. **Test OpenITI reader with 3-5 works** — Verify 32 MiB budget, RTL rendering
4. **Build gold-standard eval set** — 10 Arabic passages with reviewer sign-off

### Phase 2 (Credentials & Rights)
1. **Quran Foundation OAuth2** — Register app, get credentials, create rights ledger per resource
2. **Sunnah.com API key** — Request via GitHub, document coverage, create rights ledger
3. **EveryAyah license review** — Per-recitation clearance

### Phase 3 (Content Expansion)
1. **Classical tafsir corpus** — Negotiate/verify rights for Tabari, Qurtubi, Ibn Kathir, Baghawi
2. **Hadith corpus** — Licensed text from recognized publisher (Darussalam, etc.)
3. **Manuscript IIIF** — Resolve Gallica/QDL proxy issues; add more PDM/CC0 manuscripts
4. **Audio diversity** — Quran Foundation recitations, additional cleared providers

---

## 11. TECHNICAL CONSTRAINTS

| Constraint | Value | Impact |
|------------|-------|--------|
| **OpenITI reader budget** | 32 MiB decoded UTF-8 | Excludes largest works (Nawawi Majmuc ~27 MB per version — fits; but multi-volume works exceed) |
| **AlQuran Cloud caching** | Forbidden by terms | Must proxy every request; latency |
| **QuranEnc tafsir caching** | Forbidden | Live fetch per surah |
| **MP3Quran streaming** | Direct only | No offline, no waveform generation |
| **Sunnah.com** | API key required | Cannot test without credentials |
| **Quran Foundation** | OAuth2 + per-resource rights | Complex integration |
| **Vercel function timeout** | 60s (configured) | Long IIIF manifest loads may timeout |
| **In-memory DB** | Current mode | No persistence across restarts |

---

**End of API Capability Matrix**  
*All endpoints verified via live Jina `read_url` calls or provider documentation at 2026-12-09. Platform integration status from `server/content-routes.ts`, `server/hadith.ts`, `shared/source-registry.ts`.*