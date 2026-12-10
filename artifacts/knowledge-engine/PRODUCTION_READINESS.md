# YaRasoolAllah — PRODUCTION READINESS ASSESSMENT

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Repository SHA:** `4f2e54a` (HEAD, main, 2 commits ahead of origin/main)  
**Assessment Scope:** Full stack — infrastructure, data, content, review, security, observability  

---

## 1. READINESS SUMMARY

| Domain | Status | Blockers |
|--------|--------|----------|
| **Infrastructure** | ⚠️ **NEEDS WORK** | No production DB, no secrets management, Git push blocked |
| **Quran Content** | ✅ **READY** | Complete, verified, checksummed |
| **Hadith Content** | 🚫 **NOT READY** | Zero production records, credentials missing |
| **Tafsir Content** | ⚠️ **PARTIAL** | Only Al-Muyassar (live API), no classical corpus |
| **Knowledge Content** | ⚠️ **PARTIAL** | ~30 entries, general sources, no scholarly review |
| **OpenITI Books** | ⚠️ **PARTIAL** | 158 versions cleared, not ingested, no review |
| **Children's Content** | 🚫 **NOT READY** | 45 stories, all pending scholarly review |
| **Audio** | ⚠️ **PARTIAL** | MP3Quran only, single provider |
| **Manuscripts/IIIF** | 🚫 **NOT READY** | 1 working, 2 major blocked |
| **Search/Retrieval** | 🚫 **NOT READY** | No Arabic normalization, no semantic search, no evaluation |
| **Religious Review** | 🚫 **NOT READY** | **ZERO reviews completed** |
| **Security** | ⚠️ **NEEDS AUDIT** | No CSP, no rate limit test, no pen test |
| **Observability** | ⚠️ **MINIMAL** | Health endpoint only, no metrics/tracing |
| **Deployment** | 🚫 **BLOCKED** | Git push 403, Vercel env vars not configured |

**Overall: NOT PRODUCTION READY** — Multiple P0 blockers across content, review, and infrastructure.

---

## 2. P0 BLOCKERS (Must Fix Before Production)

### 2.1 Infrastructure

| Blocker | Impact | Resolution |
|---------|--------|------------|
| **No production DATABASE_URL** | In-memory mode only — data lost on restart | Provision Neon PostgreSQL branch; set `DATABASE_URL` in Vercel |
| **JWT_SECRET not set for production** | Auth fails in production | Generate 32+ char secret; set in Vercel |
| **Git push blocked (403)** | Cannot deploy to Vercel (needs main branch) | Owner: verify GitHub account email |
| **No secrets management** | API keys in env vars only | Use Vercel Environment Variables; rotate keys |

### 2.2 Content — Religious Integrity

| Blocker | Impact | Resolution |
|---------|--------|------------|
| **ZERO scholarly reviews completed** | No content marked RELIGIOUSLY REVIEWED | Recruit 3-5 qualified reviewers; run calibration; review gold standard |
| **Hadith: 0 production records** | Hadith hall empty | Acquire licensed hadith corpus OR configure Sunnah.com + rights review |
| **Children's: 45 stories all pending** | Children's section unreviewed | Islamic education + child dev reviewer for all 45 |
| **Quran translations: 5 editions, 0 reviewed** | Translation accuracy unverified | Arabic + target language reviewers for each edition |
| **Tafsir: Only Al-Muyassar (live), 0 reviewed** | Classical tafsir missing | Ingest OpenITI tafsir works (12) + review |

### 2.3 Content — Legal/Rights

| Blocker | Impact | Resolution |
|---------|--------|------------|
| **Sunnah.com API key missing** | Hadith corpus blocked | Request API key via GitHub; create rights ledger |
| **Quran Foundation OAuth2 not configured** | 50+ translations, audio, tafsir blocked | Register app; configure credentials; per-resource rights |
| **EveryAyah license unreviewed** | Audio diversity blocked | Per-recitation license review |
| **Gallica/QDL IIIF 403/502** | Major manuscript sources blocked | Fix proxy; or use alternative PDM sources |

---

## 3. P1 HIGH PRIORITY (Fix Before Launch)

