-- Library titles: the catalog contains works with no Arabic title.
--
-- Migration 0009 declared library_works.title_ar NOT NULL. 531 of the 9129
-- catalog works carry only a romanised title (for example
-- `openiti_work_0204Shafici.Risala` -> "Risala"), because OpenITI publishes
-- those titles in its transliteration. The mirror load failed on the first one.
--
-- The fix is to state what the data actually is, not what it should be:
--   - title_ar becomes nullable,
--   - a CHECK keeps at least one recorded title on every row, so a work with
--     no title at all cannot be stored,
--   - nothing is romanised back into Arabic to satisfy the constraint. A work
--     with only a transliterated title is served with that title and its
--     catalog status, exactly as the source publishes it.
--
-- The guard clauses make this idempotent on a database that already has the
-- nullable column.
--
-- Created 2026-12-14, after 0010. The failing load rolled back, so no rows had
-- to be rewritten.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'library_works'
       AND column_name = 'title_ar' AND is_nullable = 'NO'
  ) THEN
    EXECUTE 'ALTER TABLE public.library_works ALTER COLUMN title_ar DROP NOT NULL';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'library_works_has_a_title'
       AND conrelid = 'public.library_works'::regclass
  ) THEN
    EXECUTE 'ALTER TABLE public.library_works
               ADD CONSTRAINT library_works_has_a_title
               CHECK (title_ar IS NOT NULL OR title_en IS NOT NULL)';
  END IF;
END $$;
