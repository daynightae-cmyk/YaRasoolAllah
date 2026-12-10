# YaRasoolAllah — CONTENT PROVENANCE SCHEMA

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Based on:** `shared/schema.ts` (current), `shared/source-registry.ts`, `shared/knowledge-registry.ts`, `shared/source-governance.ts`, audit findings  

---

## 1. CURRENT SCHEMA ANALYSIS

### 1.1 Existing Tables with Provenance Fields

| Table | Current Provenance Fields | Gaps |
|-------|---------------------------|------|
| `quran_surahs` | `source`, `source_url` | No checksum, no artifact version, no acquisition date |
| `quran_ayahs` | `source` | No per-ayah source tracking, no checksum, no OCR metadata |
| `hadith_collections` | `source` (string) | No source registry link, no rights ledger link |
| `hadith_records` | `provenance` (text), `grade_source`, `grade_assessor` | No source registry FK, no chain/narrator normalization, no manuscript reference |
| `knowledge_entries` | `source`, `source_url` | No source registry FK, no work/version link, no content hash |
| `content_reviews` | `reviewer_id`, `decision`, `decision_note` | No link to source registry, no scholarly reviewer qualification |

### 1.2 Source Governance Tables (Already Separate)

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `source_registry` | Source identity + editorial status | `sourceId` (PK), `title`, `provider`, `kind`, `canonicalUrl`, `version`, `artifactSha256`, `checkedAt`, `editorialStatus`, `notes` |
| `rights_ledger` | Rights decision + permissions | `rightsId` (PK), `sourceId` (FK), `decision`, `licenseName`, `licenseUrl`, `termsSnapshotPath`, `attribution`, `permissions` (jsonb), `checkedAt`, `reviewNote` |
| `provider_resource_registry` | Integration config | `resourceId` (PK), `sourceId` (FK), `rightsId` (FK), `provider`, `resourceType`, `integrationMode`, `endpoint`, `acquisitionStatus`, `credentialsRequired`, `credentialsConfigured`, `allowedUsages`, `productionReady` |

**Gap:** Content tables (`quran_ayahs`, `hadith_records`, `knowledge_entries`) do **not** reference `source_registry.sourceId` or `provider_resource_registry.resourceId`.

---

## 2. PROPOSED ENHANCED PROVENANCE SCHEMA

### 2.1 Design Principles

1. **Immutable source reference** — Every content row links to a `source_registry` entry via FK
2. **Separate text layers** — SOURCE_TEXT | OCR_TRANSCRIPTION | NORMALIZED_TEXT | EDITORIAL_EXPLANATION | HISTORICAL_CLAIM | SCHOLARLY_OPINION | REVIEW_DECISION
3. **Granular location** — Volume, page, line, hadith number, chapter, verse — exactly as source gives it
4. **Rights enforcement** — `evaluateResourceUsage()` gates every read/write at application layer
5. **Review traceability** — Scholarly reviewer, qualification, date, decision, notes
6. **Content hash** — SHA-256 of source text for change detection

### 2.2 Enhanced Table Definitions (Drizzle/TypeScript)