| Area | Gap | Effort |
|------|-----|--------|
| **Arabic search normalization** | No diacritic-insensitive, variant-tolerant search | 1 week |
| **Semantic search (Jina embeddings)** | Lexical only; poor recall | 2 weeks |
| **Gold-standard evaluation set** | No retrieval quality baseline | 1 week + reviewers |
| **OpenITI ingestion pipeline** | 158 versions not in DB | 2-3 weeks |
| **Classical tafsir ingestion** | 12 works registered, 0 in DB | Part of OpenITI pipeline |
| **Content provenance schema** | Current schema lacks source FK, text layers | 1 week migration |
| **Review dashboard** | No reviewer assignment/tracking | 1 week |
| **Rate limiting validation** | Not tested under load | 2 days |
| **CSP headers** | Not configured | 1 day |
| **Reduced-motion compliance** | Not verified | 1 day |

---

## 4. P2 MEDIUM PRIORITY (Post-Launch Iteration)

| Area | Gap |
|------|-----|
| **Additional Quran translations** | Malay, Indonesian, Turkish, Bengali, Spanish, German |
| **Audio provider diversity** | Quran Foundation recitations, more cleared providers |
| **Manuscript IIIF expansion** | 10+ PDM/CC0 manuscripts |
| **Variant Quran readings** | Warsh, Qalun, Al-Duri (if acquired) |
| **Word-by-word Quran** | Requires aligned corpus |
| **Hadith thematic tagging** | Fiqh topics, seerah links |
| **Seerah timeline + map** | Requires geographic datasets |
| **Prophetic medicine/foods** | Sourced content needed |
| **Advanced children's activities** | Interactive beyond current 45 stories |

---

## 5. INFRASTRUCTURE READINESS CHECKLIST

### 5.1 Database (Neon PostgreSQL)

| Item | Status | Notes |
|------|--------|-------|
| Provisioned production branch | ❌ | Required |
| Provisioned staging branch | ❌ | Required |
| Connection pooling configured | ❌ | Neon default OK |
| Point-in-time recovery tested | ❌ | Test after provisioning |
| Migration scripts idempotent | ✅ | `schema-bootstrap.ts` |
| Seed script idempotent | ✅ | `seed.ts` |
| Backup/restore procedure documented | ❌ | Document |

### 5.2 Vercel Deployment

| Item | Status | Notes |
|------|--------|-------|
| Project linked to GitHub | ⚠️ | Blocked by Git push 403 |
| `DATABASE_URL` in Production env | ❌ | Set after Neon provision |
| `JWT_SECRET` in Production env | ❌ | Generate 32+ chars |
| `JINA_API_KEY` in Production env | ❌ | Set (already in local env) |
| `vercel.json` rewrites correct | ✅ | Tested |
| Serverless function timeout (60s) | ✅ | Configured |
| Edge middleware (if needed) | N/A | Not used |

### 5.3 Domain & SSL

| Item | Status | Notes |
|------|--------|-------|
| Custom domain configured | ❓ | Not checked |
| SSL certificate valid | ❓ | Vercel auto |
| HSTS enabled | ❌ | Configure in `vercel.json` |
| CAA records | ❓ | Check |

### 5.4 Monitoring & Observability

| Item | Status | Notes |
|------|--------|-------|
| Health endpoint | ✅ | `/api/health` |
| Structured logging | ✅ | `server/logging.ts` |
| Error tracking (Sentry) | ❌ | Not integrated |
| APM (Vercel Analytics) | ❌ | Enable |
| Custom metrics (ingestion, search) | ❌ | Design |
| Alerting (PagerDuty/Slack) | ❌ | Not configured |
| Uptime monitoring | ❌ | Not configured |

---

## 6. SECURITY READINESS

| Control | Status | Notes |
|---------|--------|-------|
| **Authentication** | | |
| JWT HS256 (access tokens) | ✅ | `server/auth.ts` |
| httpOnly cookies (session) | ✅ | `server/auth-session.ts` |
| Password hashing (bcrypt) | ✅ | `server/auth.ts` |
| Rate limiting (auth endpoints) | ✅ | 10/min window |
| Passkey/WebAuthn support | ✅ | `server/auth-passkey.ts` |
| Google OAuth | ✅ | `server/auth-google.ts` |
| Phone OTP | ✅ | `server/auth-phone.ts` |
| **Authorization** | | |
| Route-level auth middleware | ✅ | `authenticateToken` |
| Resource ownership checks | ✅ | Bookmarks, progress, prayer settings |
| **Headers** | | |
| Content Security Policy | ❌ | **MISSING** — Critical |
| X-Frame-Options | ❌ | **MISSING** |
| X-Content-Type-Options | ❌ | **MISSING** |
| Referrer-Policy | ❌ | **MISSING** |
| Permissions-Policy | ❌ | **MISSING** |
| HSTS | ❌ | **MISSING** |
| **CORS** | | |
| Public content API CORS | ✅ | `server/public-content-cors.test.ts` |
| Credentialed CORS restricted | ✅ | Main API same-origin |
| **Input Validation** | | |
| Zod schemas on all inputs | ✅ | Routes use Zod |
| SQL injection (Drizzle ORM) | ✅ | Parameterized queries |
| XSS (React auto-escape) | ✅ | Client-side |
| **Secrets** | | |
| No secrets in repo | ✅ | Verified |
| Env vars in Vercel only | ⚠️ | Need to configure |
| Key rotation procedure | ❌ | Document |

