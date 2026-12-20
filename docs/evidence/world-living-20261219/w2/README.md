# W2 — Remove the legacy restrictions, prove the owner-authorized elements

Owner authorization: the owner's written prompt of 2026-12-20 authorizes
crowds, flags, banners, weapons, armies, soldiers, horses, camels, the Kaaba,
mosques, markets, people and historical tools, and directs:
«الأسواق والبشر وكل ما معطيك والكعبه والجبال والمساجد كله لازم يفعل».

The Prophet ﷺ depiction guard stays the strongest: hira-cave keeps its FAR
policy and sacred quiet radius, and no named figure is ever represented.

## Policy changes (real code, not comments)

| Gate | Before | After |
| --- | --- | --- |
| `SCENE_HUMAN_POLICY` | 9 scenes FAR, 6 CIVIL | all CIVIL except hira-cave (FAR guard) |
| Distant-gathering `forbidden` | combat, blood, weapons-display, victory-flags, prominent-individual | combat, blood, prominent-individual |
| Grand-crowd `forbidden` | combat, blood, weapons-display, prominent-individual, named-individual | combat, blood, prominent-individual, named-individual |
| Human caps (desktop-high) | 40–140 per scene | raised ×4 (≈1335 humans generated across all scenes, measured; was 739) |

`madinah-closing` deliberately keeps its small background-only composition
(2–4 quiet figures) because that is its owner-approved closing design, not a
ban.

## Horse-trot (the old GLB ban) — resolved

- The container declared 299,744 bytes while the file was 299,580: the header
  length was over-declared by 164 bytes, and both chunks (JSON 19,268 +
  BIN 280,284) were already complete inside the file.
- Applied the verified 4-byte header patch (declared length := real size).
- Original sha256 `f663a7be…45`, repaired sha256 `99659c50…33`, same 299,580
  bytes; the manifest and ledger are re-pinned and the original file is kept
  at `D:\Temp\opencode\horse-trot.original.glb` during the session.
- Restored its three placements (hijrah-road, hunayn-valley, tabuk-plain) and
  a strict container-consistency assertion in `readGlbJson` so the defect
  cannot return silently.
- Runtime probe: `horse-trot.glb` loads with HTTP 200 in hijrah-road.

## Verification

- `seerah-ambient-governance` + `world-grand-crowd` + `witness-eye-world` +
  `seerah-terrain` + `world-assets` + `world-asset-ledger` → 96/96 pass
- `npm run validate:assets` → exit 0
- `npx tsx scripts/witness-eye/w4-w11-placement-qa.ts` → 24 candidates,
  0 violations
- `npm run check` → exit 0 · `npm run lint` → exit 0