```typescript
// ============================================================
// QURAN — Enhanced with source registry linkage
// ============================================================
export const quranSurahs = pgTable("quran_surahs", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  revelationType: text("revelation_type").notNull(),
  ayahCount: integer("ayah_count").notNull(),
  // --- Provenance ---
  sourceId: text("source_id").notNull().references(() => sourceRegistry.sourceId),
  resourceId: text("resource_id").references(() => providerResourceRegistry.resourceId),
  artifactSha256: text("artifact_sha256").notNull(), // of the source file
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const quranAyahs = pgTable("quran_ayahs", {
  id: serial("id").primaryKey(),
  surahNumber: integer("surah_number").notNull().references(() => quranSurahs.number),
  ayahNumber: integer("ayah_number").notNull(),
  // --- Text layers (NEVER overwrite source) ---
  textArSource: text("text_ar_source").notNull(),           // SOURCE_TEXT — verbatim from artifact
  textArNormalized: text("text_ar_normalized"),             // NORMALIZED_TEXT — searchable, diacritics standardized
  textArOcr: text("text_ar_ocr"),                           // OCR_TRANSCRIPTION — if OCR was used
  textArOcrModel: text("text_ar_ocr_model"),                // e.g., "jina-ocr-v1"
  textArOcrPage: integer("text_ar_ocr_page"),               // page number in source
  textArOcrCheckedAt: timestamp("text_ar_ocr_checked_at", { withTimezone: true }),
  translationEn: text("translation_en"),
  translationSourceId: text("translation_source_id").references(() => sourceRegistry.sourceId),
  translationResourceId: text("translation_resource_id").references(() => providerResourceRegistry.resourceId),
  transliteration: text("transliteration"),
  // --- Provenance ---
  sourceId: text("source_id").notNull().references(() => sourceRegistry.sourceId),
  resourceId: text("resource_id").references(() => providerResourceRegistry.resourceId),
  contentSha256: text("content_sha256").notNull(),          // hash of textArSource
  createdAt: timestamp("created_at").defaultNow(),
});

// Unique constraint on (surah, ayah) already exists

// ============================================================
// HADITH — Enhanced with full chain + source linkage
// ============================================================
export const hadithCollections = pgTable("hadith_collections", {
  id: text("id").primaryKey(), // "bukhari", "muslim", ...
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  compiler: text("compiler").notNull(),
  totalHadithCount: integer("total_hadith_count").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  isAvailable: boolean("is_available").notNull().default(false),
  // --- Provenance ---
  sourceId: text("source_id").notNull().references(() => sourceRegistry.sourceId),
  resourceId: text("resource_id").references(() => providerResourceRegistry.resourceId),
  editionStatement: text("edition_statement"), // e.g., "Darussalam 1422H"
  editor: text("editor"),
  publisher: text("publisher"),
  publicationYear: integer("publication_year"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const hadithRecords = pgTable("hadith_records", {
  id: serial("id").primaryKey(),
  collectionId: text("collection_id").notNull().references(() => hadithCollections.id),
  bookNumber: integer("book_number").notNull(),
  bookNameAr: text("book_name_ar").notNull(),
  chapterNameAr: text("chapter_name_ar").notNull(),
  hadithNumber: integer("hadith_number").notNull(),
  // --- Chain (exactly as source) ---
  narratorAr: text("narrator_ar").notNull(),           // Full chain as printed
  narratorNormalized: text("narrator_normalized"),     // Parsed narrators for search
  // --- Text layers ---
  textArSource: text("text_ar_source").notNull(),      // SOURCE_TEXT — verbatim
  textArNormalized: text("text_ar_normalized"),        // NORMALIZED_TEXT
  textEn: text("text_en"),
  // --- Grading (exactly as attributed) ---
  gradeAr: text("grade_ar").notNull(),
  gradeEn: text("grade_en"),
  gradeSource: text("grade_source").notNull(),         // e.g., "البخاري (1) ومسلم (1907)"
  gradeAssessor: text("grade_assessor"),               // Named scholar if known
  gradeAssessorSourceId: text("grade_assessor_source_id").references(() => sourceRegistry.sourceId),
  // --- Provenance ---
  sourceId: text("source_id").notNull().references(() => sourceRegistry.sourceId),
  resourceId: text("resource_id").references(() => providerResourceRegistry.resourceId),
  provenance: text("provenance").notNull(),            // Human-readable trace
  manuscriptRef: text("manuscript_ref"),               // e.g., "MS. Fatih 123, fol. 45v"
  volume: text("volume"),
  page: text("page"),
  contentSha256: text("content_sha256").notNull(),
  // --- Review ---
  editorialReviewStatus: text("editorial_review_status").notNull().default("pending_review"),
  contentAvailability: text("content_availability").notNull().default("development_sample"),
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================
// KNOWLEDGE — Enhanced with work/version linkage
// ============================================================
export const knowledgeEntries = pgTable("knowledge_entries", {
  id: serial("id").primaryKey(),
  contentKey: text("content_key").unique(),
  category: text("category").notNull(),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  // --- Text layers ---
  contentArSource: text("content_ar_source").notNull(),      // SOURCE_TEXT
  contentArNormalized: text("content_ar_normalized"),        // NORMALIZED_TEXT
  contentArOcr: text("content_ar_ocr"),                      // OCR_TRANSCRIPTION
  contentArOcrModel: text("content_ar_ocr_model"),
  contentArOcrPage: integer("content_ar_ocr_page"),
  contentEn: text("content_en"),
  summaryAr: text("summary_ar").notNull(),
  summaryEn: text("summary_en"),
  // --- Source linkage (OpenITI work + version) ---
  workId: text("work_id").references(() => workRegistry.workId), // from knowledge-registry
  versionId: text("version_id").references(() => digitalVersionRegistry.versionId),
  sourceId: text("source_id").notNull().references(() => sourceRegistry.sourceId),
  resourceId: text("resource_id").references(() => providerResourceRegistry.resourceId),
  sourceLocation: text("source_location"), // e.g., "Vol. 3, p. 145, lines 12-18"
  // --- Classification ---
  reviewStatus: text("review_status").notNull().default("pending_review"),
  reviewNote: text("review_note"),
  tags: jsonb("tags").default([]),
  difficulty: text("difficulty").notNull().default("beginner"),
  readTimeMinutes: integer("read_time_minutes").notNull().default(0),
  relatedIds: jsonb("related_ids").default([]),
  contentSha256: text("content_sha256").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================
// CHILDREN'S ADAPTATIONS — Explicitly separate from source text
// ============================================================
export const childrenAdaptations = pgTable("children_adaptations", {
  id: serial("id").primaryKey(),
  adaptationId: text("adaptation_id").notNull().unique(),
  titleAr: text("title_ar").notNull(),
  summaryAr: text("summary_ar").notNull(),
  ageBand: text("age_band").notNull(), // "6-8" | "9-12" | "13-15"
  // --- Source references (NOT direct quotes) ---
  sourceIds: jsonb("source_ids").notNull().default([]), // array of source_registry.sourceId
  workIds: jsonb("work_ids").notNull().default([]),     // array of knowledge-registry workId
  // --- Governance ---
  adaptationLabel: text("adaptation_label").notNull().default("platform_original_not_a_direct_quote"),
  depictionPolicy: text("depiction_policy").notNull().default("no_prophetic_depiction"),
  productionLabel: text("production_label").default("platform_original"),
  productionNote: text("production_note"),
  editorialStatus: text("editorial_status").notNull().default("editorial_review_pending"),
  reviewStatus: text("review_status").notNull().default("scholarly_review_pending"),
  // --- Content (platform-original) ---
  contentAr: text("content_ar").notNull(),
  contentEn: text("content_en"),
  illustrationIds: jsonb("illustration_ids").default([]),
  // --- Provenance ---
  contentSha256: text("content_sha256").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================
// REVIEWS — Enhanced with scholarly qualification
// ============================================================
export const contentReviews = pgTable("content_reviews", {
  id: serial("id").primaryKey(),
  contentType: text("content_type").notNull(), // "quran" | "hadith" | "knowledge" | "children"
  contentId: text("content_id").notNull(),     // polymorphic: surah:ayah, hadith id, knowledge id, adaptation id
  reviewerId: integer("reviewer_id").references(() => users.id),
  reviewerQualification: text("reviewer_qualification"), // e.g., "PhD Islamic Studies, Al-Azhar"
  reviewerAffiliation: text("reviewer_affiliation"),
  decision: text("decision").notNull(), // "approved" | "rejected" | "needs_revision" | "pending"
  decisionNote: text("decision_note"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }).defaultNow(),
  // --- Source verification ---
  sourceVerified: boolean("source_verified").default(false),
  sourceNotes: text("source_notes"),
  arabicAccuracy: text("arabic_accuracy"), // "exact" | "minor_variants" | "significant_divergence"
  gradingAccuracy: text("grading_accuracy"), // "correct" | "disputed" | "incorrect"
});
```

