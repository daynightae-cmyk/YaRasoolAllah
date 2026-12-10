# YaRasoolAllah — ARABIC RETRIEVAL EVALUATION

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Status:** **NOT RUN** — No evaluation executed; this document defines the framework and baseline requirements  
**Based on:** `shared/schema.ts`, `server/storage.ts` (search implementation), `shared/knowledge-registry.ts`, Jina embeddings/reranker capabilities  

---

## 1. EVALUATION FRAMEWORK

### 1.1 Purpose

Measure the platform's ability to **retrieve relevant Arabic Islamic content** given Arabic queries, using:
- **Lexical search** (current: PostgreSQL `ILIKE` / in-memory `includes`)
- **Semantic search** (planned: Jina embeddings + reranker)
- **Hybrid search** (planned: lexical + semantic fusion)

### 1.2 Evaluation Dimensions

| Dimension | Definition | Measurement |
|-----------|------------|-------------|
| **Precision@K** | Of top-K results, how many are relevant? | `relevant_in_top_k / k` |
| **Recall@K** | Of all relevant items, how many in top-K? | `relevant_in_top_k / total_relevant` |
| **MRR (Mean Reciprocal Rank)** | Rank of first relevant result | `1 / rank_of_first_relevant` |
| **nDCG** | Ranking quality with graded relevance | Standard nDCG formula |
| **Abstention Rate** | Query returns no results when corpus has none | `empty_results / queries_with_no_evidence` |
| **False Positive Rate** | Returns results for non-existent content | `results_for_fabricated_queries / fabricated_queries` |
| **Arabic Diacritic Sensitivity** | Does search work with/without diacritics? | Compare results with/without tashkeel |
| **Variant Spelling Robustness** | Handles hamza/ya/ta-marbuta variants | Query variants → same relevant results |

---

## 2. CURRENT SEARCH IMPLEMENTATION

### 2.1 Hadith Search (from `server/storage.ts`)

```typescript
// PgStorage (PostgreSQL)
async searchHadith(query: string): Promise<HadithRecord[]> {
  return await this.db
    .select()
    .from(hadithRecords)
    .where(
      or(
        ilike(hadithRecords.textAr, `%${query}%`),
        ilike(hadithRecords.narratorAr, `%${query}%`),
        ilike(hadithRecords.bookNameAr, `%${query}%`),
        ilike(hadithRecords.chapterNameAr, `%${query}%`),
      ),
    );
}

// MemStorage (In-memory)
async searchHadith(query: string): Promise<HadithRecord[]> {
  const q = query.toLowerCase();
  return Array.from(this.hadithRecords.values()).filter(
    (r) =>
      r.textAr.toLowerCase().includes(q) ||
      r.narratorAr.toLowerCase().includes(q) ||
      r.bookNameAr.toLowerCase().includes(q) ||
      r.chapterNameAr.toLowerCase().includes(q),
  );
}
```

**Limitations:**
- No Arabic normalization (diacritics, hamza forms, ta-marbuta)
- No stemming/lemmatization
- No semantic understanding (synonyms, related concepts)
- Case-insensitive but Arabic has no case
- `ILIKE` uses database collation (may not handle Arabic properly)

### 2.2 Knowledge Search (Not Implemented)

No dedicated search endpoint for knowledge entries. Only:
- `GET /api/content/knowledge` — all entries
- `GET /api/content/knowledge/category/:category` — filter by category
- Client-side filtering only

### 2.3 Quran Search (Not Implemented)

No search across Quran text. Only:
- `GET /api/content/surahs/:number/ayahs` — full surah

---

## 3. ARABIC NORMALIZATION PIPELINE (Required)

### 3.1 Normalization Layers

