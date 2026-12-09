# Review: 013-sources-tafsir-visual

## Format validation — PASS
- Magic bytes: FFD8FF (JPEG) — verified
- Total bytes: 308,396
- SHA-256: e995414079cb3b906245cc6a8eacc73255a7d0f71c92adbaf5bc9370c745d655 — matches MCP generation metadata exactly
- Format: JPEG, 16:9 cinematic composition
- Source: black-forest-labs/flux-3-image-klein via MCP flux3_generate_reference (HTTP 200)
- Rights: INTERNAL_EVALUATION_ONLY — not for publication or production

## Visual quality vs approved reference (05_sources.png)
The generated image captures the core research hall architectural intent well:

**Matching elements (aligned with approved baseline):**
1. Research hall with warm stone walls — matches SourcesPage/TafsirPage research intent
2. Wooden reading desks with open manuscripts — matches comparative reading desks specification
3. Brass lantern on left wall — matches warm lighting fixtures
4. Pointed-arch window with mosque dome and minaret silhouette — matches archive/courtyard view
5. Bookshelves in background — matches source registry/archive intent
6. Open manuscript on foreground desk — matches manuscript panel specification
7. Brass desk lamp — matches warm restrained lighting
8. Warm stone/wood/brass/cream palette — matches approved visual identity
9. One clear centered eye-level camera — matches approved composition
10. Warm twilight light through arch — matches cinematic lighting intent

**Defects found:**
1. **Rendered text in-image (critical):** Large Arabic calligraphy title "أصل المصادر" at top, subtitle "حق التصريح", provenance tables with Arabic/English columns, citation panels, rights decision badges — all baked into the image. The prompt explicitly required clean unoccupied rectangular regions with NO text rendered.
2. **Baked-in UI controls:** Provenance tables, citation panels, rights decision labels are rendered into the image rather than left as clean DOM regions for the actual SourcesPage/TafsirPage components.
3. **No clean text regions:** Hero title, subtitle, description, source registry table, provenance badges, citation panels, rights decision labels areas are all occupied by baked-in elements rather than empty for DOM overlay.

## Element-level differences vs approved reference (8+)
1. Approved has top navigation bar — generated has none
2. Approved has left sidebar navigation rail — generated has none
3. Approved has statistic cards (17,842 / 126,309 / 8,764 / 6,312) — generated has none (numbers prohibited)
4. Approved has large central "أصل المصادر والتحقيق" calligraphy — generated has different Arabic title placement
5. Approved has source registry table with rows — generated has provenance table baked in right panel
6. Approved has rights decision labels and badges — generated has rights badges baked in bottom right
7. Approved has citation panels — generated has citation panels baked in foreground
8. Approved shows the research hall from a wider angle — generated is more focused on the central desk
9. Approved bookshelves show specific content — generated shows uniform books

## Protected functionality identified (from source code)
- TafsirPage.tsx: NOTE_KEY='tafsir-user-notes-v1', BOOKMARK_KEY='tafsir-bookmarks-v1', verseKey(surah,ayah), surah/ayah state, tab state, notes state, TAFSIR_WORKS import
- SourcesPage.tsx: providerResourceRegistry, rightsLedger, sourceRegistry, digitalVersionRegistry, getProviderAvailabilityMetrics, mediaAssetRegistry, providerPolicyRegistry, workRegistry, getEligibleDirectOpenItiVersions, EVIDENCE_STATUSES, PROVIDER_RIGHTS_STATE_LABELS, RIGHTS_DECISION_LABELS, rightsDecisionLabel function
- SourcesTreasury3D.tsx: lazy-loaded Three.js treasury (same InteriorScene3D shell pattern)
- No source/citation text rendered into geometry — DOM overlay carries governed text
- Rights decisions and provenance metadata are DOM-rendered, not scene textures

## Mobile composition notes (390x844, 360x800)
- The centered desk/composition should reflow to portrait; desks become side elements, manuscript scales as bottom area, text regions stack vertically for RTL Arabic
- Source registry table should be a clean DOM region for RTL navigation
- Provenance badges and citation panels should be clean DOM regions

## Review status: REVIEWED (with documented defects)
The image is usable as an architectural reference (materials, lighting, camera, layers all correct) but the baked-in Arabic text and UI controls are defects. Implementation agent must treat text and all controls as DOM overlay, not image content. Do not use rendered text from this image as source copy. Do not render source/citation text into 3D geometry.

## Next action
Update status.json to REVIEWED, then continue to job 014-sources-tafsir-blueprint (locally authored SVG/Mermaid architectural diagram from source code — no image generation needed).
