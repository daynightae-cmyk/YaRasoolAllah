# YaRasoolAllah — RELIGIOUS REVIEW QUEUE

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Status:** **ZERO reviews completed** — All content pending scholarly review  
**Based on:** `shared/schema.ts` (`content_reviews` table), `shared/source-registry.ts` (editorialStatus), `shared/knowledge-registry.ts` (reviewStatus), `client/src/data/*.ts` (reviewStatus fields)  

---

## 1. REVIEW FRAMEWORK

### 1.1 Review Principles (Non-Negotiable)

| Principle | Enforcement |
|-----------|-------------|
| **No model-generated religious content** | Every record must trace to a source; model only organizes evidence |
| **Source proves the claim** | Reviewer verifies source identity, location, and fidelity |
| **Qualified reviewer required** | Reviewer must have documented Islamic studies qualification |
| **Explicit decision** | `approved` | `rejected` | `needs_revision` — no implicit approval |
| **Abstention when no evidence** | Reviewer must mark "insufficient evidence" rather than guess |
| **Separate layers** | Arabic text accuracy ≠ grading accuracy ≠ historical claim accuracy |

### 1.2 Review Categories

| Category | What is Reviewed | Required Expertise |
|----------|------------------|-------------------|
| **Quran Text** | Arabic fidelity to Tanzil Uthmani-min, diacritics, orthography | Quranic recitation (tajwid), rasm knowledge |
| **Quran Translation** | Meaning accuracy, translator attribution, edition currency | Arabic + target language, tafsir knowledge |
| **Tafsir** | Attribution to author, edition verification, content fidelity | Tafsir specialization, manuscript studies |
| **Hadith Text** | Arabic exactness to edition, narrator chain completeness | Hadith sciences (mustalah), manuscript collation |
| **Hadith Grading** | Grade attribution to named scholar/work, disagreement noted | Hadith grading (jarh wa ta'dil) |
| **Seerah/History** | Event chronology, variant narrations preserved, source cited | Seerah methodology, historical criticism |
| **Children's Adaptations** | Age-appropriateness, no prophetic depiction, source traceability | Islamic education, child development |
| **Aqeedah/Fiqh** | Consensus vs. scholarly difference, madhhab attribution | Usul al-fiqh, aqeedah specialization |

---

## 2. CURRENT REVIEW STATE

### 2.1 Content Awaiting Review (All Categories)

| Content Type | Records | Review Status | Source Verification |
|--------------|---------|---------------|---------------------|
| **Quran Surahs** | 114 | `verified` (metadata only) | Tanzil SHA-256 verified |
| **Quran Ayahs** | 6,236 | `verified` (text only) | Tanzil SHA-256 verified |
| **Quran Translations** | 5 editions | `pending_review` | API source verified, translation accuracy NOT reviewed |
| **Tafsir (Al-Muyassar)** | 114 surahs | `pending_review` | QuranEnc API verified, content NOT reviewed |
| **Hadith Collections** | 6 | `pending_review` | Metadata only, no text |
| **Hadith Records** | 4 | `editorial_review_pending` | **Development samples only** — explicitly NOT for production |
| **Knowledge Entries** | ~30 | `verified` (self-declared) | General references, NO volume/page verification |
| **OpenITI Works** | 65 | `verified_bibliographic` | Bibliographic only; `scholarly_review_pending` for all |
| **OpenITI Versions** | 158 | `cleared_public_domain` | Rights cleared; text fidelity NOT reviewed |
| **Children's Stories** | 45 | `editorial_review_pending` + `scholarly_review_pending` | Source IDs referenced; adaptations NOT reviewed |
| **Audio** | 1 provider | `pending_review` | MP3Quran streaming verified; reciter/riwayah NOT reviewed |

### 2.2 Review Queue Summary

| Queue | Count | Priority | Blockers |
|-------|-------|----------|----------|
| **Quran Translation Accuracy** | 5 editions | P0 | No qualified reviewer assigned |
| **Tafsir Content (Al-Muyassar)** | 114 surahs | P0 | No tafsir specialist reviewer |
| **Hadith Development Samples** | 4 | P1 | Explicitly dev-only; full corpus needed first |
| **Knowledge Entries** | ~30 | P1 | General sources need specific volume/page |
| **OpenITI Works (Scholarly)** | 65 | P2 | Requires subject specialists per domain |
| **Children's Adaptations** | 45 | P2 | Requires Islamic education + child development reviewer |
| **Audio Reciter Verification** | 200+ reciters | P3 | Requires qira'at specialist |

**Total items needing scholarly review: 200+** (excluding 6,236 Quran ayahs which are checksum-verified against Tanzil)

---

## 3. REVIEW PROCESS DESIGN

### 3.1 Review Workflow

```mermaid
flowchart TD
    A[Content Ingested] --> B{Automated Checks Pass?}
    B -->|No| C[Reject to DLQ]
    B -->|Yes| D[Assign to Reviewer]
    D --> E[Reviewer Examines Source]
    E --> F{Arabic Text Exact?}
    F -->|No| G[Mark: arabic_accuracy = divergence]
    F -->|Yes| H{Grading Attributed Correctly?}
    H -->|No| I[Mark: grading_accuracy = disputed]
    H -->|Yes| J{Historical Claims Sourced?}
    J -->|No| K[Mark: needs_revision]
    J -->|Yes| L[Decision: approved / rejected]
    L --> M[Record in content_reviews]
    M --> N[Update content.reviewStatus]
```

### 3.2 Reviewer Qualification Requirements

| Role | Minimum Qualification | Verification |
|------|----------------------|--------------|
| **Quran Reviewer** | Ijazah in Quran recitation (Hafs) + Tajwid certification | Certificate copy + sanad |
| **Hadith Reviewer** | Graduate degree in Hadith sciences (Mustalah) OR recognized ijazah in Sahihayn | Degree/ijazah copy |
| **Tafsir Reviewer** | Graduate degree in Tafsir/Quranic studies + publication record | Degree + publications |
| **Seerah/History Reviewer** | Graduate degree in Islamic History/Seerah + publication record | Degree + publications |
| **Fiqh/Aqeedah Reviewer** | Graduate degree in Usul al-Fiqh/Aqeedah + madhhab authorization | Degree + ijazah |
| **Children's Content Reviewer** | Islamic education qualification + child development training | Certification + portfolio |

**Platform does NOT issue fatwas or scholarly licenses.** Reviewers validate fidelity to sources only.

### 3.3 Review Decision Schema (Enhanced)

```typescript
// Extended from shared/schema.ts contentReviews
interface ContentReviewDecision {
  // Core decision
  decision: "approved" | "rejected" | "needs_revision" | "insufficient_evidence";
  
  // Granular accuracy flags
  arabicAccuracy: "exact" | "minor_variants" | "significant_divergence" | "not_applicable";
  gradingAccuracy: "correct" | "disputed" | "incorrect" | "not_applicable";
  historicalAccuracy: "sourced" | "disputed" | "unsourced" | "not_applicable";
  translationAccuracy: "faithful" | "acceptable" | "divergent" | "not_applicable";
  attributionAccuracy: "complete" | "partial" | "missing" | "not_applicable";
  
  // Source verification
  sourceVerified: boolean;
  sourceLocationVerified: boolean;  // volume, page, line/byte
  editionVerified: boolean;
  
  // Reviewer metadata
  reviewerQualification: string;    // e.g., "PhD Hadith, Medina University"
  reviewerAffiliation: string;      // e.g., "Dar al-Ifta, Egypt"
  reviewerSanad: string | null;     // Chain of transmission if applicable
  
  // Notes
  decisionNote: string;             // Required for non-approved
  sourceNotes: string;              // Discrepancies found
  variantNotes: string;             // Known variants documented
  
  // Timestamps
  reviewedAt: string;               // ISO 8601
  nextReviewDue: string | null;     // For periodic re-review
}
```

---

## 4. GOLD-STANDARD EVALUATION SET

### 4.1 Purpose

Create a **small, fixed Arabic evaluation set** (10-20 items) with **qualified reviewer sign-off** to:
- Measure Arabic retrieval precision/recall
- Detect hallucinated citations
- Benchmark OCR accuracy
- Validate normalization pipeline

### 4.2 Evaluation Set Design

| Item | Content Type | Source | Verification Method |
|------|--------------|--------|---------------------|
| 1 | Quran 1:1-7 | Tanzil Uthmani-min | Checksum match |
| 2 | Quran 2:255 (Ayat al-Kursi) | Tanzil Uthmani-min | Checksum match |
| 3 | Quran 112:1-4 | Tanzil Uthmani-min | Checksum match |
| 4 | Hadith: Bukhari 1 (Intentions) | Darussalam ed. vol 1 p 12 | Physical volume collation |
| 5 | Hadith: Muslim 2577 (Hadith Qudsi) | Darussalam ed. vol 4 p 1987 | Physical volume collation |
| 6 | Tafsir: Al-Muyassar 1:1 | QuranEnc API + printed ed. | Side-by-side comparison |
| 7 | Tafsir: Ibn Kathir 1:1 | OpenITI version JK000161 | Digital collation |
| 8 | Seerah: Birth year (Year of Elephant) | Ibn Hisham vol 1 p 155 | Physical volume |
| 9 | Seerah: First revelation | Bukhari 3 + Muslim 160 | Hadith collection collation |
| 10 | Aqeedah: Tawhid definition | Al-Aqeedah al-Wasitiyya p 23 | Physical text |
| 11 | Fiqh: Wudu conditions | Fath al-Bari vol 1 p 234 | Physical text |
| 12 | Children's: Mercy adaptation | Source: Bukhari Adab 13 | Source traceability |
| 13 | Audio: Al-Afasy Surah 1 | MP3Quran stream | Waveform + metadata |
| 14 | Manuscript: BULAC folio 1v | Internet Archive IIIF | Visual inspection |
| 15 | Translation: Sahih International 1:1 | AlQuran Cloud + printed | Side-by-side |
| 16 | Variant reading: Warsh 1:1 | Tanzil Warsh (if acquired) | Checksum match |
| 17 | Hadith grading dispute: Tirmidhi 1924 | Tirmidhi + Ibn Hajar notes | Scholarly sources |
| 18 | Historical date: Badr 17 Ramadan 2 AH | Tabari Tarikh vol 2 p 456 | Physical text |
| 19 | Supplication: Sayyid al-Istighfar | Hisn al-Muslim p 45 | Physical text |
| 20 | OCR test: Scanned page (known text) | Synthetic | Character accuracy |

**Each item requires:**
- ✅ Physical/digital source verified by qualified reviewer
- ✅ Exact location (volume, page, line, byte offset)
- ✅ Reviewer signature + date + qualification
- ✅ Stored in `evaluation_set` table with immutable hash

### 4.3 Evaluation Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Arabic exact match rate** | 100% for Quran | `textArSource === goldenMaster` |
| **Citation precision** | 100% | Every citation resolves to exact source location |
| **Citation recall** | 100% | No claim without citation |
| **Fabrication rate** | 0% | Zero invented verses/hadith/quotes |
| **False positive rate** | < 1% | Search returns only relevant results |
| **OCR character accuracy** | > 99.5% | On synthetic + real manuscript pages |
| **Abstention rate** | Tracked | "Insufficient evidence" decisions recorded |

---

## 5. REVIEW QUEUE MANAGEMENT

### 5.1 Priority Scoring

```typescript
function calculateReviewPriority(item: ReviewQueueItem): number {
  let score = 0;
  
  // Content criticality
  if (item.contentType === "quran") score += 100;
  else if (item.contentType === "hadith") score += 80;
  else if (item.contentType === "tafsir") score += 70;
  else if (item.contentType === "seerah") score += 60;
  else if (item.contentType === "knowledge") score += 40;
  else if (item.contentType === "children") score += 30;
  
  // Production exposure
  if (item.productionExposed) score += 50;
  
  // Current status
  if (item.reviewStatus === "editorial_review_pending") score += 20;
  if (item.reviewStatus === "scholarly_review_pending") score += 10;
  
  // Risk factors
  if (item.hasGrading) score += 30;      // Grading errors = high risk
  if (item.hasHistoricalClaims) score += 20;
  if (item.isChildrensContent) score += 15; // Depiction policy
  
  return score;
}
```

### 5.2 Queue Dashboard (Proposed)

| View | Filters | Columns |
|------|---------|---------|
| **My Assignments** | `reviewerId = current` | Content, Priority, Due Date, Status |
| **By Content Type** | `contentType` | Count, Avg Priority, Oldest |
| **Overdue** | `nextReviewDue < now` | Content, Reviewer, Days Overdue |
| **Unassigned** | `reviewerId IS NULL` | Content, Priority, Required Expertise |
| **Gold Standard** | `isGoldStandard = true` | Item, Last Reviewed, Next Due |

---

## 6. REVIEWER ONBOARDING

### 6.1 Required Documentation

1. **Qualification Proof** — Degree/certificate/ijazah (PDF upload)
2. **Affiliation Verification** — Institutional email or letter
3. **Conflict of Interest Declaration** — None for platform content
4. **Review Guidelines Acknowledgment** — Signed digital agreement
5. **Sample Review** — Complete 3 gold-standard items as calibration

### 6.2 Calibration Process

| Step | Description |
|------|-------------|
| 1 | Reviewer completes 3 gold-standard items |
| 2 | Platform compares to reference decisions |
| 3 | Discrepancies discussed with senior reviewer |
| 4 | If aligned → reviewer activated |
| 5 | If not → additional training + re-calibration |

### 6.3 Ongoing Quality Assurance

- **Inter-rater reliability:** Monthly kappa score on overlapping reviews
- **Drift detection:** Quarterly re-review of 5% approved items
- **Feedback loop:** Reviewer flagged issues → pipeline fixes → re-ingest

---

## 7. CURRENT REVIEW ASSIGNMENTS (All Vacant)

| Content Area | Items | Required Expertise | Assigned Reviewer | Status |
|--------------|-------|-------------------|-------------------|--------|
| Quran Translation (5 editions) | 5 | Arabic + target language | **VACANT** | Unassigned |
| Tafsir Al-Muyassar | 114 surahs | Tafsir specialization | **VACANT** | Unassigned |
| Hadith Samples (4) | 4 | Hadith sciences | **VACANT** | Dev-only |
| Knowledge Entries | ~30 | Respective domain | **VACANT** | Unassigned |
| OpenITI Seerah Works | 10 | Seerah/History | **VACANT** | Unassigned |
| OpenITI Tafsir Works | 12 | Tafsir | **VACANT** | Unassigned |
| OpenITI Hadith Works | 23 | Hadith | **VACANT** | Unassigned |
| OpenITI Adab Works | 18 | Arabic literature | **VACANT** | Unassigned |
| Children's Stories | 45 | Islamic education + child dev | **VACANT** | Unassigned |
| Audio Reciters | 200+ | Qira'at specialization | **VACANT** | Unassigned |

---

## 8. ESCALATION & DISPUTE RESOLUTION

### 8.1 Disagreement Protocol

| Scenario | Resolution |
|----------|------------|
| Two reviewers disagree on grading | Senior hadith specialist casts deciding vote |
| Arabic variant disputed | Collate manuscripts; document all variants; present options |
| Historical date conflict | Present all narrations with chains; no single date imposed |
| Translation divergence | Show both with translator attribution; no "official" version |

### 8.2 Appeal Process

1. Content creator flags review decision
2. Senior reviewer (different from original) re-examines
3. Decision documented with reasoning
4. Final decision recorded in `content_reviews` with `appeal: true`

---

## 9. DOCUMENTATION & TRACEABILITY

### 9.1 Review Record Retention

| Record | Retention | Storage |
|--------|-----------|---------|
| Review decisions | Permanent | `content_reviews` table |
| Reviewer qualifications | Permanent | Secure document store |
| Gold standard evaluations | Permanent | `evaluation_set` table |
| Calibration results | 5 years | Audit log |
| Dispute resolutions | Permanent | `content_reviews` with `appeal: true` |

### 9.2 Public Transparency

- Review status visible in UI for each content item
- Reviewer name/affiliation shown (with permission)
- Decision notes summarized for users
- "Last reviewed: YYYY-MM-DD by Dr. X (Institution)" displayed

---

## 10. IMMEDIATE NEXT STEPS

1. **Recruit 3-5 qualified reviewers** — Priority: Quran translation, Hadith, Tafsir
2. **Build gold-standard evaluation set** — 20 items with physical source verification
3. **Implement enhanced `content_reviews` schema** — Add granular accuracy flags
4. **Create reviewer dashboard** — Assignment, tracking, calibration
5. **Run first calibration round** — All reviewers on gold standard
6. **Schedule monthly review cycles** — Prioritize production-exposed content

---

**End of Religious Review Queue**  
*This queue tracks ALL content requiring scholarly review. No content is marked RELIGIOUSLY REVIEWED without explicit qualified reviewer decision recorded in `content_reviews`. Zero reviews completed as of 2026-12-09.*