| Layer | Transformations | Purpose |
|-------|-----------------|---------|
| **NFC** | Unicode Normalization Form C | Canonical composition |
| **Tatweel Removal** | Remove `ـ` (U+0640) | Search ignores elongation |
| **Hamza Standardization** | `أ` `إ` `آ` `ؤ` `ئ` → `ا` (configurable) | Match across hamza forms |
| **Ya/Ya-Makhsura** | `ى` → `ي` | Match final ya forms |
| **Ta-Marbuta** | `ة` → `ه` (configurable) | Match ta-marbuta/ha |
| **Diacritic Stripping** | Remove all tashkeel (optional separate field) | Diacritic-insensitive search |
| **Digit Normalization** | Arabic-Indic `٠-٩` → Western `0-9` | Cross-script numbers |

### 3.2 Implementation (PostgreSQL)

```sql
-- Arabic normalization function
CREATE OR REPLACE FUNCTION normalize_arabic(text_input TEXT, strip_diacritics BOOLEAN DEFAULT TRUE)
RETURNS TEXT AS $$
DECLARE
  result TEXT := text_input;
BEGIN
  -- NFC normalization
  result := result::TEXT; -- Assume input is already NFC
  
  -- Remove tatweel
  result := regexp_replace(result, 'ـ', '', 'g');
  
  IF strip_diacritics THEN
    -- Remove all Arabic diacritics (tashkeel)
    result := regexp_replace(result, '[\u064B-\u065F\u0670]', '', 'g');
  END IF;
  
  -- Standardize hamza forms (optional - may lose distinction)
  -- result := regexp_replace(result, '[أإآ]', 'ا', 'g');
  -- result := regexp_replace(result, '[ؤئ]', 'ء', 'g');
  
  -- Ya-makhsura to ya
  result := regexp_replace(result, 'ى', 'ي', 'g');
  
  -- Ta-marbuta to ha (optional)
  -- result := regexp_replace(result, 'ة', 'ه', 'g');
  
  -- Arabic-Indic digits to Western
  result := translate(result, '٠١٢٣٤٥٦٧٨٩', '0123456789');
  
  RETURN result;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Generated column for search
ALTER TABLE quran_ayahs ADD COLUMN text_ar_search TEXT 
  GENERATED ALWAYS AS (normalize_arabic(text_ar_source, true)) STORED;

ALTER TABLE hadith_records ADD COLUMN text_ar_search TEXT 
  GENERATED ALWAYS AS (normalize_arabic(text_ar_source, true)) STORED;

ALTER TABLE knowledge_entries ADD COLUMN content_ar_search TEXT 
  GENERATED ALWAYS AS (normalize_arabic(content_ar_source, true)) STORED;

-- Trigram index for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_quran_ayahs_ar_trgm ON quran_ayahs USING gin (text_ar_search gin_trgm_ops);
CREATE INDEX idx_hadith_records_ar_trgm ON hadith_records USING gin (text_ar_search gin_trgm_ops);
CREATE INDEX idx_knowledge_entries_ar_trgm ON knowledge_entries USING gin (content_ar_search gin_trgm_ops);
```

---

## 4. SEMANTIC SEARCH WITH JINA EMBEDDINGS

### 4.1 Embedding Strategy

| Component | Model | Task Type | Dimensions |
|-----------|-------|-----------|------------|
| **Passage Embedding** | `jina-embeddings-v3` | `retrieval.passage` | 1024 |
| **Query Embedding** | `jina-embeddings-v3` | `retrieval.query` | 1024 |
| **Reranker** | `jina-reranker-v3.5` | — | Score 0-1 |

### 4.2 Pipeline

