-- Quran search surface: the stored ayahs become searchable on the server.
--
-- quran_ayahs holds all 6,236 Tanzil verses (verified live: 6,235 rows carry
-- harakat), but nothing over them is searchable server-side. The only Quran
-- search in this product runs in the browser over text it already loaded, so a
-- server-side governed search - and a search that can be tested against the
-- store rather than against a bundle - does not exist.
--
-- What is added:
--   text_plain    the folded, diacritic-free copy of text_ar (search aid)
--   search_tokens tsvector over text_plain, generated and stored
--   a gin index on search_tokens
--
-- Rules, matching migrations 0009 and 0014:
--   - text_ar is never modified. It remains the transmitted Uthmani text,
--     harakat included. The stripped copy exists only so a query for "بسم الله"
--     matches the vocalised verse.
--   - text_plain is written by the mirror loader through
--     shared/content-search-normalization.ts, the same function that produced
--     the corpus copy. It is deliberately NOT computed by a SQL translate():
--     two foldings written two ways would diverge, and the corpus index and the
--     Quran index must fold identically.
--   - DEFAULT '' keeps the generated column valid before the loader runs.
--   - 0006's grants and RLS posture are untouched.
--
-- Created 2026-12-15, after 0014. 0013 stays reserved for the CR-14 RLS
-- decision, which the owner has not made.

ALTER TABLE public.quran_ayahs
  ADD COLUMN IF NOT EXISTS text_plain text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'quran_ayahs'
       AND column_name = 'search_tokens'
  ) THEN
    EXECUTE 'ALTER TABLE public.quran_ayahs
               ADD COLUMN search_tokens tsvector
               GENERATED ALWAYS AS (to_tsvector(''simple'', text_plain)) STORED';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS quran_ayahs_search_tokens_idx
  ON quran_ayahs USING gin (search_tokens);
