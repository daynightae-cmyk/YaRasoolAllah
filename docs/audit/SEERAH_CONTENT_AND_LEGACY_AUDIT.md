# Seerah Content and Legacy Page Audit

Audit date: 2026-12-06. Scope: the deletion of
`client/src/pages/SeerahPage.tsx` (commit `7d14a7f`), the live Seerah surfaces,
their recorded citations, and the governed-works honest null.

## 1. Was the deleted page dead?

Yes, verified independently of the commit message.

- At the parent commit `7d14a7f^` (`bf26b9d`), `client/src/App.tsx` mounted
  `/seerah` from `@/visual-golden/pages/SeerahPage`:

  ```text
  const VisualSeerahPage = lazy(() => import("@/visual-golden/pages/SeerahPage")...);
  <Route path="/seerah">{() => <VisualRoute><VisualSeerahPage /></VisualRoute>}</Route>
  ```

- No route, lazy import, or component in the tree imported
  `client/src/pages/SeerahPage` (the legacy file), before or after the
  deletion.
- The legacy file was 699 lines and used a different shell
  (`@/components/Institution/InstitutionShell`), `SourceDrawer`,
  `LearningDepthSelector`, `MountainousBattlefieldMap`, and a local
  `HISTORICAL_LOCATIONS` array. None of those have call sites in the current
  product, and `HISTORICAL_LOCATIONS` had no consumer outside that file.

## 2. Was any unique business logic lost?

The legacy page carried three things worth naming:

| Legacy material | Status on the live product |
| --- | --- |
| `workRegistry`-driven **governed works** rail, including the honest null for `work-sadi-tafsir` | **Restored** on the live page (`data-visual="seerah-governed-works"`), including the null. Previously the guarantee existed only in the dead file. |
| `HISTORICAL_LOCATIONS` prose (place names, periods, "≈450 km" style notes) | Superseded by the governed `SEERAH_PLACES` registry (`client/src/data/seerah/places.ts`) with `geoApprox` + explicit certainty notes, and by the schematic Atlas that refuses distance claims. No consumer was lost. |
| Source drawer / learning-depth selector / battlefield map components | Still present in the repository; the legacy page was their only Seerah-page consumer, and the live page provides the governed citations, the journey theatre and the terrain/world routes instead. |

No other deletion accompanied `7d14a7f`: the commit removed the page and 16
lines of orphaned `.seerah-source-rail` CSS in `client/src/index.css`.

## 3. Live surfaces verified

Routes present in `client/src/App.tsx`:

```text
/seerah            -> visual-golden/pages/SeerahPage        (8 chapters, 26 stations)
/seerah/database   -> visual-golden/pages/SeerahDatabasePage
/seerah/world      -> visual-golden/pages/SeerahWorldPage
/seerah/terrain    -> visual-golden/pages/SeerahTerrainStudio
```

Browser evidence, `artifacts/seerah-composition-smoke/seerah-composition-report.json`
(re-run this audit, PASS):

| Check | Measured |
| --- | --- |
| Hero ledger | 8 chapters · 26 stations · 10 categories · 3 sections |
| Chapters rendered | 8, all-chapters gateway present |
| Battle chapter navigation | `?chapter=battles-conquests&ceremony=0&door=0`, title «الغزوات والمعارك» |
| Station → database | `database: true` |
| Journey deep link | `journey.ok: true` |
| Document overflow | `false` |
| Runtime errors | `[]` |

### 3.1 Recorded Quran citations (real text, real links)

For the station «المؤاخاة» (`brotherhood`), the page rendered **two Quran
citations** whose text is the bundled Tanzil corpus, each linking to the mushaf:

| Ayah | Link | Text (prefix) |
| --- | --- | --- |
| 3:103 | `/quran?surah=3&ayah=103` | «وَاعتَصِموا بِحَبلِ اللَّهِ جَميعًا…» |
| 59:9 | `/quran?surah=59&ayah=9` | «وَالَّذينَ تَبَوَّءُو الدّارَ وَالإيمٰنَ…» |

### 3.2 Recorded hadith citation (local sample, real link)

| Sample | Link | Text |
| --- | --- | --- |
| Bukhari 13 | `/hadith?sample=bukhari-13` | «لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه». |

External-only hadith references keep the explicit caution «إحالة خارجية فقط —
النص ليس من العينات المحلية المحفوظة» (asserted by the same harness for other
stations).

### 3.3 Sources

Three recorded source citations rendered for the same station.

### 3.4 Governed works rail — the honest null

| Card | Identifier rendered |
| --- | --- |
| السيرة النبوية | `0213IbnHisham.SiraNabawiyya` |
| الطبقات الكبرى | `0230IbnSacd.TabaqatKubra` |
| المغازي | `0207Waqidi.Maghazi` |
| تيسير الكريم الرحمن… | **`لا نسخة رقمية معتمدة`** |

The last card is `work-sadi-tafsir` with `openitiWorkUri: null` and
`bibliographicStatus: "editorial_review_pending"`. It is not given an invented
identifier, edition, or link; every card opens `/sources`, and the label
«سجل عمل فقط — المراجعة التحريرية معلقة» is rendered.

## 4. Legacy page audit conclusion

- The deletion removed a page no route served, plus dead CSS.
- Its only governed guarantee (the sadi-tafsir honest null) was ported to the
  live page and is now browser-proven.
- Its place prose is superseded by a governed registry and the schematic
  Atlas.
- Nothing valuable was lost; nothing was resurrected as a dead route.

Regression lock: `scripts/sadi-tafsir-honest-null.test.ts` now points at the
live page and asserts the retired file stays deleted (3/3 passing).