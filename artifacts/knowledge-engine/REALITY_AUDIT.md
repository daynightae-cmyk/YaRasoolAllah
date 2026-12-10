# YaRasoolAllah — REALITY AUDIT

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent (Nemotron 3 Ultra)  
**Repository SHA:** `4f2e54a0644232a662bf5f6b3c1a00d06cf86f62` (HEAD, main branch, 2 commits ahead of origin/main)  
**Branch:** main  
**Origin:** https://github.com/daynightae-cmyk/YaRasoolAllah.git  

---

## 1. REPOSITORY STATE

### Git Status
- **HEAD:** `4f2e54a` — `feat(sources): REF-02 source library hub + REF-21 verification desk parity`
- **Branch:** main (tracking origin/main)
- **Ahead of origin/main by:** 2 commits
- **Uncommitted changes:**
  - `docs/evidence/BLOCKERS_20261209.md` (modified)
- **Untracked files:**
  - `artifacts/forensic-audit/`
  - `scripts/capture-library-detail.mjs`
- **Worktrees:** Single worktree at repo root only
- **Stashes:** None
- **Open PRs:** None visible locally

### Recent Commits (last 10)
```
4f2e54a feat(sources): REF-02 source library hub + REF-21 verification desk parity
9826d46 feat(library): REF-01 grand library hub + REF-68 work detail + live IIIF manuscript reader
321ff6f feat(hadith): rebuild /hadith on the approved hall with the governed six-collection corpus
1c90a8b docs(evidence): keep the kids REF-05 before/after parity captures
6bb9190 fix(kids): keep the story garden reachable from the dashboard explore rail
17655ad feat(kids): rebuild the REF-05 kids world from measured geometry and live DOM
e41cf50 docs(handoff): autonomous reference-parity execution contract
dacacf0 feat(assets): absorb the owner reference pack and visual-eval records into main
0913b91 feat(seerah-world): pinnate palms, coherent rocks, butte horizons, bark and view clearances
a23833d merge(kids): fold the 45-story reading transformation into main
```

---

## 2. APPLICATION ARCHITECTURE

### Tech Stack
- **Runtime:** Node.js (ESM), Vite 5 dev server + esbuild for production
- **Framework:** React 18 + TypeScript (client), Express (server)
- **Database:** Neon PostgreSQL (serverless) via Drizzle ORM — **currently in-memory mode** (no `DATABASE_URL` set)
- **Deployment:** Vercel serverless functions (`api/public.ts`) + static hosting
- **Authentication:** JWT HS256 (access tokens) + httpOnly cookies (session)

### Key Routes (from `server/routes.ts` + `server/content-routes.ts`)

| Route | Auth | Description |
|-------|------|-------------|
| `GET /api/health` | Public | Service health + persistence mode |
| `POST /api/register` | Public | User registration |
| `POST /api/login` | Public | User login |
| `GET /api/user/profile` | JWT | Current user profile |
| `PATCH /api/user/profile` | JWT | Update profile |
| `GET /api/progress` | JWT | User progress |
| `POST /api/progress` | JWT | Upsert progress |
| `GET /api/bookmarks` | JWT | User bookmarks |
| `POST /api/bookmarks` | JWT | Create bookmark |
| `DELETE /api/bookmarks/:id` | JWT | Delete bookmark |
| `GET /api/prayer-settings` | JWT | Prayer settings |
| `POST /api/prayer-settings` | JWT | Upsert prayer settings |
| **Content API (shared)** | | |
| `GET /api/content/surahs` | Public | All 114 surahs |
| `GET /api/content/surahs/:number/ayahs` | Public | Ayahs for a surah |
| `GET /api/content/hadith/collections` | Public | 6 canonical collections (metadata only) |
| `GET /api/content/hadith/:collectionId/records` | Public | Development samples only |
| `GET /api/content/hadith/search` | Public | Search development samples |
| `GET /api/content/hadith/status` | Public | Corpus status + provider rights |
| `GET /api/content/knowledge` | Public | All knowledge entries |
| `GET /api/content/knowledge/:id` | Public | Single knowledge entry |
| `GET /api/content/knowledge/category/:category` | Public | Filtered by category |
| `GET /api/content/reviews` | Public | Content reviews (query: type, id) |
| `POST /api/content/reviews` | JWT | Create review |

