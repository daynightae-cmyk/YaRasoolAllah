-- The substring layer stops being a full-table scan.
--
-- Every search in this product has a fallback path that runs when the token
-- layer finds nothing: an ILIKE over the folded, diacritic-free copy. That is
-- the path a user actually lands on when they mistype or search part of a word,
-- and until now it had no index at all, so PostgreSQL read every row.
--
-- Measured on production (project vlecleuquyblgyjzspqj, EXPLAIN ANALYZE, before
-- this migration):
--
--   worst case - hadith fallback that matches nothing, joined to its books:
--     Limit -> Incremental Sort -> Nested Loop -> Index Only Scan + filter
--     6412.502 ms
--   hadith substring count over 34,153 rows:
--     Seq Scan, 24,069 rows removed by filter
--     7660.5 ms - 12935.6 ms
--   quran fallback page over 6,236 verses:
--     Seq Scan, 6,184 rows removed by filter
--     23.9 ms
--   quran substring count: 188.5 ms - 446.2 ms
--   library substring count over 9,129 works: 1291.9 ms
--
-- With gin trigram indexes measured on the same production tables (created and
-- rolled back inside one transaction, so nothing was changed):
--
--   worst case - the same no-match query:            4.331 ms
--   quran substring count:                          0.982 ms
--   quran fallback page:                            0.408 ms
--   library substring count:                        2.346 ms
--
-- Index sizes measured in the same probe:
--   quran_ayahs   1488 kB   (table total 9856 kB)
--   library_works 3040 kB   (table total 30 MB)
--   hadith        18 MB     (table total 207 MB)
--
-- One honest trade, stated rather than discovered later: for a substring query
-- that matches early and needs the rows in collection/ayah order, the planner
-- already had a decent option (walk the ordering index, filter as it goes) and
-- with a trigram index available it sometimes prefers the index + sort instead.
-- On the hadith page query that measured 1.808 ms before and 3.580 ms after.
-- That case is bounded by LIMIT; the cases this migration fixes are not, and a
-- query that matches nothing is exactly the one a mistyped search produces.
--
-- pg_trgm is available on this instance but was not installed. The install is
-- guarded: an instance without pg_trgm skips the indexes with a notice instead
-- of failing the migration, because migrations also replay through
-- server/schema-bootstrap.ts in a serverless deploy where the extension set is
-- not guaranteed to match.
--
-- Nothing here changes what any query returns. `ILIKE '%' || $1 || '%'` is the
-- same predicate the index supports (`text ~~* pattern`); only the plan changes.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') THEN
    RAISE NOTICE 'pg_trgm is unavailable on this instance; substring search keeps its current plan';
    RETURN;
  END IF;
  EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_trgm';
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    RAISE NOTICE 'pg_trgm not installed; skipping trigram indexes';
    RETURN;
  END IF;

  EXECUTE 'CREATE INDEX IF NOT EXISTS hadith_corpus_records_text_plain_trgm_idx
             ON hadith_corpus_records USING gin (text_plain gin_trgm_ops)';
  EXECUTE 'CREATE INDEX IF NOT EXISTS library_works_search_plain_trgm_idx
             ON library_works USING gin (search_plain gin_trgm_ops)';
  EXECUTE 'CREATE INDEX IF NOT EXISTS quran_ayahs_text_plain_trgm_idx
             ON quran_ayahs USING gin (text_plain gin_trgm_ops)';
END $$;
