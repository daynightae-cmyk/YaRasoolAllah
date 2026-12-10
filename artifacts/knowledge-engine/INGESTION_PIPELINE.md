# YaRasoolAllah — INGESTION PIPELINE

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Based on:** `server/seed.ts`, `scripts/ingest-tanzil-quran.ts`, `shared/source-governance.ts`, audit findings  

---

## 1. CURRENT INGESTION ARCHITECTURE

### 1.1 Seed Pipeline (Runs on Every Boot)

```typescript
// server/seed.ts → seedDatabase(store: IStorage)
async function seedDatabase(store: IStorage): Promise<void> {
  // 1. Build surahs from shared metadata
  const surahs = buildSurahs();           // 114 rows from shared/quranChapters.ts
  
  // 2. Build ayahs from verified Tanzil corpus
  const ayahs = buildAyahs();             // 6,236 rows from client/src/data/quranCorpus.ts
  
  // 3. Build hadith collections (metadata only)
  const collections = buildHadithCollections();  // 6 collections, isAvailable: false
  
  // 4. Build hadith development samples
  const records = buildHadithRecords();   // 4 samples, all development_sample
  
  // 5. Build knowledge entries
  const knowledge = buildKnowledgeEntries();     // ~30 from client/src/data/islamicContent.ts
  
  // 6. Upsert all (idempotent)
  await store.seedQuranSurahs(surahs);
  await store.seedQuranAyahs(ayahs);      // Skips if 6236 already present
  await store.seedHadithCollections(collections);
  await store.seedHadithRecords(records);
  await store.seedKnowledgeEntries(knowledge);
  
  // 7. Self-check: Quran must be complete
  if (surahs.length !== 114 || ayahs.length !== 6236) {
    throw new Error("Quran corpus incomplete — refusing to serve partial mushaf");
  }
}
```

### 1.2 Current Data Sources (Build-Time)

| Data File | Purpose | Rows | Provenance |
|-----------|---------|------|------------|
| `shared/quranChapters.ts` | Surah metadata (names, types, counts) | 114 | Single source of truth |
| `client/src/data/quranCorpus.ts` | Uthmani-min Arabic text (generated) | 6,236 | Tanzil v1.1, SHA-256 verified |
| `client/src/data/hadithData.ts` | Collections + 4 dev samples | 6 + 4 | Local development registry |
| `client/src/data/islamicContent.ts` | Knowledge entries (pillars, aqeedah, azkar, seerah) | ~30 | Curated with sources |

### 1.3 Tanzil Ingestion Script (One-Time)

```bash
# scripts/ingest-tanzil-quran.ts
# 1. Downloads tanzil-uthmani-min-1.1.txt from tanzil.net
# 2. Verifies SHA-256 = 2F531F9B1FC886DF06297D1A9D5D521FB1FA8A777CA68B3E1CB3E2491FDAD6AC
# 3. Parses 6236 verses, reconciles with quranChapters.ts ayahCount
# 4. Generates client/src/data/quranCorpus.ts with UTHMANI_VERSES record
# 5. Commits generated file to repository
```

**Run once:** When Tanzil releases new version. Not part of regular seed.

---

## 2. PROPOSED PRODUCTION INGESTION PIPELINE

### 2.1 Pipeline Stages

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  ACQUIRE    │───▶│  VERIFY     │───▶│  TRANSFORM  │───▶│  VALIDATE   │───▶│  LOAD       │
│  (Download/ │    │  (Checksum, │    │  (Normalize,│    │  (Schema,   │    │  (Upsert,   │
│   API Fetch)│    │   License,  │    │   Segment,  │    │   Quality,  │    │   Index,    │
│             │    │   Edition)  │    │   Enrich)   │    │   Rights)   │    │   Audit)    │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

### 2.2 Stage Details

