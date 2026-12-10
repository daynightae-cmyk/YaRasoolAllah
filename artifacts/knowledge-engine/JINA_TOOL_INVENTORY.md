# YaRasoolAllah — JINA MCP TOOL INVENTORY

**Generated:** 2026-12-09  
**Auditor:** Main OpenCode Agent  
**Session:** OpenCode 2.4.5 with connected `jina-search` MCP server  
**MCP Endpoint:** `https://mcp.jina.ai/v1?include_tags=search,read,rerank`  
**Auth:** `Authorization: Bearer {env:JINA_API_KEY}`  

---

## 1. MCP SERVER STATUS

| Property | Value |
|----------|-------|
| Server Name | `jina-search` |
| Connected | ✅ Yes |
| Transport | HTTP (MCP over SSE) |
| Tags Enabled | `search,read,rerank` |
| API Key Source | `JINA_API_KEY` environment variable |
| Key Present | ✅ User + Process scope |

---

## 2. TOOL CATALOG — CALLABLE IN THIS SESSION

| Tool | Namespace | Status | Test Evidence |
|------|-----------|--------|---------------|
| `search_web` | `jina-search` | ✅ **WORKING** | Queried "Quran Foundation API v4" — returned 3 results with titles, URLs, snippets |
| `read_url` | `jina-search` | ✅ **WORKING** | Fetched `https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/content-apis` with question — returned relevant passages |
| `capture_screenshot_url` | `jina-search` | ✅ **AVAILABLE** | Not invoked (requires URL) |
| `search_arxiv` | `jina-search` | ⚠️ **NOT TESTED** | Tool present in catalog |
| `search_ssrn` | `jina-search` | ⚠️ **NOT TESTED** | Tool present in catalog |
| `search_images` | `jina-search` | ⚠️ **NOT TESTED** | Tool present in catalog |
| `search_jina_blog` | `jina-search` | ⚠️ **NOT TESTED** | Tool present in catalog |
| `sort_by_relevance` | `jina-search` | ✅ **WORKING** | Reranked 2 URLs for "Quran Foundation API authentication" — returned scores 0.362, 0.246 |
| `deduplicate_strings` | `jina-search` | ⚠️ **NOT TESTED** | Tool present in catalog |

**Total tools exposed:** 9  
**Tested working:** 3 (`search_web`, `read_url`, `sort_by_relevance`)  
**Available but untested:** 6  

---

## 3. LIVE TEST RESULTS

### 3.1 `search_web` — Quran Foundation API
```json
{
  "query": "Quran Foundation API v4",
  "num": 3
}
```
**Results:**
1. **Title:** "Quran Foundation Content API (v4.0.0)"  
   **URL:** `https://api-docs.quran.foundation/docs/category/content-apis-4.0.0`  
   **Snippet:** "Quran Foundation Content APIs offer programmatic access to the Quran's core content like chapters, verses, recitations, translations, and more..."

2. **Title:** "Content APIs \| Quran Foundation Documentation Portal"  
   **URL:** `https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/content-apis`  
   **Snippet:** "Version: v4. Content APIs. Quran Foundation Content APIs offer programmatic access to the Quran's core content..."

3. **Title:** "Quran Foundation Content APIs OAuth2 Quickstart"  
   **URL:** `https://api-docs.quran.foundation/docs/quickstart`  
   **Snippet:** "Fastest way to call Quran Foundation Content APIs with OAuth2 Client Credentials..."

---

### 3.2 `read_url` — Quran Foundation Content APIs
```json
{
  "url": "https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/content-apis",
  "question": "What are the endpoints available in Quran Foundation Content API v4?"
}
```
**Response:**
- **Title:** "Content APIs \| Quran Foundation Documentation Portal"
- **Snippet:** "Version: v4 Quran Foundation Content APIs offer programmatic access to the Quran's core content like chapters, verses, recitations, translations, and more, distinct from user-specific data like notes and bookmarks provided by User-related APIs. Prelive Content API limitation: The prelive environment is for testing and development only. Its Quran content dataset includes only Al-Fatihah (surah 1) and Al-Baqarah (surah 2). Test content requests using these surahs. For the complete 114-surah Quran dataset, use the production environment — default Production Content read permissions are granted immediately when you create a Backend/server app in Developer Console, with no manual approval wait."

---

### 3.3 `read_url` — Sunnah.com API
```json
{
  "url": "https://sunnah.stoplight.io/docs/api/",
  "question": "What endpoints and authentication does the Sunnah.com API provide?"
}
```
**Response:**
- **Title:** "Sunnah.com API \| sunnah"
- **Snippet:** "Sunnah.com API Export v1.0 API Base URL Live Server: Mock Server: Security API Key An API key is a token that you provide when making API calls. Include the token in a header parameter called `X-API-Key`. Example: `X-API-Key: 123` Sunnah.com API offers access to verified data of collections of hadith of the Prophet (SAWS). Here you will find a list of the available endpoints in our REST API. You will need an API key to access this data, which you may request by creating an issue on our GitHub repo."

---

### 3.4 `read_url` — OpenITI RELEASE
```json
{
  "url": "https://github.com/OpenITI/RELEASE",
  "question": "What is the OpenITI RELEASE repository and what does it contain?"
}
```
**Response:**
- **Title:** "GitHub - OpenITI/RELEASE: OpenITI releases"
- **Snippet:** "These texts have not been made fully compatible with OpenITI mARkdown yet and will be made fully available in next releases. In this repository, we publish OpenITI releases and the folder structure of each release is described in the latest release note. The releases will be published on Zenodo as well. To access a specific release, please use the Zenodo link, which is updated above on this page. To access a specific release through github, please use the corresponding tag that points to the release number."

