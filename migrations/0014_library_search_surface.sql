-- Library search surface: authors and transliterated titles must be findable.
--
-- Migration 0009 gave library_works a tsvector over the folded title only. That
-- is not enough for this catalog: 531 of the 9,129 works publish only a
-- transliterated title ("Risala"), and an author search such as "الشفعي" or
-- "Tabari" finds nothing, because author_ar / author_en are not indexed at all.
-- The mirror therefore answered its own catalog with 0 results for an author its
-- own data names.
--
-- What is added:
--   author_plain   the folded copy of the recorded author names (search aid)
--   search_plain   the folded copy of title + author, the comparable document
--   search_tokens  tsvector over search_plain, generated and stored
--   a gin index on search_tokens
--
-- title_plain / title_tokens stay exactly as they are, so a title-weighted query
-- remains possible and nothing already written changes meaning. The transmitted
-- title_ar, title_en, author_ar and author_en columns are never altered: these
-- new columns exist only so a search can match text the catalog already records.
--
-- Values are written by the mirror loader, which folds them the same way it
-- folds the corpus text (shared/content-search-normalization.ts). DEFAULT ''
-- keeps the generated column valid for a row that has not been mirrored yet.
--
-- Created 2026-12-15, after 0012, before any row of the new columns was needed.

ALTER TABLE public.library_works
  ADD COLUMN IF NOT EXISTS author_plain text NOT NULL DEFAULT '';

ALTER TABLE public.library_works
  ADD COLUMN IF NOT EXISTS search_plain text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'library_works'
       AND column_name = 'search_tokens'
  ) THEN
    EXECUTE 'ALTER TABLE public.library_works
               ADD COLUMN search_tokens tsvector
               GENERATED ALWAYS AS (to_tsvector(''simple'', search_plain)) STORED';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS library_works_search_tokens_idx
  ON library_works USING gin (search_tokens);

CREATE INDEX IF NOT EXISTS library_works_author_plain_idx
  ON library_works (author_plain);
