-- Conflict targets used by the seed's upserts.
--
-- 0002 declares UNIQUE(number) inside CREATE TABLE, which is skipped when the
-- table already exists (for example, a table created by drizzle-kit push
-- before this migration existed). The seed's
-- `INSERT ... ON CONFLICT (number) DO UPDATE` needs that unique key to exist
-- as an index, so it is stated explicitly here and is safe to re-run.
--
-- Created 2026-12-02 after a production seed failed with
-- "no unique or exclusion constraint matching the ON CONFLICT specification".

CREATE UNIQUE INDEX IF NOT EXISTS idx_quran_surahs_number
  ON quran_surahs (number);