#### ACQUIRE
| Source | Method | Frequency | Output |
|--------|--------|-----------|--------|
| Tanzil Quran | HTTPS download (immutable) | On version release | `tanzil-uthmani-min-{version}.txt` |
| OpenITI | `git clone --depth=1 --branch={commit} https://github.com/OpenITI/RELEASE` | On pinned commit update | Full RELEASE tree |
| QuranEnc Translations | HTTPS API (cacheable) | Daily sync | JSON per surah/edition |
| QuranEnc Tafsir | HTTPS API (live only) | On-demand | JSON per surah |
| AlQuran Cloud | HTTPS API (live only) | On-demand | JSON per surah/edition |
| MP3Quran | HTTPS API (streaming) | On-demand | MP3 URLs + metadata |
| Sunnah.com | HTTPS API (authenticated) | Daily sync | JSON per collection/book/chapter |
| Quran Foundation | HTTPS API (OAuth2) | Daily sync | JSON per resource |
| IIIF Manifests | HTTPS (IIIF Presentation API v3) | On catalog update | JSON manifest + image URLs |

#### VERIFY
```typescript
interface VerificationResult {
  sourceId: string;
  artifactPath: string;
  sha256: string;
  expectedSha256?: string;
  licenseSnapshotPath: string;  // Saved copy of license page
  rightsDecision: RightsDecision;
  checks: {
    checksumMatch: boolean;
    licenseAcceptable: boolean;
    editionIdentified: boolean;
    completeness: number;  // e.g., 114/114 surahs, 6236/6236 ayahs
    arabicIntegrity: "exact" | "variant" | "corrupted";
  };
}
```

**Required for EVERY acquisition:**
- ✅ SHA-256 of downloaded artifact saved
- ✅ License terms page snapshot saved (HTML/PDF)
- ✅ Rights decision recorded in `rights_ledger`
- ✅ Provider resource entry created/updated in `provider_resource_registry`

#### TRANSFORM
```typescript
interface TransformOutput<T> {
  records: T[];
  stats: {
    total: number;
    skipped: number;
    errors: TransformError[];
  };
  provenance: {
    sourceId: string;
    artifactSha256: string;
    transformVersion: string;  // e.g., "ingest-tanzil-v2.1"
    transformAt: string;       // ISO timestamp
  };
}
```

**Per-domain transforms:**

| Domain | Transform Steps |
|--------|-----------------|
| **Quran** | Parse verse-per-line → validate surah/ayah counts → compute `contentSha256` per ayah → generate normalized Arabic (diacritic standardization) |
| **Hadith** | Parse collection/book/chapter/hadith → extract narrator chain → normalize narrator names for search → compute `contentSha256` per hadith → link to grade assessor source |
| **Tafsir** | Parse by surah/ayah → extract author/commentary structure → preserve original formatting → link to OpenITI work/version |
| **Books (OpenITI)** | Download artifact → verify byte count ≤ 32 MiB → compute `contentSha256` → extract metadata from YAML → segment by volume/chapter |
| **Translations** | Fetch per surah → verify translator attribution → compute `contentSha256` → store source URL + version |
| **Audio** | Fetch metadata → verify reciter/riwayah → store streaming URL → NO local download |
| **IIIF Manuscripts** | Fetch manifest → validate PDM/CC0 license → extract canvas list → store manifest URL + folio mapping |

#### VALIDATE
```typescript
interface ValidationRule {
  name: string;
  severity: "error" | "warning";
  check: (record: any, context: ValidationContext) => boolean;
}

const quranValidationRules: ValidationRule[] = [
  { name: "surah_count", severity: "error", check: (_, ctx) => ctx.surahs === 114 },
  { name: "ayah_count", severity: "error", check: (_, ctx) => ctx.ayahs === 6236 },
  { name: "arabic_exact_match", severity: "error", check: (rec, ctx) => 
      rec.textArSource === ctx.sourceArtifact[rec.surah][rec.ayah] },
  { name: "no_missing_verses", severity: "error", check: (_, ctx) => 
      ctx.missingVerses.length === 0 },
  { name: "checksum_verification", severity: "error", check: (rec) => 
      sha256(rec.textArSource) === rec.contentSha256 },
];

const hadithValidationRules: ValidationRule[] = [
  { name: "grade_attributed", severity: "error", check: (rec) => 
      rec.gradeSource && rec.gradeSource.length > 0 },
  { name: "chain_present", severity: "warning", check: (rec) => 
      rec.narratorAr && rec.narratorAr.length > 0 },
  { name: "collection_exists", severity: "error", check: (rec, ctx) => 
      ctx.collections.has(rec.collectionId) },
  { name: "unique_hadith_number", severity: "error", check: (rec, ctx) => 
      !ctx.seenHas.has(`${rec.collectionId}:${rec.hadithNumber}:${rec.bookNumber}`) },
];
```