```typescript
// 1. Offline: Embed all content passages
async function embedCorpus(store: IStorage): Promise<void> {
  const passages = await getAllSearchablePassages(store);
  
  for (const passage of passages) {
    const embedding = await jinaEmbeddings({
      input: passage.normalizedText,
      model: "jina-embeddings-v3",
      task: "retrieval.passage",
    });
    
    await store.saveEmbedding({
      contentType: passage.contentType,
      contentId: passage.contentId,
      chunkId: passage.chunkId,
      vector: embedding,
      textHash: sha256(passage.normalizedText),
    });
  }
}

// 2. Online: Search
async function semanticSearch(query: string, topK: number = 50): Promise<SearchResult[]> {
  const queryEmbedding = await jinaEmbeddings({
    input: query,
    model: "jina-embeddings-v3",
    task: "retrieval.query",
  });
  
  // Vector similarity search (pgvector or external)
  const candidates = await vectorSearch(queryEmbedding, topK * 3);
  
  // Rerank with cross-encoder
  const reranked = await jinaRerank({
    query,
    documents: candidates.map(c => c.text),
    topN: topK,
    model: "jina-reranker-v3.5",
  });
  
  return reranked.map((r, i) => ({
    ...candidates[r.index],
    semanticScore: r.relevanceScore,
    rank: i + 1,
  }));
}

// 3. Hybrid: Combine lexical + semantic
async function hybridSearch(query: string, topK: number = 20): Promise<SearchResult[]> {
  const [lexical, semantic] = await Promise.all([
    lexicalSearch(query, topK * 2),
    semanticSearch(query, topK * 2),
  ]);
  
  // Reciprocal Rank Fusion
  const fused = reciprocalRankFusion([lexical, semantic], 60); // k=60
  return fused.slice(0, topK);
}
```

### 4.3 Vector Storage (pgvector)

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE content_embeddings (
  id BIGSERIAL PRIMARY KEY,
  content_type TEXT NOT NULL,      -- 'quran' | 'hadith' | 'knowledge'
  content_id TEXT NOT NULL,        -- polymorphic ID
  chunk_id TEXT NOT NULL,          -- e.g., 'surah:ayah', 'hadith:123', 'knowledge:456:chunk1'
  vector VECTOR(1024) NOT NULL,    -- jina-embeddings-v3
  text_hash CHAR(64) NOT NULL,     -- SHA-256 of normalized text
  model_version TEXT NOT NULL DEFAULT 'jina-embeddings-v3',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE (content_type, content_id, chunk_id)
);

CREATE INDEX idx_content_embeddings_vector 
  ON content_embeddings USING ivfflat (vector vector_cos_ops) 
  WITH (lists = 100);

CREATE INDEX idx_content_embeddings_type_id 
  ON content_embeddings (content_type, content_id);
```

---

## 5. GOLD-STANDARD EVALUATION SET

### 5.1 Test Queries (20 Arabic Queries)

| # | Query (Arabic) | Query (English) | Expected Content Type | Relevant Items (Known) |
|---|----------------|-----------------|----------------------|------------------------|
| 1 | `نية` | Intention | Hadith | Bukhari 1, Muslim 1907 |
| 2 | `حب لأخيه` | Love for brother | Hadith | Bukhari 13, Muslim 45 |
| 3 | `ظلم` | Injustice | Hadith | Muslim 2577 (Hadith Qudsi) |
| 4 | `رحمة` | Mercy | Hadith | Tirmidhi 1924 |
| 5 | `الشهادة` | Shahada | Knowledge | pillar-shahada |
| 6 | `الصلاة` | Salah | Knowledge | pillar-salah |
| 7 | `الزكاة` | Zakat | Knowledge | pillar-zakat |
| 8 | `الصوم` | Sawm | Knowledge | pillar-sawm |
| 9 | `الحج` | Hajj | Knowledge | pillar-hajj |
| 10 | `التوحيد` | Tawhid | Knowledge | aqeedah-tawhid |
| 11 | `أركان الإيمان` | Articles of Faith | Knowledge | aqeedah-iman |
| 12 | `أذكار الصباح` | Morning Azkar | Knowledge | azkar-morning |
| 13 | `سيد الاستغفار` | Sayyid al-Istighfar | Knowledge | azkar-morning |
| 14 | `ميلاد النبي` | Prophet's Birth | Knowledge | seerah-birth |
| 15 | `بدء الوحي` | First Revelation | Knowledge | seerah-revelation |
| 16 | `بسم الله الرحمن الرحيم` | Basmalah | Quran | 1:1, 2:1, 113:1, 114:1 |
| 17 | `آية الكرسي` | Ayat al-Kursi | Quran | 2:255 |
| 18 | `قل هو الله أحد` | Surah Al-Ikhlas | Quran | 112:1-4 |
| 19 | `التفسير الميسر` | Al-Muyassar Tafsir | Tafsir | All surahs via QuranEnc |
| 20 | `عام الفيل` | Year of Elephant | Seerah | seerah-birth |

### 5.2 Relevance Judgments (Graded)

| Grade | Meaning |
|-------|---------|
| **3** | Exact match — primary source for this query |
| **2** | Highly relevant — directly addresses query |
| **1** | Partially relevant — mentions query concept |
| **0** | Not relevant |

**Example for Query 1 (`نية`):**
| Content | Grade | Reason |
|---------|-------|--------|
| Bukhari 1: "إنما الأعمال بالنيات" | 3 | Primary source |
| Muslim 1907: Same hadith | 3 | Parallel primary |
| Tirmidhi 1924: "الراحمون يرحمهم الرحمن" | 0 | Different topic |
| Pillar-shahada | 0 | Different topic |

---

## 6. EVALUATION METHODOLOGY

### 6.1 Offline Evaluation (Batch)

```typescript
interface EvaluationResult {
  query: string;
  queryId: number;
  system: "lexical" | "semantic" | "hybrid";
  topK: number;
  results: RetrievedResult[];
  metrics: {
    precisionAtK: number;
    recallAtK: number;
    mrr: number;
    ndcg: number;
  };
}

