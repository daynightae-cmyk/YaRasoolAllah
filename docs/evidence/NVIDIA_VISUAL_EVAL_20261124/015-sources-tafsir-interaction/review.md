# Review: 015-sources-tafsir-interaction

## Format validation — PASS
- interaction.svg: valid SVG 1.1, viewBox 0 0 1500 900, role="img", aria-label, all labels deterministic from source code, closes with </svg>
- state-machine.json: valid JSON, complete state machine with entry flow, source registry browsing, record drawer, Tafsir, treasury, aliases, not-in-source
- QA.md: test scenarios across 5 viewports (1672x941, 1440x900, 768x1024, 390x844, 360x800), implemented vs proposed table, media/auth safety

## Content verification against source code
All states, triggers, handlers, and values cross-checked:

**SourcesPage.tsx verified values:**
- initialSourceQuery from URL ?q= ✓ (lines 76-82)
- initialSourceId from URL ?source= ✓ (lines 85-92)
- SOURCE_KIND_LABELS: primary_text/translation/commentary/hadith/bibliography/catalog_metadata/audio_recording/geodata/font/provider_policy/media_catalog/educational_adaptation/internal_development_sample ✓ (lines 94-108)
- PERMISSION_LABELS: allowed/forbidden/unknown ✓ (lines 114-118)
- query/kindFilter/openSourceId/treasuryOpen/treasuryFailed/treasuryLamp/reviewFilter/viewMode/page/selectedId ✓ (lines 121-136)
- PAGE_SIZE=10 ✓ (line 137)
- openSource from sourceRegistry.find(sourceId) ✓ (lines 141-144)
- openSourceWorks from workRegistry.filter by sourceIds ✓ (lines 149-152)
- openSourceResources from providerResourceRegistry.filter by sourceId ✓ (lines 153-156)
- openSourceRights from rightsLedger.filter by sourceId ✓ (lines 157-160)
- openSourceVersions from digitalVersionRegistry.filter by workIds ✓ (lines 161-165)
- openDrawer/closeDrawer with URL replaceState ✓ (lines 174-194)
- Escape closes drawer unless treasuryOpen ✓ (lines 198-209)
- drawerRef.focus() via requestAnimationFrame ✓ (line 204)
- sources filter by kind + reviewFilter + includesQuery ✓ (lines 211-231)
- includesQuery matches sourceId/title/provider/kind/version/editorialStatus/notes ✓ (lines 71-74)
- pageCount/ceil/pageSources clamp ✓ (lines 235-238)

**TafsirPage.tsx verified values:**
- NOTE_KEY='tafsir-user-notes-v1', BOOKMARK_KEY='tafsir-bookmarks-v1' ✓ (lines 29-30)
- verseKey(surah, ayah) = `${surah}:${ayah}` ✓ (lines 49-51)
- surah default 2, ayah default 255 ✓ (lines 56-58)
- selectAyah clamps 1..ayahCount ✓ (lines 122-127)
- toggleBookmark/saveNote use localStorage ✓ (lines 129-142)
- copyVerse: `${selectedVerse.arabic}\n[سورة ${name} — الآية ${ayah}]` ✓ (lines 144-154)
- shareVerse: navigator.share or copy fallback ✓ (lines 156-168)
- TAFSIR_WORKS[src] for active tafsir ✓ (line 116)
- 'لا تُعرض هنا ترجمة إنجليزية معتمدة' ✓ (line 286)
- 'معاني المفردات الموثقة غير مربوطة بعد' ✓ (lines 360-361)
- Notes: 'ملاحظة شخصية محلية على الآية — ليست تفسيرًا ولا مادة مصدرية' ✓ (line 400)

**SourcesTreasury3D.tsx verified values:**
- Same as job 014 — shared shell verified previously ✓

**Not-in-source flagged (not fabricated)**
7 items listed as not in source — implementation agent must not implement these without separate approval.

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 016-atlas-visual (next NVIDIA FLUX call after jobs 001-015; respect 15s minimum interval).