### Vercel Rewrites (from `vercel.json`)
- `/api/content/:path*` → `/api/public?__content_path=:path*`
- `/library/work/:path*` → SPA
- `/who-is-muhammad/:path*` → SPA
- All other non-asset routes → SPA

---

## 3. DATABASE SCHEMA & CONTENT TABLES

### Core Tables (from `shared/schema.ts`)

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `users` | Authentication | id, username, email, password, preferred_language, theme |
| `progress` | User content progress | user_id, content_type, content_id, last_accessed |
| `user_progress` | Gamification | completed_lessons, streak, points, bookmarks |
| `prayer_times` | Prayer settings | location, lat/lon, timezone, notifications |
| `bookmarks` | User bookmarks | content_type, content_id, title, notes |
| `islamic_content` | Generic content | type, category, title, content (jsonb), metadata |
| `chat_sessions` | Assistant chat | messages (jsonb) |

### Quran Tables
| Table | Rows (expected) | Status |
|-------|-----------------|--------|
| `quran_surahs` | 114 | **Seeded from shared metadata** |
| `quran_ayahs` | 6,236 | **Seeded from Tanzil Uthmani-min v1.1** |

**Quran Source:** Tanzil Uthmani-min v1.1 (SHA-256: `2F531F9B1FC886DF06297D1A9D5D521FB1FA8A777CA68B3E1CB3E2491FDAD6AC`) — **verified immutable artifact** in source registry (`src-tanzil-uthmani-min-1-1-acquired`). License: CC BY 3.0 (verbatim copies only, attribution required).

### Hadith Tables
| Table | Rows (current) | Status |
|-------|----------------|--------|
| `hadith_collections` | 6 | Metadata only — `is_available: false` |
| `hadith_records` | 4 | **Development samples only** — all marked `content_availability: development_sample`, `editorial_review_status: editorial_review_pending` |

**Collections registered:** Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasa'i, Ibn Majah — all with `isAvailable: false` pending licensed text.

**Development samples (4):**
1. Bukhari 1 — "Actions are but by intentions"
2. Bukhari 13 — "Love for your brother what you love for yourself"
3. Muslim 2577 — Hadith Qudsi on injustice
4. Tirmidhi 1924 — "The merciful are shown mercy"

All samples carry explicit provenance: *"سجل تطوير محلي؛ بيانات الطبعة والمقابلة الخطية غير مثبتة بعد."*

### Knowledge Tables
| Table | Rows (current) | Status |
|-------|----------------|--------|
| `knowledge_entries` | ~30 | **Seeded from `ALL_ISLAMIC_CONTENT`** |
| `content_reviews` | 0 | Empty |

**Categories present:** pillars (5), aqeedah (2), worship (2), seerah (2) — all marked `reviewStatus: verified` with sources like "أركان الإسلام — الكتب الفقهية المعتمدة" or "حديث جبرائيل — صحيح البخاري وصحيح مسلم".

### Source Governance Tables (from `shared/source-registry.ts`)
| Table | Rows | Purpose |
|-------|------|---------|
| `source_registry` | 28 | Source identity, provider, kind, checksum, editorial status |
| `rights_ledger` | 28 | Rights decision, license, permissions, attribution |
| `provider_resource_registry` | 28 | Integration mode, endpoint, credentials, production readiness |

---

## 4. SOURCE REGISTRY INVENTORY

### Verified / Production-Ready Sources (CLEARED)

