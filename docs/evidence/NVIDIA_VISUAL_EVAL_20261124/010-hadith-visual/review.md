# Review: 010-hadith-visual

## Format validation — PASS
- Magic bytes: FFD8FF (JPEG) — verified
- Total bytes: 327,473
- SHA-256: eb844e740f61703d2228f4543b9992320981a5281ecb77e21d5c123deb2be328 — matches MCP generation metadata exactly
- Format: JPEG, 16:9 cinematic composition
- Source: black-forest-labs/flux-3-image-klein via MCP flux3_generate_reference (HTTP 200)
- Rights: INTERNAL_EVALUATION_ONLY — not for publication or production

## Visual quality vs approved reference (04_hadith.png)
The generated image captures the core hadith archive architectural intent well:

**Matching elements (aligned with approved baseline):**
1. Tall wooden binding walls lining both sides with layered book spines — matches HadithArchive3D full-height binding walls
2. Brass lanterns — matches HadithArchive3D lanterns and InteriorScene3D brass lanterns
3. Tufted scholar's chair — matches HadithArchive3D "tufted chair"
4. Carved scholar's desk with open rehal and blank manuscript — matches HadithArchive3D furnishArchive: desk, crossed boards, blank ivory pages
5. Magnifier and rolled scroll on desk — matches HadithArchive3D study props
6. Emerald-green study rug — matches HadithArchive3D rug PlaneGeometry(7.4, 5.6), emeraldMat
7. Pointed-arch lattice window with mosque dome/minaret silhouette through arch — matches InteriorScene3D mashrabiyaWindow and pointed arch
8. Warm stone walls, dark wood, brass, emerald palette — matches InteriorScene3D materials (wall, wood, gold, emerald)
9. One clear centered eye-level camera — matches sanctuary reading position
10. Blank book covers (no titles) — correct, no fabricated text

**Defects found:**
1. **Rendered text in-image (critical):** Large white Arabic calligraphy at top ("الحديث النبوي الشreef" etc.), subtitle bar, collection cards with book illustrations, hadith record card on right panel with full Arabic text, bottom badge — all baked into the image. The prompt explicitly required clean unoccupied rectangular regions with NO text rendered.
2. **Baked-in UI controls:** Collection cards, verification badges, hadith record card, search bar elements are rendered into the image rather than left as clean DOM regions for the actual HadithPage components.
3. **No clean text regions:** Hero title, subtitle, description, collection cards, hadith record card, source inspection alcove, verification badges, grading attribution areas are all occupied by baked-in elements rather than empty for DOM overlay.

## Element-level differences vs approved reference (8+)
1. Approved has top navigation bar — generated has none
2. Approved has left sidebar navigation rail — generated has none
3. Approved has statistic cards (72,418 / 6 / 219,706 / 159,483) — generated has none (numbers prohibited)
4. Approved has large central calligraphy — generated has Arabic at top (different content/placement)
5. Approved has 6 collection cards with counts (4,341 / 3,956 / 5,761 / 5,274 / 7,563 / 7,563) — generated has none
6. Approved has hadith record cards with text and pagination — generated has partial record card baked in right panel
7. Approved has bottom navigation (개념 책, 정복 الكتاب) — generated has none
8. Approved shows the archive from a wider angle — generated is more focused on the central desk/chair
9. Approved book wall shows specific binding colors — generated shows uniform dark spines

## Protected functionality identified (from source code)
- HadithPage.tsx: COLLECTIONS, HADITH_COUNTS, LOCAL_SAMPLES, buildHadithDeepLink, buildHadithShareText, establishedSeerahLinks, getCollection, getHadithCorpusStatus, searchSamples, HadithCorpusStatus, BOOKMARK_KEY='hadith-sample-bookmarks-v1', copyTextToClipboard, safeReadBookmarks
- HadithArchive3D.tsx: furnishArchive hook, study rug, scholar's desk, rehal, blank manuscript pages, book walls, scrolls, chair
- InteriorScene3D.tsx: shared shell, HUD, badge, exit, overlay slot, station note, travel rail, disclosure
- interior-engine.ts: pointed arch, colonnade, mashrabiya, mihrab, lanterns, lighting, dust motes, station beacons, drag-look, node travel
- interior-scenes.ts: hadith-archive scene (sceneId='hadith-archive', seed=1402)
- No hadith text rendered into geometry — DOM overlay carries governed text

## Mobile composition notes (390x844, 360x800)
- The centered desk/chair composition should reflow to portrait; binding walls become side elements, rug scales as bottom area, text regions stack vertically for RTL Arabic
- Collection cards should be clean DOM regions for RTL navigation
- Hadith record card should be a clean DOM region

## Review status: REVIEWED (with documented defects)
The image is usable as an architectural reference (materials, lighting, camera, layers all correct) but the baked-in Arabic text and UI controls are defects. Implementation agent must treat text and all controls as DOM overlay, not image content. Do not use rendered text from this image as source copy. Do not render hadith text into 3D geometry.

## Next action
Update status.json to REVIEWED, then continue to job 011-hadith-blueprint (locally authored SVG/Mermaid architectural diagram from source code — no image generation needed).