---

## 3. TEXT LAYER DEFINITIONS

| Layer | Purpose | Mutability | Example |
|-------|---------|------------|---------|
| **SOURCE_TEXT** | Verbatim from artifact (image, PDF, API response) | **IMMUTABLE** — never modified after ingest | `"بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ"` |
| **OCR_TRANSCRIPTION** | Raw OCR output (if source was image/PDF) | Immutable — preserved for audit | `"بِسمِ اللهِ الرَّحمنِ الرَّحيمِ"` (OCR may differ) |
| **NORMALIZED_TEXT** | Search-ready: standardized diacritics, hamza forms, spacing | Derived — regenerated from SOURCE_TEXT | `"بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"` |
| **EDITORIAL_EXPLANATION** | Platform notes, variant readings, context | Mutable — editorial | `"Reading: Hafs 'an 'Asim. Warsh: بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"` |
| **HISTORICAL_CLAIM** | Factual claim about history/events (seerah, battles) | Mutable — scholarly | `"Battle of Badr occurred 17 Ramadan 2 AH"` |
| **SCHOLARLY_OPINION** | Attributed scholarly view (fiqh, tafsir, grading) | Mutable — attributed | `"Ibn Hajar grades this hadith as sahih in Fath al-Bari"` |
| **REVIEW_DECISION** | Outcome of scholarly review | Immutable once decided | `"Approved — source verified, Arabic exact, grading correct"` |