| Source ID | Provider | Kind | Rights Decision | Production Ready |
|-----------|----------|------|-----------------|------------------|
| `src-tanzil-uthmani-min-1-1-acquired` | Tanzil | primary_text | cleared | ✅ |
| `src-mp3quran-streaming` | MP3Quran.net | audio_recording | cleared | ✅ |
| `src-openiti-historical-texts-pinned` | OpenITI | primary_text | cleared | ✅ |
| `src-alquran-cloud-translations` | AlQuran Cloud | translation | api_only | ✅ |
| `src-quranenc-muyassar-tafsir` | QuranEnc.com | commentary | api_only | ✅ |
| `src-quranenc-translations` | QuranEnc.com | translation | cleared | ✅ |

### Sources Requiring Review / Credentials (BLOCKED FOR PRODUCTION)

| Source ID | Provider | Kind | Rights Decision | Blocker |
|-----------|----------|------|-----------------|---------|
| `src-quran-foundation-api` | Quran Foundation | primary_text | needs_review | OAuth2 credentials not configured |
| `src-sunnah-api` | Sunnah.com | hadith | needs_review | API key not configured |
| `src-tanzil-uthmani-1-1-candidate` | Tanzil | primary_text | needs_review | Artifact not acquired |
| `src-openiti-metadata-candidate` | OpenITI | catalog_metadata | needs_review | Version not pinned |
| `src-dorar-reference` | Dorar | hadith | rights_review_pending | No API contract |
| `src-librivox-audiobooks-candidate` | LibriVox | audio_recording | needs_review | Non-US rights unverified |
| `src-audio-provider-registry` | Various | audio_recording | rights_review_pending | Per-item review required |
| `src-media-institution-registry` | QDL, Gallica, LOC, IA, etc. | media_catalog | rights_review_pending | Zero production assets |

### Development-Only Sources
| Source ID | Provider | Kind | Rights Decision |
|-----------|----------|------|-----------------|
| `src-quran-development-sample` | Local | internal_development_sample | development_only |
| `src-library-development-catalog` | Local | catalog_metadata | reference_only |
| `src-children-original-adaptations` | Local | educational_adaptation | editorial_review_pending |

---

## 5. KNOWLEDGE REGISTRY (OpenITI)

### Works Registered: **65 works** (from `knowledge-registry.ts`)

