-- Canonical content mirror (P02).
--
-- The governed corpora that already ship in this repository become
-- first-class production data instead of static public JSON plus four
-- development-sample rows:
--   - hadith_corpus_*  : the pinned Arabic editions built by
--     scripts/build-hadith-corpus.mjs (fawazahmed0/hadith-api, The Unlicense,
--     pinned commit recorded in client/public/data/hadith/index.json).
--   - library_*        : the OpenITI catalog built by
--     scripts/research/build_runtime_library_catalog.py (CC BY-NC-SA 4.0).
--
-- Rules, matching the existing posture:
--   1. Nothing is invented. Every column mirrors a recorded source value. An
--      empty grades array is a real recorded value ("not stated in this
--      edition"), never upgraded to sahih.
--   2. Search needs a language-independent tokeniser: PostgreSQL's default
--      configuration stems for English, not Arabic, so tokens use the 'simple'
--      configuration over a harakat-stripped copy of the text. The transmitted
--      text stays verbatim in text_ar; the stripped copy is explicitly a
--      search aid, never a replacement.
--   3. pg_trgm is deliberately not used: it is not one of the extensions
--      provisioned in this database, so an index depending on it would fail on
--      a fresh environment.
--   4. RLS follows migration 0006: enabled, zero policies, anon/authenticated
--      revoked. The application connects as the table owner.
--   5. Review state stays explicit. Rights are cleared (public domain /
--      attribution), but the editorial pass (Arabic section names, grade
--      reconciliation) is a human gate, so rows land as
--      editorial_review_pending.

-- One row per built corpus edition, carrying its licence and pinned commit.
CREATE TABLE IF NOT EXISTS hadith_corpus_editions (
  id text PRIMARY KEY,
  dataset text NOT NULL,
  repository text NOT NULL,
  license text NOT NULL,
  license_url text NOT NULL,
  source_commit text NOT NULL,
  language text NOT NULL DEFAULT 'ar',
  built_at timestamp with time zone NOT NULL,
  served_record_count integer NOT NULL,
  source_record_count integer NOT NULL,
  blank_record_count integer NOT NULL DEFAULT 0,
  edition_sha256 jsonb NOT NULL DEFAULT '{}'::jsonb,
  note text,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hadith_corpus_books (
  id text PRIMARY KEY,
  edition_id text NOT NULL REFERENCES hadith_corpus_editions(id) ON DELETE CASCADE,
  collection_id text NOT NULL REFERENCES hadith_collections(id) ON DELETE CASCADE,
  book_number integer NOT NULL,
  chapter_name_en text,
  record_count integer NOT NULL,
  first_hadith_number integer,
  last_hadith_number integer,
  artifact_path text NOT NULL,
  artifact_sha256 text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE (edition_id, collection_id, book_number)
);

CREATE INDEX IF NOT EXISTS hadith_corpus_books_collection_idx
  ON hadith_corpus_books (collection_id, book_number);

CREATE TABLE IF NOT EXISTS hadith_corpus_records (
  id text PRIMARY KEY,
  edition_id text NOT NULL REFERENCES hadith_corpus_editions(id) ON DELETE CASCADE,
  collection_id text NOT NULL REFERENCES hadith_collections(id) ON DELETE CASCADE,
  book_number integer NOT NULL,
  hadith_number integer NOT NULL,
  arabic_number integer,
  text_ar text NOT NULL,
  text_plain text NOT NULL,
  text_tokens tsvector GENERATED ALWAYS AS (to_tsvector('simple', text_plain)) STORED,
  grades jsonb NOT NULL DEFAULT '[]'::jsonb,
  editorial_review_status text NOT NULL DEFAULT 'editorial_review_pending',
  content_availability text NOT NULL DEFAULT 'corpus_public_domain',
  artifact_sha256 text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE (edition_id, collection_id, book_number, hadith_number)
);

CREATE INDEX IF NOT EXISTS hadith_corpus_records_collection_number_idx
  ON hadith_corpus_records (collection_id, hadith_number);
CREATE INDEX IF NOT EXISTS hadith_corpus_records_book_idx
  ON hadith_corpus_records (collection_id, book_number);
CREATE INDEX IF NOT EXISTS hadith_corpus_records_tokens_idx
  ON hadith_corpus_records USING gin (text_tokens);

CREATE TABLE IF NOT EXISTS library_works (
  id text PRIMARY KEY,
  title_ar text NOT NULL,
  title_en text,
  title_plain text NOT NULL,
  title_tokens tsvector GENERATED ALWAYS AS (to_tsvector('simple', title_plain)) STORED,
  author_ar text,
  author_en text,
  death_hijri integer,
  category text NOT NULL,
  subcategory text,
  language text NOT NULL DEFAULT 'ara',
  status text NOT NULL,
  source text NOT NULL,
  source_url text,
  openiti_uri text,
  edition_count integer NOT NULL DEFAULT 0,
  version_count integer NOT NULL DEFAULT 0,
  has_digital_version boolean NOT NULL DEFAULT false,
  rights text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS library_works_category_idx ON library_works (category);
CREATE INDEX IF NOT EXISTS library_works_digital_idx ON library_works (has_digital_version);
CREATE INDEX IF NOT EXISTS library_works_title_tokens_idx
  ON library_works USING gin (title_tokens);

CREATE TABLE IF NOT EXISTS library_editions (
  id text PRIMARY KEY,
  work_id text NOT NULL REFERENCES library_works(id) ON DELETE CASCADE,
  provider text NOT NULL,
  item_url text NOT NULL,
  file_url text,
  iiif_url text,
  format text,
  rights text NOT NULL,
  ocr_available boolean,
  searchable_text boolean,
  created_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS library_editions_work_idx ON library_editions (work_id);

-- One rights decision per provenance row. Migration 0008 created a plain
-- (non-unique) index here, so an idempotent `ON CONFLICT (provenance_id)`
-- upsert had no arbiter. The mirror re-decides rights on every load and must
-- not accumulate duplicate decisions for the same artifact.
CREATE UNIQUE INDEX IF NOT EXISTS content_rights_provenance_unique_idx
  ON content_rights (provenance_id);

ALTER TABLE public.hadith_corpus_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hadith_corpus_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hadith_corpus_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_works ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_editions ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.hadith_corpus_editions,
  public.hadith_corpus_books,
  public.hadith_corpus_records,
  public.library_works,
  public.library_editions
FROM anon, authenticated;
