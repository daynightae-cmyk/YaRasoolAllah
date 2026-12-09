# Review: 012-hadith-interaction

## Format validation — PASS
- interaction.svg: valid SVG 1.1, viewBox 0 0 1500 900, role="img", aria-label, all labels deterministic from source code, closes with </svg>
- state-machine.json: valid JSON, complete state machine with entry flow, search/scope, record card, archive, corpus scope, aliases, not-in-source
- QA.md: test scenarios across 5 viewports (1672x941, 1440x900, 768x1024, 390x844, 360x800), implemented vs proposed table, media/auth safety

## Content verification against source code
All states, triggers, handlers, and values cross-checked:

**HadithPage.tsx verified values:**
- initialHadithSelection from URL ?sample/?collection → default LOCAL_SAMPLES[0] / 'all' ✓ (lines 88-112)
- setQ triggers searchSamples memo recompute ✓ (lines 135, 443)
- setCollectionId for scope tabs and chips ✓ (lines 404, 413, 451-463)
- resetChip clears q and collectionId ✓ (lines 464-468)
- feedFilter: all/sahih/saved ✓ (lines 168-173)
- setActiveId: URL sync + recordReadingProgress ✓ (lines 183-205)
- toggleBookmark: BOOKMARK_KEY 'hadith-sample-bookmarks-v1' ✓ (lines 223-234)
- copyMatn: buildHadithShareText + clipboard ✓ (lines 236-241)
- copyLink: buildHadithDeepLink + clipboard ✓ (lines 243-254)
- saveRecordNote: addNote via institution store ✓ (lines 256-268)
- Archive ?archive=1 → archiveOpen → HadithArchive3D ✓ (lines 127-129, 270-272)
- Archive unavailable → archiveFailed ✓ (lines 282-284)
- Archive lamp toggle ✓ (lines 330-334)
- External dorar.net link 'البحث والتحقق' ✓ (lines 335-337)
- getHadithCorpusStatus: loading/ready/error ✓ (lines 207-221)
- Honest ledger: bibliographicTotal ≠ local corpus ✓ (lines 144-147, 359-361)
- COLLECTIONS render with totalHadithCount and compiler ✓ (lines 496-521)

**Sanctuary3D / InteriorScene3D / interior-engine verified:**
- Same as jobs 008-009 — shared shell verified previously ✓

## Not-in-source flagged (not fabricated)
8 items listed as not in source — implementation agent must not implement these without separate approval.

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 013-sources-tafsir-visual (next NVIDIA FLUX call after jobs 001-012; respect 15s minimum interval).