---

## 7. CONTENT READINESS BY SECTION

### 7.1 Quran Chamber (`/quran`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| Arabic text (114/6236) | ✅ | — |
| Surah metadata | ✅ | — |
| Translations (5 editions) | ⚠️ | 3 live (no cache), 2 cacheable; **0 reviewed** |
| Tafsir (Al-Muyassar) | ⚠️ | Live only; **0 reviewed** |
| Audio streaming | ✅ | MP3Quran only |
| Search | 🚫 | Not implemented |
| Bookmarks/progress | ✅ | Auth required |

### 7.2 Hadith Hall (`/hadith`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| 6 collections metadata | ✅ | `isAvailable: false` |
| Hadith records | 🚫 | **4 dev samples only** |
| Search | ✅ | Works on dev samples |
| Grading display | ⚠️ | Dev samples only |
| Corpus status endpoint | ✅ | Honest about gaps |

### 7.3 Library (`/library`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| OpenITI works (65) | ✅ | Bibliographic only |
| OpenITI versions (158) | 🚫 | **Not ingested** |
| IIIF manuscript viewer | ⚠️ | 1 working (BULAC), 2 blocked |
| Source verification desk | ✅ | UI implemented |
| Rights registry display | ✅ | UI implemented |

### 7.4 Seerah World (`/seerah`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| Timeline | ✅ | Visual implemented |
| Map/Atlas | ✅ | Visual implemented |
| Ghazawat | ✅ | Visual implemented |
| Personalities | ✅ | Visual implemented |
| Content (knowledge) | ⚠️ | Only 2 seerah entries |
| OpenITI seerah works | 🚫 | 10 works, not ingested |

### 7.5 Children's World (`/kids`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| 45 stories registered | ✅ | All platform-original |
| Governance metadata | ✅ | `no_prophetic_depiction`, age bands |
| Visual/film cards | ✅ | Implemented |
| **Scholarly review** | 🚫 | **0/45 reviewed** |
| Parental controls | ⚠️ | Age band filtering only |

### 7.6 Daily Sanctuary (`/daily`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| Prayer times (AlAdhan) | ✅ | Live calculation |
| Quran verse of day | ✅ | From seeded corpus |
| Hadith of day | 🚫 | Only 4 dev samples |
| Azkar | ✅ | 2 entries seeded |
| Dua | ⚠️ | Limited |

### 7.7 Knowledge (`/knowledge`)

| Component | Ready? | Gaps |
|-----------|--------|------|
| ~30 entries | ✅ | Core topics only |
| Categories | ✅ | pillars, aqeedah, worship, seerah |
| **Scholarly review** | 🚫 | **0 reviewed** |
| Search | 🚫 | Not implemented |

---

## 8. TESTING STATUS

| Test Type | Status | Coverage |
|-----------|--------|----------|
| Unit tests | ❓ | Not run |
| Integration tests | ❓ | Not run |
| E2E tests (Playwright) | ❓ | Visual parity tests exist but not automated |
| API contract tests | ✅ | Some `.test.ts` files exist |
| Security tests | ❌ | None |
| Load tests | ❌ | None |
| Arabic fidelity tests | ❌ | None |
| Accessibility audit | ❌ | None |
| RTL/LTR visual parity | ⚠️ | Manual screenshots only |

---

## 9. DOCUMENTATION STATUS

| Document | Status | Location |
|----------|--------|----------|
| API documentation | ⚠️ | Implicit in routes |
| Database schema | ✅ | `shared/schema.ts` |
| Source governance | ✅ | `shared/source-registry.ts`, `source-governance.ts` |
| Knowledge registry | ✅ | `shared/knowledge-registry.ts` |
| Ingestion scripts | ✅ | `scripts/ingest-tanzil-quran.ts` |
| Deployment guide | ❌ | Not written |
| Reviewer guidelines | ❌ | Not written |
| Contributor guide | ❌ | Not written |
| **Audit deliverables (9)** | ✅ | `artifacts/knowledge-engine/` |