#### LOAD
```typescript
// Idempotent upsert with conflict resolution
async function loadRecords<T>(store: IStorage, records: T[], table: string): Promise<LoadResult> {
  // 1. Begin transaction (if Postgres)
  // 2. For each record:
  //    - Compute conflict key (e.g., surah+ayah, collection+hadithNumber+bookNumber)
  //    - Check existing contentSha256
  //    - If identical: skip (no-op)
  //    - If different: UPDATE with new content + new contentSha256 + updatedAt
  //    - If new: INSERT
  // 3. Update source_registry.lastIngestedAt, artifactSha256
  // 4. Commit transaction
  // 5. Return stats
}
```

---

## 3. RIGHTS-GATED INGESTION

### 3.1 Pre-Ingestion Gate

```typescript
async function canIngestSource(sourceId: string, environment: "development" | "production"): Promise<boolean> {
  const resource = providerResourceRegistry.find(r => r.sourceId === sourceId);
  const rights = rightsLedger.find(r => r.rightsId === resource?.rightsId);
  
  if (!resource || !rights) return false;
  
  // Check usage permission for "full_text" (ingestion = full text access)
  const result = evaluateResourceUsage(resource, rights, "full_text", environment);
  
  if (!result.allowed) {
    console.log(`[ingest] BLOCKED ${sourceId}: ${result.reason}`);
    return false;
  }
  
  // Check credentials
  if (resource.credentialsRequired && !resource.credentialsConfigured) {
    console.log(`[ingest] BLOCKED ${sourceId}: credentials not configured`);
    return false;
  }
  
  return true;
}
```

### 3.2 Rights Decision → Ingestion Permission Matrix

| Rights Decision | `full_text` Ingestion | `api_access` Ingestion | `cache` Ingestion |
|-----------------|----------------------|------------------------|-------------------|
| `cleared` | ✅ Allowed | ✅ Allowed | ✅ Allowed |
| `api_only` | 🚫 Forbidden | ✅ Allowed (live only) | 🚫 Forbidden |
| `cleared_with_attribution` | ✅ Allowed | ✅ Allowed | ✅ Allowed |
| `needs_review` | 🚫 Forbidden | 🚫 Forbidden | 🚫 Forbidden |
| `development_only` | ✅ Dev only | ✅ Dev only | ✅ Dev only |
| `reference_only` | 🚫 Forbidden | 🚫 Forbidden | 🚫 Forbidden |
| `blocked` | 🚫 Forbidden | 🚫 Forbidden | 🚫 Forbidden |

---

## 4. INCREMENTAL / DIFFERENTIAL INGESTION

### 4.1 Change Detection

| Source | Change Detection Method |
|--------|------------------------|
| Tanzil | New version release → new artifact SHA-256 |
| OpenITI | New RELEASE commit → new commit SHA |
| QuranEnc | API `last_updated` field per edition |
| AlQuran Cloud | No versioning → hash comparison per surah |
| Sunnah.com | API `last_modified` or hash comparison |
| Quran Foundation | API `updated_at` per resource |

### 4.2 Differential Load Strategy