async function runEvaluation(
  system: "lexical" | "semantic" | "hybrid",
  queries: TestQuery[],
  kValues: number[] = [1, 3, 5, 10, 20]
): Promise<EvaluationResult[]> {
  const results: EvaluationResult[] = [];
  
  for (const query of queries) {
    const retrieved = await searchSystem[system](query.arabic, Math.max(...kValues));
    const judged = retrieved.map((r, i) => ({
      ...r,
      rank: i + 1,
      relevance: query.judgments[r.contentId] ?? 0,
    }));
    
    const metrics = computeMetrics(judged, query.relevantIds, kValues);
    results.push({ query: query.arabic, queryId: query.id, system, topK: Math.max(...kValues), results: judged, metrics });
  }
  
  return results;
}
```

### 6.2 Online Evaluation (A/B Test)

| Metric | Measurement |
|--------|-------------|
| **Click-through rate** | User clicks result / impressions |
| **Dwell time** | Time on result page |
| **Reformulation rate** | User modifies query after results |
| **Zero-result rate** | Queries returning 0 results |
| **User satisfaction** | Explicit feedback (thumbs up/down) |

---

## 7. BASELINE REQUIREMENTS (Before Launch)

| Requirement | Target | Status |
|-------------|--------|--------|
| **Lexical search with Arabic normalization** | Implemented + indexed | ❌ Not implemented |
| **Gold-standard set (20 queries) judged** | 3 qualified reviewers | ❌ Not created |
| **Precision@10 ≥ 0.7** | For gold queries | ❌ Not measured |
| **Recall@20 ≥ 0.8** | For gold queries | ❌ Not measured |
| **Abstention on fabricated queries** | 100% (no false positives) | ❌ Not tested |
| **Diacritic-insensitive search** | Works with/without tashkeel | ❌ Not implemented |
| **Semantic search (Jina)** | Hybrid > lexical alone | ❌ Not implemented |
| **Reranker improves nDCG** | +10% over lexical | ❌ Not tested |
| **Arabic variant handling** | Hamza/ya/ta-marbuta | ❌ Not implemented |

---

## 8. TEST CASES FOR EDGE CONDITIONS

### 8.1 Diacritic Variants

| Query Variant | Should Match |
|---------------|--------------|
| `نية` | `نِيَّة` `نِيَّة` `نية` |
| `رحمن` | `رَحْمٰن` `رحمن` `الرحمن` |
| `مُؤمن` | `مؤمن` `مُؤْمِن` `مومن` |

### 8.2 Hamza Variants

| Query | Should Match |
|-------|--------------|
| `إيمان` | `ايمان` `إیمان` `اِيمان` |
| `قرآن` | `قران` `قُرْآن` `قرءان` |
| `مسؤول` | `مسئول` `مُسْؤُول` |

### 8.3 Ta-Marbuta / Ha

| Query | Should Match |
|-------|--------------|
| `صلاة` | `صله` `صَلاَة` `صلاة` |
| `زكاة` | `زكه` `زَكَاة` `زكاة` |

### 8.4 Fabricated Queries (Must Return Empty)

| Query | Expected |
|-------|----------|
| `حديث عن القمر الأخضر` | Empty (no such hadith) |
| `سورة المحبة` | Empty (no such surah) |
| `صحيح البخاري حديث 99999` | Empty (doesn't exist) |
| `تفسير الجلالين لسورة 115` | Empty (only 114 surahs) |

---

## 9. TOOLING FOR EVALUATION

### 9.1 Jina Embeddings Test

```bash
# Test Arabic embedding quality
curl -X POST https://api.jina.ai/v1/embeddings \
  -H "Authorization: Bearer $JINA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "jina-embeddings-v3",
    "task": "retrieval.passage",
    "input": ["بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ", "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ"]
  }'