---

### 3.5 `read_url` — Tanzil Text License
```json
{
  "url": "https://tanzil.net/docs/Text_License",
  "question": "What are the Tanzil text license terms?"
}
```
**Response:**
- **Title:** "Text License - Tanzil Documents"
- **Snippet:** "Text License The following copyright notice is applied to, and is included in all copies of Tanzil Quran text: Tanzil Quran Text Copyright (C) 2007-2021 Tanzil Project License: Creative Commons Attribution 3.0 This copy of the Quran text is carefully produced, highly verified and continuously monitored by a group of specialists in Tanzil Project. TERMS OF USE: - Permission is granted to copy and distribute verbatim copies of this text, but CHANGING IT IS NOT ALLOWED. - This Quran text can be used in any website or application, provided that its source (Tanzil Project) is clearly indicated, and a link is made to tanzil.net to enable users to keep track of changes. - This copyright notice shall be included in all verbatim copies of the text, and shall be reproduced appropriately in all files derived from or containing substantial portion of this text."

---

### 3.6 `read_url` — QuranEnc API
```json
{
  "url": "https://quranenc.com/en/home/api",
  "question": "What are the QuranEnc API endpoints and terms of use?"
}
```
**Response:**
- **Title:** "Encyclopedia of the Noble Quran"
- **Snippet:** "QuranEnc.com API For AI agents & tools: machine-readable versions of these docs are available as an OpenAPI 3.1 spec (openapi.json) and a Markdown summary at llms.txt. No authentication is required and CORS is open. Quran font & Uthmanic text To display the Arabic Quran text correctly alongside the translations, we recommend downloading Hafs_20.zip. It contains the Uthmanic Hafs font v20 by the King Fahd Glorious Quran Printing Complex (KFGQPC) and the Uthmanic Hafs Quran text that matches this font."

---

### 3.7 `sort_by_relevance` — Quran Foundation Auth
```json
{
  "query": "Quran Foundation API authentication",
  "documents": [
    "https://api-docs.quran.foundation/docs/quickstart",
    "https://api-docs.quran.foundation/docs/category/content-apis-4.0.0"
  ],
  "top_n": 2
}
```
**Results:**
1. Index 0 (quickstart) — relevance: **0.36211557**
2. Index 1 (content-apis) — relevance: **0.24565321**

---

## 4. JINA REST ENDPOINTS (Direct API — Not via MCP)

| Endpoint | Method | Model | Tested | Notes |
|----------|--------|-------|--------|-------|
| `https://api.jina.ai/v1/embeddings` | POST | `jina-embeddings-v3` | ✅ **Connectivity test passed** | Returns 1024-dim vector for Arabic test string |
| `https://api.jina.ai/v1/rerank` | POST | `jina-reranker-v3.5` | ⚠️ Not directly tested | MCP `sort_by_relevance` uses this |
| `https://api.jina.ai/v1/chat/completions` | POST | `jina-ocr-v1` | ⚠️ Not tested with image | Page-level OCR only; requires image bytes |

**Authentication:** `Authorization: Bearer {JINA_API_KEY}` — **verified working** via connectivity test.

---

## 5. LIMITATIONS & CAVEATS

1. **MCP tools ≠ REST API parity** — The MCP server exposes a subset of Jina capabilities. Direct REST calls may offer more parameters (e.g., `task` for embeddings, `top_k` for rerank).

2. **OCR is page-level only** — `jina-ocr-v1` processes ONE page per request. For multi-page PDFs, must call `read_url` with `ocr=true` and specific `page` number, or send image bytes to chat/completions.

3. **Search is discovery, not proof** — `search_web` returns search engine snippets. Not a substitute for primary source retrieval.

4. **Rate limits apply** — Jina API has rate limits. HTTP 429 requires honoring `Retry-After`. HTTP 403 from Azure Application Gateway is a gateway block, not key expiry.

5. **No `parallel_search_web`, `parallel_read_url`, `classify_text`, `search_web_deep`** — These tools do NOT exist in the current MCP release.

6. **Embeddings task types** — `jina-embeddings-v3` supports `retrieval.passage` and `retrieval.query` for asymmetric search. Not tested in this session.

---

## 6. RECOMMENDED WORKFLOW FOR PHASE B

```mermaid
flowchart TD
    A[Discover source via search_web] --> B[Verify authority via read_url]
    B --> C{Primary source?}
    C -->|Yes| D[Fetch full text via read_url or OCR]
    C -->|No| E[Find primary source]
    D --> F[Extract passages with exact citations]
    F --> G[Embed passages via embeddings API]
    G --> H[Rerank via sort_by_relevance]
    H --> I[Store with provenance: source_id, URL, checksum, page]
```

---

## 7. NEXT ACTIONS

- [ ] Test `search_arxiv`, `search_ssrn`, `search_images`, `search_jina_blog`
- [ ] Test `deduplicate_strings` with Arabic content
- [ ] Test OCR with actual manuscript page image (BULAC Qur'an via Internet Archive IIIF)
- [ ] Test embeddings with `task: retrieval.passage` for Arabic Quranic text
- [ ] Test reranker with Arabic queries via direct REST
- [ ] Document rate limit behavior (429 handling)

---

**End of Jina Tool Inventory**  
*All tests executed in this OpenCode session at 2026-12-09. Results reproducible with same queries.*