**Rule:** SOURCE_TEXT is the single source of truth. All other layers are derived or annotated. NEVER overwrite SOURCE_TEXT.

---

## 4. SOURCE LOCATION GRANULARITY

| Content Type | Required Location Fields |
|--------------|-------------------------|
| Quran ayah | `surah`, `ayah` (already in PK) |
| Hadith | `collection`, `bookNumber`, `bookName`, `chapterName`, `hadithNumber`, `volume`, `page`, `manuscriptRef` |
| Tafsir | `workId`, `versionId`, `volume`, `page`, `surah`, `ayah`, `lineRange` |
| Seerah/History | `workId`, `versionId`, `volume`, `page`, `chapter`, `section` |
| Book (OpenITI) | `workId`, `versionId`, `artifactPath`, `byteOffset` (optional) |
| Manuscript (IIIF) | `manifestUrl`, `canvasId`, `folio`, `region` (xywh) |
| Children's adaptation | `sourceIds[]`, `workIds[]` (references only — NOT direct quote) |

---

## 5. RIGHTS ENFORCEMENT AT SCHEMA LEVEL

### 5.1 Application-Layer Gate (Already Implemented)

```typescript
// From shared/source-governance.ts
evaluateResourceUsage(resource, rights, usage, environment): UsageGateResult
```

### 5.2 Required Checks Before Any Content Operation

| Operation | Required Check |
|-----------|----------------|
| `INSERT` content | `resource.acquisitionStatus === 'acquired_immutable' OR 'registered'` AND `rights.decision !== 'blocked' AND 'needs_review'` |
| `SELECT` full text | `evaluateResourceUsage(resource, rights, 'full_text', env).allowed === true` |
| `SELECT` via API | `evaluateResourceUsage(resource, rights, 'api_access', env).allowed === true` |
| `STREAM` audio | `evaluateResourceUsage(resource, rights, 'streaming', env).allowed === true` |
| `CACHE` | `evaluateResourceUsage(resource, rights, 'cache', env).allowed === true` |

### 5.3 Database-Level Constraints (Recommended)

```sql
-- Prevent inserting content without valid source registry entry
ALTER TABLE quran_ayahs
  ADD CONSTRAINT fk_quran_source
  FOREIGN KEY (source_id) REFERENCES source_registry(source_id)
  ON DELETE RESTRICT;

-- Prevent production content from development-only sources
CREATE OR REPLACE FUNCTION check_production_source()
RETURNS TRIGGER AS $$
BEGIN
  IF current_setting('app.environment', true) = 'production' THEN
    IF EXISTS (
      SELECT 1 FROM provider_resource_registry pr
      JOIN rights_ledger rl ON pr.rights_id = rl.rights_id
      WHERE pr.resource_id = NEW.resource_id
        AND (rl.decision = 'development_only' OR rl.decision = 'needs_review')
    ) THEN
      RAISE EXCEPTION 'Cannot insert production content from development-only source';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## 6. MIGRATION STRATEGY

### 6.1 Phase 1: Add FK Columns (Non-Breaking)

```sql
-- Add nullable FK columns to existing tables
ALTER TABLE quran_surahs ADD COLUMN source_id TEXT REFERENCES source_registry(source_id);
ALTER TABLE quran_surahs ADD COLUMN resource_id TEXT REFERENCES provider_resource_registry(resource_id);
ALTER TABLE quran_surahs ADD COLUMN artifact_sha256 TEXT;
ALTER TABLE quran_surahs ADD COLUMN acquired_at TIMESTAMPTZ;

ALTER TABLE quran_ayahs ADD COLUMN source_id TEXT REFERENCES source_registry(source_id);
ALTER TABLE quran_ayahs ADD COLUMN resource_id TEXT REFERENCES provider_resource_registry(resource_id);
ALTER TABLE quran_ayahs ADD COLUMN text_ar_source TEXT;        -- rename text_ar -> text_ar_source
ALTER TABLE quran_ayahs ADD COLUMN text_ar_normalized TEXT;
ALTER TABLE quran_ayahs ADD COLUMN translation_source_id TEXT REFERENCES source_registry(source_id);
ALTER TABLE quran_ayahs ADD COLUMN content_sha256 TEXT;