```

### 9.2 Jina Reranker Test

```bash
curl -X POST https://api.jina.ai/v1/rerank \
  -H "Authorization: Bearer $JINA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "jina-reranker-v3.5",
    "query": "نية",
    "documents": [
      "إنما الأعمال بالنيات",
      "الراحمون يرحمهم الرحمن",
      "لا إله إلا الله"
    ],
    "top_n": 3
  }'
```

---

## 10. IMPLEMENTATION CHECKLIST

### Phase 1: Lexical Foundation (Week 1)
- [ ] Add `normalize_arabic()` PostgreSQL function
- [ ] Add generated `*_search` columns to all content tables
- [ ] Create pg_trgm indexes
- [ ] Update search endpoints to use normalized columns
- [ ] Test diacritic-insensitive search

### Phase 2: Gold Standard (Week 1-2)
- [ ] Recruit 3 qualified reviewers
- [ ] Create 20-query evaluation set with relevance judgments
- [ ] Store in `evaluation_set` table with immutable hashes
- [ ] Run baseline lexical evaluation

### Phase 3: Semantic Layer (Week 2-3)
- [ ] Add pgvector extension + `content_embeddings` table
- [ ] Implement offline embedding job (all content)
- [ ] Implement online semantic search + rerank
- [ ] Implement hybrid search (RRF fusion)

### Phase 4: Evaluation (Week 3)
- [ ] Run full evaluation: lexical vs semantic vs hybrid
- [ ] Measure precision/recall/MRR/nDCG
- [ ] Test edge cases (diacritics, variants, fabricated)
- [ ] Document results + decision

### Phase 5: Production Hardening (Week 4)
- [ ] A/B test framework
- [ ] Monitoring dashboard (latency, zero-result rate, CTR)
- [ ] Fallback to lexical if semantic fails
- [ ] Query logging for continuous improvement

---

## 11. SUCCESS CRITERIA FOR LAUNCH

| Metric | Minimum | Target |
|--------|---------|--------|
| **Lexical Precision@10** | 0.60 | 0.75 |
| **Lexical Recall@20** | 0.70 | 0.85 |
| **Hybrid Precision@10** | 0.70 | 0.85 |
| **Hybrid Recall@20** | 0.80 | 0.90 |
| **Abstention on fabricated** | 100% | 100% |
| **Diacritic invariance** | 100% | 100% |
| **Variant spelling recall** | 90% | 95% |
| **Semantic latency (p95)** | < 500ms | < 200ms |
| **Zero hallucinated citations** | 100% | 100% |

---

**End of Arabic Retrieval Evaluation Framework**  
*This document defines the evaluation methodology. No evaluation has been executed as of 2026-12-09. Gold-standard set creation and reviewer recruitment are prerequisites.*