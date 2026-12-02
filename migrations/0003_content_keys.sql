-- Content keys: link a knowledge row to its registry entry.
-- Created 2026-12-02 with the content seeding pipeline.
--
-- knowledge_entries.id is an internal serial number; content_key is the
-- stable identifier used by the verified content registry
-- (client/src/data/islamicContent.ts) so a re-seed updates the same row
-- instead of creating a duplicate. A unique index (not a table constraint)
-- keeps existing rows valid while the column is still NULL for old data.

ALTER TABLE knowledge_entries
  ADD COLUMN IF NOT EXISTS content_key text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_entries_content_key
  ON knowledge_entries (content_key)
  WHERE content_key IS NOT NULL;

-- The Quran ayah upsert relies on this unique key.
CREATE UNIQUE INDEX IF NOT EXISTS idx_quran_ayahs_surah_ayah
  ON quran_ayahs (surah_number, ayah_number);

-- The hadith record upsert relies on this unique key.
CREATE UNIQUE INDEX IF NOT EXISTS idx_hadith_records_collection_book_number
  ON hadith_records (collection_id, hadith_number, book_number);