-- ... similar for hadith_collections, hadith_records, knowledge_entries
```

### 6.2 Phase 2: Backfill from Current Registry

```typescript
// Map current implicit sources to explicit source_registry entries
const sourceMap = {
  'tanzil': 'src-tanzil-uthmani-min-1-1-acquired',
  'client/src/data/hadithData.ts': 'src-quran-development-sample', // for dev samples
  'أركان الإسلام — الكتب الفقهية المعتمدة': 'src-library-bibliographic-registry', // for pillars
  // ...
};
```

### 6.3 Phase 3: Add NOT NULL Constraints (After Backfill)

```sql
ALTER TABLE quran_ayahs ALTER COLUMN source_id SET NOT NULL;
ALTER TABLE quran_ayahs ALTER COLUMN content_sha256 SET NOT NULL;
-- etc.
```

### 6.4 Phase 4: Add Text Layer Columns + Indexes

```sql
ALTER TABLE quran_ayahs ADD COLUMN text_ar_normalized TEXT;
CREATE INDEX idx_quran_ayahs_normalized ON quran_ayahs USING gin (to_tsvector('arabic', text_ar_normalized));
```

---

## 7. VALIDATION RULES (Application Layer)

| Rule | Enforcement Point |
|------|-------------------|
| SOURCE_TEXT never modified after insert | ORM `beforeUpdate` hook throws if `textArSource` changed |
| Every content row has valid `sourceId` | DB FK + application validation |
| `contentSha256` matches `textArSource` hash | Application computes on insert/update |
| `textArNormalized` derivable from `textArSource` | Test: `normalize(textArSource) === textArNormalized` |
| OCR fields only populated if `source.kind === 'primary_text'` AND source is image/PDF | Application validation |
| Children's adaptations NEVER have `textArSource` from hadith/Quran | Schema: separate table, no SOURCE_TEXT layer |
| Review decision requires `reviewerQualification` | Application validation on `contentReviews` insert |

---

## 8. SEARCH INDEXING STRATEGY

| Content | Searchable Field | Index Type |
|---------|-----------------|------------|
| Quran | `text_ar_normalized` | PostgreSQL `gin` + `to_tsvector('arabic')` |
| Hadith | `text_ar_normalized`, `narrator_normalized` | `gin` + trigram (`pg_trgm`) |
| Knowledge | `content_ar_normalized`, `title_ar` | `gin` + `to_tsvector('arabic')` |
| Cross-type | Unified `search_corpus` materialized view | `gin` on combined `tsvector` |

**Arabic Normalization Pipeline:**
1. Remove tatweel (ـ)
2. Standardize hamza forms (أ إ آ → ا)
3. Standardize ya/ya-makhsura (ى → ي)
4. Remove diacritics for search (optional separate column)
5. Preserve original in `textArSource`

---

## 9. AUDIT TRAIL

| Event | Logged Fields |
|-------|---------------|
| Content ingested | `contentId`, `sourceId`, `resourceId`, `contentSha256`, `acquiredAt`, `ingestedBy` |
| Content updated | `contentId`, `field`, `oldSha256`, `newSha256`, `updatedBy`, `reason` |
| Rights decision changed | `rightsId`, `oldDecision`, `newDecision`, `changedBy`, `reviewNote` |
| Review submitted | `reviewId`, `contentType`, `contentId`, `reviewerId`, `decision`, `arabicAccuracy`, `gradingAccuracy` |
| Source artifact re-verified | `sourceId`, `oldSha256`, `newSha256`, `verifiedBy`, `verificationMethod` |

---

## 10. SUMMARY OF CHANGES FROM CURRENT

| Area | Current | Proposed |
|------|---------|----------|
| Source linkage | Implicit (string `source`) | Explicit FK to `source_registry` |
| Text layers | Single `text_ar` | 7 layers (SOURCE, OCR, NORMALIZED, EDITORIAL, HISTORICAL, SCHOLARLY, REVIEW) |
| Hadith chain | Single `narrator_ar` | `narrator_ar` (source) + `narrator_normalized` (search) |
| Grading | `grade_source` string | `grade_source` + `grade_assessor_source_id` (FK) |
| Location | None / ad-hoc | Structured: volume, page, manuscript, line/byte range |
| Children's content | Mixed in `knowledge_entries` | Separate `children_adaptations` table with governance |
| Reviews | Basic | Scholarly qualification + source verification + accuracy flags |
| Rights enforcement | Application function only | DB constraints + application gates |
| Search | ILIKE on raw text | Normalized Arabic + tsvector + trigram |

---

**End of Content Provenance Schema**  
*This schema extends (does not replace) the existing Drizzle schema in `shared/schema.ts`. Migration must be idempotent and preserve all existing data.*