```typescript
async function differentialLoad(sourceId: string): Promise<void> {
  const currentArtifact = await fetchArtifactMetadata(sourceId);
  const storedArtifact = await getStoredArtifactMetadata(sourceId);
  
  if (currentArtifact.sha256 === storedArtifact.sha256) {
    console.log(`[ingest] ${sourceId}: No changes (${currentArtifact.sha256.slice(0,16)}...)`);
    return;
  }
  
  console.log(`[ingest] ${sourceId}: Changes detected — re-ingesting`);
  await fullIngest(sourceId);
  
  // Update stored metadata
  await updateStoredArtifactMetadata(sourceId, currentArtifact);
}
```

---

## 5. ERROR HANDLING & DEAD LETTER QUEUE

### 5.1 Ingestion Error Categories

| Category | Action | Retry |
|----------|--------|-------|
| **Network timeout** | Exponential backoff (max 3) | ✅ |
| **HTTP 429 (rate limit)** | Honor `Retry-After`, backoff | ✅ |
| **HTTP 403/401** | Alert — credentials/rights issue | ❌ Manual |
| **Checksum mismatch** | Alert — artifact corrupted/changed | ❌ Manual |
| **Schema validation failure** | Log to DLQ, continue | ❌ Manual review |
| **Rights gate failure** | Alert — rights changed | ❌ Manual |
| **Arabic integrity failure** | Log to DLQ, quarantine record | ❌ Manual review |

### 5.2 Dead Letter Queue Schema

```typescript
export const ingestionDeadLetter = pgTable("ingestion_dead_letter", {
  id: serial("id").primaryKey(),
  sourceId: text("source_id").notNull(),
  resourceId: text("resource_id"),
  recordKey: text("record_key").notNull(),  // e.g., "2:255" or "bukhari:1:1"
  rawPayload: jsonb("raw_payload").notNull(),
  errorCode: text("error_code").notNull(),
  errorMessage: text("error_message").notNull(),
  severity: text("severity").notNull(),  // "error" | "warning"
  status: text("status").notNull().default("open"),  // "open" | "resolved" | "ignored"
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
  resolvedBy: integer("resolved_by").references(() => users.id),
  resolutionNote: text("resolution_note"),
});
```

---

## 6. AUDIT LOGGING

### 6.1 Ingestion Audit Table

```typescript
export const ingestionAudit = pgTable("ingestion_audit", {
  id: serial("id").primaryKey(),
  sourceId: text("source_id").notNull(),
  resourceId: text("resource_id"),
  operation: text("operation").notNull(),  // "full_ingest" | "differential" | "retry"
  environment: text("environment").notNull(),  // "development" | "production"
  trigger: text("trigger").notNull(),  // "scheduled" | "manual" | "webhook" | "boot"
  recordsProcessed: integer("records_processed").default(0),
  recordsInserted: integer("records_inserted").default(0),
  recordsUpdated: integer("records_updated").default(0),
  recordsSkipped: integer("records_skipped").default(0),
  recordsFailed: integer("records_failed").default(0),
  artifactSha256Before: text("artifact_sha256_before"),
  artifactSha256After: text("artifact_sha256_after"),
  durationMs: integer("duration_ms"),
  status: text("status").notNull(),  // "success" | "partial" | "failed"
  errorSummary: text("error_summary"),
  initiatedBy: integer("initiated_by").references(() => users.id),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});
```

---

## 7. SCHEDULING & ORCHESTRATION

### 7.1 Recommended Schedule

| Source | Frequency | Trigger |
|--------|-----------|---------|
| Tanzil Quran | On release (rare) | Manual / GitHub release webhook |
| OpenITI | On new RELEASE commit | Manual / GitHub tag webhook |
| QuranEnc Translations | Daily 03:00 UTC | Cron |
| QuranEnc Tafsir | On-demand (live) | N/A |
| AlQuran Cloud | On-demand (live) | N/A |
| MP3Quran | On-demand (live) | N/A |
| Sunnah.com | Daily 04:00 UTC | Cron (if credentials) |
| Quran Foundation | Daily 05:00 UTC | Cron (if OAuth2) |
| IIIF Manifests | Weekly | Cron |