**Categories:**
- **Seerah:** 10 works (Ibn Hisham, Ibn Sa'd, Waqidi, Tabari, Bayhaqi, Ibn Kathir ×2, Ibn Ishaq, Ibn Hazm, Ibn Hibban, Mawardi)
- **History:** 2 works (Tabari Tarikh, Ibn Kathir Bidaya)
- **Tafsir:** 12 works (Tabari, Qurtubi, Baghawi, Ibn Kathir, Sa'di, Suyuti ×2, Nasafi, Thalabi, Ibn Qutayba, Ibn Jawzi, Mujahid)
- **Hadith:** 23 works (Bukhari ×2, Muslim, Tirmidhi, Nasa'i, Ibn Majah, Malik, Abu Dawud, Khatib Tabrizi, Ibn Salah, Ibn Aslam, Bayhaqi Sunan, Ghazali ×3, Nawawi ×3, Burhan al-Din, Shirazi, Juwayni, Mustasfa, Tusi, Tahawi, Ibn Taymiyya, Ibn Rushd, Qayrawani, Ash'ari, Khalil)
- **Adab:** 18 works (Sibawayhi, Qalqashandi, Suyuti, Jahiz, Ghazali Ihya)

### Digital Versions Registered: **158 versions** pinned to OpenITI RELEASE commit `cfc4157a3cf2054c0888f133970a4eaa3e22e58c`

**Rights State:** All versions carry `contentAvailability: full_text_cleared` and `rightsState: cleared_public_domain_openiti_historical_text` — **OpenITI policy: Arabic/Persian historical texts dated 1900 or earlier are public domain.**

**Largest artifact:** Al-Tha'labi Kashf wa'l-Bayan — 33,451,839 bytes (measured 2026-11-27)

**Reader Budget:** 32 MiB ceiling enforced in `openiti-reader-policy.ts`

---

## 6. CHILDREN'S CONTENT

### Stories Registered: **45 stories** across 5 modules

| Module | Stories | Age Bands |
|--------|---------|-----------|
| `quran-and-letters` | 5 | 6-8, 9-12 |
| `seerah-makkah` | 9 | 6-8, 9-12, 13-15 |
| `seerah-revelation` | 9 | 6-8, 9-12 |
| `seerah-madinah` | 13 | 6-8, 9-12, 13-15 |
| `life-and-worship` | 9 | 6-8, 9-12 |

**Governance (from `kids-media-governance.ts`):**
- Every adaptation carries `adaptationLabel: "platform_original_not_a_direct_quote"`
- `depictionPolicy: "no_prophetic_depiction"`
- `productionLabel: "platform_original"` — explicitly NOT external channel content
- All stories in `editorial_review_pending` + `scholarly_review_pending`

---

## 7. JINA MCP TOOL INVENTORY

### Available Tools (verified callable in this session)

| Tool | Category | Tested |
|------|----------|--------|
| `jina-search.search_web` | Search | ✅ Working |
| `jina-search.read_url` | Reader | ✅ Working |
| `jina-search.capture_screenshot_url` | Screenshot | ✅ Available |
| `jina-search.search_arxiv` | Search | ⚠️ Not tested |
| `jina-search.search_ssrn` | Search | ⚠️ Not tested |
| `jina-search.search_images` | Search | ⚠️ Not tested |
| `jina-search.search_jina_blog` | Search | ⚠️ Not tested |
| `jina-search.sort_by_relevance` | Rerank | ✅ Working |
| `jina-search.deduplicate_strings` | Dedup | ⚠️ Not tested |

### Jina REST Endpoints (verified via connectivity test)
- **Embeddings:** `POST https://api.jina.ai/v1/embeddings` — returns 1024-dim vectors (tested with Arabic)
- **Reranker:** `POST https://api.jina.ai/v1/rerank` — jina-reranker-v3.5
- **OCR:** `POST https://api.jina.ai/v1/chat/completions` with model `jina-ocr-v1` (page-level only)

### Jina API Key Status
- **Environment variable:** `JINA_API_KEY` — **present** in User and Process scope
- **Value:** `[REDACTED — exposed secret; rotate JINA_API_KEY — see artifacts/forensic-audit/sprint-0/SECRET_FORENSICS_REPORT.md]`
- **Desktop file:** `المفتاح.txt` contains same value

---

## 8. CURRENT BUILD STATE

### Build Output (from `npm run build`)
- **Status:** ✅ Successful
- **Client bundle:** 2,502 modules transformed
- **Server bundle:** Single `dist/index.js` (3.7 MB)
- **Static assets:** Generated under `dist/public/`
- **Warnings:** Three.js GLTFLoader dynamic/static import conflict (non-blocking)

### TypeScript Check
- **Not run in this audit** — should be executed via `npm run typecheck` if available

### Tests
- **No test run executed** — test files present (`.test.ts` suffixes) but CI status unknown

---

## 9. DEPLOYMENT STATE

### Vercel
- **Configuration:** `vercel.json` present with rewrites
- **Serverless function:** `api/public.ts` (maxDuration: 60s)
- **Environment:** Production requires `DATABASE_URL`, `JWT_SECRET` (≥32 chars)

### Database
- **Mode:** **In-memory** (no `DATABASE_URL` set)
- **Persistence:** Ephemeral — data lost on restart
- **Schema bootstrap:** Idempotent DDL in `schema-bootstrap.ts` (5 migrations)
- **Seeding:** Idempotent upserts in `seed.ts` — runs on every boot

---

## 10. AUDIT CLASSIFICATION

### VERIFIED ✅
- Repository structure, git history, branch state
- Application routes and API surface
- Database schema (Drizzle + bootstrap migrations)
- Quran corpus: 114 surahs / 6,236 verses from Tanzil Uthmani-min v1.1 (verified SHA-256)
- Hadith collections metadata (6 canonical) — correctly marked unavailable
- Hadith development samples (4) — correctly labelled `development_sample`
- Knowledge entries (~30) — seeded with provenance and review status
- OpenITI work registry (65 works) + 158 digital versions pinned to immutable commit
- Source governance registry (28 sources, 28 rights ledger, 28 provider resources)
- Children's stories (45) — all platform-original, correctly governed
- Jina MCP search, read, rerank tools callable
- Jina REST embeddings/reranker/OCR endpoints responsive
- Build passes

### PARTIAL ⚠️
- **Quran translations:** Only `en.sahih`, `fr.hamidullah`, `ur.jalandhry` allowlisted via AlQuran Cloud (live API, no cache)
- **Tafsir:** Only Al-Muyassar via QuranEnc live API (no cache, no corpus bundle)
- **Hadith full corpus:** Zero production hadith — only 4 development samples
- **Audio:** MP3Quran streaming cleared; EveryAyah, QuranicAudio, Quran Foundation — needs review
- **Maps:** Providers registered (OSM, Natural Earth, GeoNames, NASADEM) — no datasets acquired
- **Manuscript media:** 9 institutions registered — **zero production assets** (all `item_by_item_review`)
- **Children's stories:** 45 registered but all `editorial_review_pending` + `scholarly_review_pending`
- **Jina tools:** Only 3 of 9 tools tested; OCR not tested with actual image
- **TypeScript/types:** Not verified in this audit
- **Test suite:** Not executed

### MISSING ❌
- **Production database** — no `DATABASE_URL` configured
- **Quran Foundation API** — credentials not configured
- **Sunnah.com API** — API key not configured
- **Tanzil full text acquisition** — candidate not acquired (only Uthmani-min acquired)
- **LibriVox audiobooks** — per-item rights review not done
- **Scholarly review queue** — no reviewer assigned, no reviews recorded
- **Gold-standard evaluation set** — not created
- **Arabic retrieval evaluation** — not run
- **CI/CD status** — unknown (no pipeline output inspected)

### BLOCKED 🚫
- **Git push to origin** — GitHub requires account email verification (per `BLOCKERS_20261209.md`)
- **Gallica/QDL IIIF** — HTTP 403/502 via server proxy in build environment
- **Full hadith corpus** — blocked on credentials + rights + editorial review

### NOT CHECKED 📋
- Accessibility audit
- Performance benchmarks
- Security penetration test
- RTL/LTR visual parity across all routes
- Mobile responsive breakpoints
- Reduced-motion compliance
- Content Security Policy headers
- Rate limiting effectiveness

---

## 11. IMMEDIATE NEXT STEPS (per Phase A → B → C)

1. **Create `artifacts/knowledge-engine/JINA_TOOL_INVENTORY.md`** — document all 9 tools with test evidence
2. **Create `artifacts/knowledge-engine/API_CAPABILITY_MATRIX.md`** — map each provider's actual endpoints vs. platform needs
3. **Create `artifacts/knowledge-engine/SOURCE_REGISTER.md`** — full register with authority, scope, gaps, license, attribution
4. **Create `artifacts/knowledge-engine/CONTENT_PROVENANCE_SCHEMA.md`** — propose enhanced schema based on actual gaps
5. **Run TypeScript check + test suite** — establish baseline
6. **Configure development DATABASE_URL** (Neon branch) — test seed + queries end-to-end
7. **Define gold-standard Arabic evaluation set** (10-20 items with qualified reviewer sign-off)

---

**End of Reality Audit**  
*All claims traceable to source files in repository at SHA `4f2e54a`. No generated content substituted for evidence.*