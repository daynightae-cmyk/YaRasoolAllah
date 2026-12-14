-- Corpus numbering: the pinned Arabic editions publish sub-numbered records.
--
-- Migration 0009 declared hadith_number, arabic_number, first_hadith_number and
-- last_hadith_number as integer. The editions do not use plain integers: the
-- pinned Bukhari edition carries sub-numbered cards such as 690.2 and 1390.3,
-- and 6255 such values exist across the shipped corpus. The first
-- content-mirror load failed with `invalid input syntax for type integer`,
-- which is the correct outcome: that number belongs to the edition and must not
-- be rounded, truncated or split.
--
-- The columns become numeric so the recorded value is stored exactly as the
-- edition prints it. No precision is declared on purpose - the editions number
-- records their own way and the column must not impose a limit on them.
--
-- Every statement is guarded by a catalog check, so re-running this migration
-- on a database that already has the numeric type is a no-op.
--
-- Created 2026-12-14 after the first mirror load aborted. The load rolled its
-- transaction back, so no rows were written and no data had to be converted.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'hadith_corpus_records'
       AND column_name = 'hadith_number' AND data_type <> 'numeric'
  ) THEN
    EXECUTE 'ALTER TABLE public.hadith_corpus_records ALTER COLUMN hadith_number TYPE numeric';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'hadith_corpus_records'
       AND column_name = 'arabic_number' AND data_type <> 'numeric'
  ) THEN
    EXECUTE 'ALTER TABLE public.hadith_corpus_records ALTER COLUMN arabic_number TYPE numeric';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'hadith_corpus_books'
       AND column_name = 'first_hadith_number' AND data_type <> 'numeric'
  ) THEN
    EXECUTE 'ALTER TABLE public.hadith_corpus_books ALTER COLUMN first_hadith_number TYPE numeric';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'hadith_corpus_books'
       AND column_name = 'last_hadith_number' AND data_type <> 'numeric'
  ) THEN
    EXECUTE 'ALTER TABLE public.hadith_corpus_books ALTER COLUMN last_hadith_number TYPE numeric';
  END IF;
END $$;

-- Rebuild the lookup index so it matches the new column type.
DROP INDEX IF EXISTS hadith_corpus_records_collection_number_idx;

CREATE INDEX IF NOT EXISTS hadith_corpus_records_collection_number_idx
  ON hadith_corpus_records (collection_id, hadith_number);