### 7.2 Concurrency Control

```typescript
// Only one ingestion per source at a time
const ingestionLocks = new Map<string, Promise<void>>();

async function withIngestionLock<T>(sourceId: string, fn: () => Promise<T>): Promise<T> {
  const existing = ingestionLocks.get(sourceId);
  if (existing) {
    throw new Error(`Ingestion already running for ${sourceId}`);
  }
  
  const promise = fn().finally(() => {
    ingestionLocks.delete(sourceId);
  });
  
  ingestionLocks.set(sourceId, promise);
  return promise;
}
```

---

## 8. DEVELOPMENT vs PRODUCTION PIPELINE

| Aspect | Development | Production |
|--------|-------------|------------|
| **Database** | In-memory (MemStorage) | Neon PostgreSQL |
| **Sources** | All registered (including dev-only) | Only `productionReady: true` + `cleared` rights |
| **Seed** | Runs on every boot | Runs via migration + manual trigger |
| **Ingestion** | Manual script execution | Scheduled + webhook triggered |
| **Validation** | Lenient (warnings only) | Strict (errors block load) |
| **DLQ** | In-memory log | Persistent table + alerts |
| **Rollback** | N/A (ephemeral) | Point-in-time recovery (Neon) |

---

## 9. TESTING STRATEGY

### 9.1 Unit Tests (Per Transform)

```typescript
// tests/ingest/quran-transform.test.ts
describe("Quran transform", () => {
  it("parses 6236 verses from Tanzil format", () => {
    const sample = "1|1|بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ\n1|2|الحَمدُ لِلَّهِ رَبِّ العٰلَمينَ";
    const records = parseTanzil(sample);
    expect(records).toHaveLength(2);
    expect(records[0].surahNumber).toBe(1);
    expect(records[0].ayahNumber).toBe(1);
    expect(records[0].textArSource).toBe("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ");
  });
  
  it("rejects malformed lines", () => {
    const sample = "1|1|text\nmalformed\n2|1|text";
    expect(() => parseTanzil(sample)).toThrow();
  });
  
  it("computes correct SHA-256 per verse", () => {
    const record = { textArSource: "بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ" };
    expect(computeSha256(record.textArSource)).toBe("expected_hash");
  });
});
```

### 9.2 Integration Tests (Full Pipeline)

```typescript
// tests/ingest/integration.test.ts
describe("Ingestion pipeline", () => {
  let store: IStorage;
  
  beforeAll(async () => {
    store = createTestStorage(); // Neon branch or test container
  });
  
  it("ingests Tanzil Quran completely", async () => {
    await ingestSource("src-tanzil-uthmani-min-1-1-acquired", store);
    const surahs = await store.getAllSurahs();
    const ayahs = await store.getAyahsBySurah(1);
    expect(surahs).toHaveLength(114);
    expect(ayahs).toHaveLength(7);
  });
  
  it("respects rights gate for Sunnah.com", async () => {
    // Without credentials configured
    await expect(ingestSource("src-sunnah-api", store)).rejects.toThrow("credentials not configured");
  });
});
```

### 9.3 Golden Master Tests (Arabic Fidelity)

```typescript
// tests/ingest/arabic-fidelity.test.ts
describe("Arabic text fidelity", () => {
  const goldenVerses = [
    { surah: 1, ayah: 1, expected: "بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ" },
    { surah: 2, ayah: 255, expected: "اللَّهُ لا إِلٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ..." },
    // ... 20 verified verses from Tanzil
  ];
  
  goldenVerses.forEach(({ surah, ayah, expected }) => {
    it(`Surah ${surah}:${ayah} matches golden master`, async () => {
      const ayahRecord = await store.getAyah(surah, ayah);
      expect(ayahRecord.textArSource).toBe(expected);
    });
  });
});
```

---

## 10. ROLLBACK & DISASTER RECOVERY

### 10.1 Rollback Procedure