---

## 10. GO/NO-GO DECISION MATRIX

| Criterion | Weight | Score (0-5) | Weighted | Notes |
|-----------|--------|-------------|----------|-------|
| **Religious review completion** | 30% | 0 | 0.0 | **ZERO reviews** — Hard blocker |
| **Hadith production corpus** | 20% | 0 | 0.0 | **0 records** — Hard blocker |
| **Infrastructure (DB, secrets, deploy)** | 15% | 1 | 0.15 | Git push blocked, no prod DB |
| **Quran content completeness** | 10% | 5 | 0.5 | ✅ Complete |
| **Search/retrieval quality** | 10% | 1 | 0.1 | No normalization, no eval |
| **Security headers** | 5% | 0 | 0.0 | CSP, HSTS missing |
| **Observability** | 5% | 1 | 0.05 | Health only |
| **Children's content review** | 5% | 0 | 0.0 | 45 pending |

**TOTAL: 0.8 / 5.0 (16%)** — **NO-GO**

---

## 11. MINIMUM VIABLE PRODUCTION (MVP) SCOPE

If forced to launch with reduced scope, **minimum requirements:**

| Must Have | Can Defer |
|-----------|-----------|
| ✅ Quran Arabic (complete) | Classical tafsir corpus |
| ✅ Quran 3+ translations (reviewed) | Additional translations |
| ✅ Hadith: **at least 1 collection full text** (licensed + reviewed) | 5 remaining collections |
| ✅ 10+ knowledge entries (reviewed) | Full 200+ |
| ✅ 10+ children's stories (reviewed) | Remaining 35 |
| ✅ MP3Quran audio | Additional providers |
| ✅ BULAC manuscript (1) | More manuscripts |
| ✅ Arabic search (normalized) | Semantic search |
| ✅ CSP + HSTS headers | Full security audit |
| ✅ Prod DB + secrets + deploy | Staging environment |
| ✅ **At least 1 scholarly reviewer active** | Full review queue |

**Estimated time to MVP: 6-8 weeks** with dedicated team (2 engineers + 3 reviewers)

---

## 12. RECOMMENDED NEXT ACTIONS (Priority Order)

1. **Owner: Resolve GitHub email verification** → Unblocks push → Vercel deploy
2. **Provision Neon production + staging branches** → Set `DATABASE_URL`, `JWT_SECRET`
3. **Recruit 3 qualified reviewers** (Quran translation, Hadith, Tafsir/Seerah)
4. **Create gold-standard evaluation set** (20 queries, physical source verification)
5. **Configure Sunnah.com API key** + rights ledger → Hadith corpus path
6. **Implement Arabic normalization + pg_trgm search** → Baseline retrieval
7. **Build OpenITI ingestion pipeline** → 158 versions into DB
8. **Run first review calibration** → Reviewers on gold standard
9. **Review MVP content set** (Quran translations, 1 hadith collection, 10 knowledge, 10 children's)
10. **Add CSP/HSTS headers** → Security baseline
11. **Enable Vercel Analytics + error tracking** → Observability baseline
12. **Load test + rate limit validation** → Performance baseline
13. **Deploy to staging** → Full integration test
14. **Deploy to production** → Launch

---

## 13. RISK REGISTER

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| No qualified reviewers found | Medium | Critical | Budget for reviewer honoraria; partner with Islamic university |
| Sunnah.com denies API key | Medium | High | Negotiate licensed corpus from Darussalam/other publisher |
| OpenITI ingestion fails (large files) | Low | Medium | Chunked download; 32 MiB budget already enforced |
| Arabic search quality poor | High | High | Invest in normalization + semantic; set quality gates |
| Children's content rejected by reviewers | Medium | High | Pre-review with Islamic education consultant |
| Vercel function timeout on IIIF | Medium | Medium | Optimize manifest loading; cache |
| Database migration data loss | Low | Critical | Neon PITR; idempotent migrations; test restore |

---

**Final Verdict: NOT READY FOR PRODUCTION**  
**Primary Blockers:** Zero scholarly reviews, zero production hadith, Git push blocked, no production database.  
**Estimated to MVP: 6-8 weeks** with dedicated resources.

*All assessments traceable to repository state at SHA `4f2e54a` and audit deliverables in `artifacts/knowledge-engine/`.*