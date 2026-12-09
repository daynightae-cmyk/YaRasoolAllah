# Review: 007-quran-visual

## Format validation — PASS
- Magic bytes: FFD8FF (JPEG) — verified
- Total bytes: 319,467
- SHA-256: 02b86e11c2772df472ec7b960afe7dbdfdfef546970f649a2c5a2b47c94b3385 — matches MCP generation metadata exactly
- Format: JPEG, 16:9 cinematic composition
- Source: black-forest-labs/flux-3-image-klein via MCP flux3_generate_reference (HTTP 200)
- Rights: INTERNAL_EVALUATION_ONLY — not for publication or production

## Visual quality vs approved reference (03_quran.png)
The generated image captures the core sanctuary architectural intent well:

**Matching elements (aligned with approved baseline):**
1. Pointed-arch riwaq with colonnade and mashrabiya light window — matches Sanctuary3D described "pointed-arch riwaq, colonnade, mashrabiya light window"
2. Carved rehal reading stand with deliberately blank open mushaf (no text) — matches Sanctuary3D furnishSanctuary: rehal boards, emerald cover, ivory page blocks, "deliberately blank — scripture is never painted into the scene"
3. Prayer rug (emerald green) with geometric border — matches Sanctuary3D rug CircleGeometry(3.4, 48), emeraldMat, gold rings
4. Brass lanterns flanking the rug — matches Sanctuary3D "brass lanterns"
5. Book wall on the right with instanced bindings — matches Sanctuary3D book wall shelves + InstancedMesh books (120/220 tier-scaled)
6. Pointed arch opening to courtyard with mosque dome and minaret silhouette — matches sanctuary intent, courtyard view
7. Warm stone walls, dark wood, brass, emerald carpet palette — matches Sanctuary3D materials (woodMat, goldMat, ivoryMat, emeraldMat)
8. One clear centered eye-level camera — matches sanctuary reading position
9. Warm twilight light through arch, lantern glow — matches Sanctuary3D lighting (lampOn drives real scene lighting)

**Defects found:**
1. **Rendered text in-image (critical):** Large white Arabic calligraphy at top left, plus smaller text below it, plus a full surah navigation sidebar on the left with verse numbers and audio controls, plus text overlay throughout. The prompt explicitly required clean unoccupied rectangular regions with NO text rendered. This violates the text-region requirement.
2. **Baked-in UI controls:** The entire left sidebar (surah list, verse search, audio player with play/pause/seek) is rendered into the image rather than left as clean DOM regions for the actual QuranPage sidebar, verse reader, and audio player.
3. **No clean text regions:** Hero title, subtitle, description, surah navigation sidebar, verse reader sheet, audio player controls, bookmarks, notes, translation/tafsir panels are all occupied by baked-in elements rather than empty for DOM overlay.

## Element-level differences vs approved reference (8+)
1. Approved has top navigation bar with Home/Library/Quran etc. — generated has none
2. Approved has left sidebar navigation rail — generated has none
3. Approved has large central "القرآن الكريم" calligraphy — generated has Arabic at top left (different placement)
4. Approved has surah navigation sidebar (numbered list 1-114) — generated has partial sidebar baked in
5. Approved has audio player at bottom with reciter selection, waveform, seek — generated has partial audio UI baked in left sidebar
6. Approved has reading mode tabs (مصحف / دراسة) — generated has none
7. Approved has translation/tafsir study card — generated has none
8. Approved has bookmark/notes controls — generated has none
9. Approved shows the sanctuary from a wider angle with more ceiling detail — generated is more focused on the central rug/rehal
10. Approved book wall shows specific book binding colors — generated shows uniform books

## Protected functionality identified (from source code)
- QuranPage.tsx: 114 surahs, verse navigation, reading modes (mushaf/study), translation/tafsir states, recitation audio with MP3Quran provider, bookmarks/notes in localStorage, reading progress recording, focus mode, sanctuary toggle (?sanctuary=1), lamp toggle, verse search, copy/share
- Sanctuary3D.tsx: InteriorScene3D shell, furnishSanctuary (rug, rehal, mushaf, book wall), InstancedMesh books (120 low / 220 balanced/high), lampOn prop drives lighting, onExit/onUnavailable callbacks, overlay DOM card
- InteriorScene3D: shared shell with riwaq, colonnade, mashrabiya, mihrab, drag-look, eased travel, reduced-motion, WebGL fallback
- Quran text never rendered into geometry — DOM overlay carries all text (Sanctuary3D comment line 16)

## Mobile composition notes (390x844, 360x800)
- The centered rug/rehal composition should reflow to portrait; book wall becomes side element, rug scales as bottom area, text regions stack vertically for RTL Arabic
- Surah sidebar should be a clean DOM region for RTL navigation
- Audio player controls should be clean DOM regions at bottom

## Review status: REVIEWED (with documented defects)
The image is usable as an architectural reference (materials, lighting, camera, layers all correct) but the baked-in Arabic text and UI controls are defects. Implementation agent must treat text and all controls as DOM overlay, not image content. Do not use rendered text from this image as source copy. Do not render Quran text into 3D geometry.

## Next action
Update status.json to REVIEWED, then continue to job 008-quran-blueprint (locally authored SVG/Mermaid architectural diagram from source code — no image generation needed).