```bash
# 1. Identify last good ingestion_audit record
SELECT * FROM ingestion_audit 
WHERE source_id = 'src-tanzil-uthmani-min-1-1-acquired' 
  AND status = 'success' 
ORDER BY completed_at DESC LIMIT 1;

# 2. Restore from Neon point-in-time (if Postgres)
# Neon Console → Branches → Point-in-time restore

# 3. Or re-ingest from known-good artifact
# Scripts use pinned artifact SHA-256 — deterministic
```

### 10.2 Data Loss Scenarios

| Scenario | Recovery | RTO | RPO |
|----------|----------|-----|-----|
| Bad ingestion (corrupt data) | Rollback to previous audit point | < 15 min | 0 (deterministic re-ingest) |
| Database corruption | Neon point-in-time restore | < 30 min | < 1 min (Neon default) |
| Artifact source unavailable | Use last acquired immutable artifact | Immediate | 0 |
| Rights revoked mid-ingestion | Gate prevents load; existing data untouched | N/A | 0 |

---

## 11. MONITORING & ALERTING

### 11.1 Key Metrics

| Metric | Target | Alert Threshold |
|--------|--------|-----------------|
| Ingestion duration (Quran) | < 60s | > 120s |
| Ingestion duration (OpenITI) | < 300s | > 600s |
| Records failed | 0 | > 0 |
| DLQ size | 0 | > 10 |
| Artifact SHA mismatch | Never | Any |
| Rights gate blocks | 0 (expected for dev) | Unexpected in prod |

### 11.2 Health Endpoint Extension

```typescript
// GET /api/health/ingestion
{
  "lastSuccessfulIngest": {
    "src-tanzil-uthmani-min-1-1-acquired": "2026-12-01T03:00:00Z",
    "src-quranenc-translations": "2026-12-09T03:15:00Z"
  },
  "deadLetterQueue": { "open": 0, "resolved": 3 },
  "rightsGateBlocks": { "development": 2, "production": 0 },
  "nextScheduled": "2026-12-10T03:00:00Z"
}
```

---

## 12. IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Week 1-2)
- [ ] Create `ingestion_audit` and `ingestion_dead_letter` tables
- [ ] Implement `evaluateResourceUsage` gate in ingestion entry point
- [ ] Build generic `Acquire → Verify → Transform → Validate → Load` framework
- [ ] Port existing `seedDatabase` to new pipeline (Quran, hadith samples, knowledge)

### Phase 2: OpenITI Ingestion (Week 2-3)
- [ ] Implement OpenITI artifact download (pinned commit)
- [ ] Build YAML metadata parser + text segmenter
- [ ] Implement 32 MiB budget enforcement
- [ ] Load all 158 versions with provenance linkage

### Phase 3: Translation/Tafsir Ingestion (Week 3-4)
- [ ] QuranEnc translations (cacheable) — scheduled daily sync
- [ ] QuranEnc Al-Muyassar (live) — on-demand only
- [ ] AlQuran Cloud (live) — on-demand only
- [ ] Attribution rendering in reader

### Phase 4: Hadith Corpus (Week 4-6)
- [ ] Sunnah.com OAuth2 + API integration
- [ ] Licensed hadith text acquisition (separate track)
- [ ] Full corpus ingestion with chain normalization
- [ ] Grading authority linkage

### Phase 5: Audio/Manuscript (Week 6-8)
- [ ] MP3Quran metadata sync (already working)
- [ ] Quran Foundation audio (after OAuth2)
- [ ] IIIF manifest ingestion for PDM manuscripts
- [ ] BULAC Qur'an already working — add more

### Phase 6: Hardening (Week 8-10)
- [ ] Comprehensive test suite (unit + integration + golden master)
- [ ] Monitoring dashboard + alerts
- [ ] Rollback procedures documented + tested
- [ ] Production deployment with Neon branch

---

**End of Ingestion Pipeline**  
*This pipeline design extends the existing `seed.ts` pattern. All stages respect the source governance registry and rights ledger. No ingestion occurs without explicit rights clearance.*