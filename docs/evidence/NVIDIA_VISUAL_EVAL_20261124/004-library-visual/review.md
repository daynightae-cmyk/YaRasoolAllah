# Review: 004-library-visual

## Format validation — PASS
- Magic bytes: FFD8FF (JPEG) — verified
- Total bytes: 297,034
- SHA-256: fe71d7d2f09ba895569e05805d94096848e721c932976ee5d30d6207af7ff896 — matches MCP generation metadata exactly
- Format: JPEG, 16:9 cinematic composition
- Source: black-forest-labs/flux-3-image-klein via MCP flux3_generate_reference (HTTP 200)
- Rights: INTERNAL_EVALUATION_ONLY — not for publication or production

## Visual quality vs approved reference (02_library.png)
The generated image captures the core library architectural intent well:

**Matching elements (aligned with approved baseline):**
1. Warm library hall with tall bookshelves lining both side walls — matches CatalogShelfHall/CatalogShelfHall books and Library3D bookcases
2. Central reading desk with open book/manuscript and brass lamp — matches Library3D reading surface intent and brassMaterial (0xc9a227)
3. Brass reading lamps on tall stands flanking the hall — matches Library3D gold/brass materials
4. Deep green carpet runner down the center — matches Library3D carpetMaterial (#09291f deep green with gold pattern)
5. Central tall arched opening (mashrabiya screen detail) showing distant courtyard with mosque dome/minaret silhouette — matches Library3D mashrabiyaTexture and arched back wall
6. Stone walls with warm restrained materials — matches Library3D wallMaterial (0x5c6352 plaster) and stoneMaterial (0x73786a)
7. One clear centered eye-level camera — matches Library3D camera position (0, 1.86, 6.2) looking at hall
8. Warm golden-hour light through the arch, soft shadows — matches Library3D ACESFilmic tone mapping exposure 1.12

**Defects found:**
1. **Rendered text in-image (critical):** Large white Arabic calligraphy appears at the top, plus a search bar with "Modde" buttons below it. The prompt explicitly required clean unoccupied rectangular regions with NO text rendered. This violates the text-region requirement.
2. **Garbled/nonsensical Arabic text:** The rendered Arabic at top appears incorrect ("ليتخذل مسعف أنجيب"), which could be mistaken for fabricated sacred text — both prohibited.
3. **Baked-in UI controls:** The search bar and "Modde" buttons are rendered into the image rather than left as clean DOM regions for the actual LibraryPage search input and mode buttons.
4. **No clean text regions:** Hero title, subtitle, description, search bar, mode buttons, and domain gateway label areas are all occupied by baked-in elements rather than empty for DOM overlay.

## Element-level differences vs approved reference (8+)
1. Approved has top navigation bar with Home/Library/Holy Quran etc. — generated has none
2. Approved has left sidebar navigation rail — generated has none
3. Approved has statistic cards (348,521 books, 12,840 etc.) — generated has none (by design, but numbers prohibited)
4. Approved has large central "المكتبة الكبرى" calligraphy — generated has garbled Arabic at top
5. Approved has mode toggle buttons (المكتبة / الرفوف / الفهرس) — generated has none
6. Approved has domain gateway cards (8 category cards with counts) — generated has none
7. Approved has book cover grid with actual titles — generated has blank books (by design, correct)
8. Approved has "مخطوطات مصورة" manuscript gallery section — generated has none
9. Approved has bottom feature cards (reading, download) — generated has none
10. Approved shows the library hall from a wider angle with more ceiling detail — generated is more focused on the central desk

## Protected functionality identified (from source code)
- LibraryPage.tsx: Three views (library3d/shelves/catalog), autoView logic (reduced motion/low capacity → shelves), catalog fetch (10.7 MB payload), domain gateways (8 categories: Qur'an, Tafsir, Hadith, Seerah, Fiqh, Usul, Creed, Arabic), search, openReader, reading progress recording
- CatalogShelfHall.tsx: Pagination (PAGE_SIZE=96), SPINE_COLORS (8 colors), work matching, category/subcategory filtering, readableCount via canReadTextInside
- Library3D.tsx: Three.js hall scene, HALL_Z=[-9.6,-4.8,0,4.8,9.6], HALL_X=5.02, BOOKCASE_WIDTH=4.1, BOOKCASE_HEIGHT=4.0, SHELF_LEVELS=[0.4,1.1,1.8,2.5,3.2], BOOKS_PER_SHELF=18, OrbitControls, camera (58° FOV, pos 0,1.86,6.2), textures (wood/stone/plaster/carpet/mashrabiya), materials (wood/darkWood/gold/brass/wall/stone/carpet/book), mashrabiyaTexture, plaqueTexture with Arabic titles
- ManuscriptGallery.tsx: IIIF external reader, provider_blocked state (HTTP 403), live check on open

## Mobile composition notes (390x844, 360x800)
- The centered arch and desk composition should reflow to portrait; bookshelves become side bands, carpet runner scales as bottom band, text regions stack vertically for RTL Arabic
- Search bar should be a clean DOM region at top for RTL input
- Domain gateway cards stack vertically on narrow viewports

## Review status: REVIEWED (with documented defects)
The image is usable as an architectural reference (materials, lighting, camera, layers all correct) but the baked-in Arabic text and UI controls are defects. Implementation agent must treat text and search controls as DOM overlay, not image content. Do not use rendered text from this image as source copy.

## Next action
Update status.json to REVIEWED, then continue to job 005-library-blueprint (locally authored SVG/Mermaid architectural diagram from source code — no image generation needed).
