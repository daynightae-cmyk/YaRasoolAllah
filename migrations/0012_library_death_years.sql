-- Library death years: the catalog publishes them as text, not numbers.
--
-- Migration 0009 declared library_works.death_hijri as integer. The shipped
-- catalog stores that field as a JSON string ("11", "1450", ...) for 9096 of
-- the 9129 works, leaves 33 null, and carries one value that is not a year at
-- all: `seed_W029` records "NULL (modern - d. circa 2006 CE)". The mirror load
-- failed on that string, which is the correct outcome - a death year that the
-- source did not state as a Hijri number must not be coerced into one.
--
-- The columns become:
--   death_hijri_recorded  text   - the value exactly as the catalog publishes it
--   death_hijri_ah        int    - the Hijri year, set only when the recorded
--                                   value is a plain integer
-- A query that needs to order or filter by year uses death_hijri_ah; a row
-- whose recorded value is prose keeps its prose and a null year, so the
-- uncertainty stays visible instead of being resolved by guessing.
--
-- The old integer column is dropped inside a guard because it holds no rows:
-- every failing load rolled its transaction back.
--
-- Created 2026-12-14, after 0010 and 0011.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'library_works'
       AND column_name = 'death_hijri'
  ) THEN
    EXECUTE 'ALTER TABLE public.library_works DROP COLUMN death_hijri';
  END IF;
END $$;

ALTER TABLE public.library_works
  ADD COLUMN IF NOT EXISTS death_hijri_recorded text;

ALTER TABLE public.library_works
  ADD COLUMN IF NOT EXISTS death_hijri_ah integer;

CREATE INDEX IF NOT EXISTS library_works_death_hijri_ah_idx
  ON library_works (death_hijri_ah);
