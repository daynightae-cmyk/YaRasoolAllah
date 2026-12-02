-- Make the knowledge content key usable as an ON CONFLICT target.
--
-- 0003 created a *partial* unique index (WHERE content_key IS NOT NULL).
-- Postgres only accepts a partial index as an arbiter when the statement
-- repeats its predicate, so the seed's `ON CONFLICT (content_key)` failed
-- with SQLSTATE 42P10 even though the index existed.
--
-- A full unique index is equivalent here: Postgres treats NULLs as distinct,
-- so any number of legacy rows may keep a NULL content_key while every
-- non-null key stays unique.
--
-- Created 2026-12-02 after the production seed reached knowledge_entries.

DROP INDEX IF EXISTS idx_knowledge_entries_content_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_entries_content_key
  ON knowledge_entries (content_key);
