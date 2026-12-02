-- Islamic content tables: Quran, Hadith, Knowledge entries, and reviews.
-- Created 2026-12-02 as part of Phase 1 (Database foundation).

CREATE TABLE IF NOT EXISTS quran_surahs (
  id serial PRIMARY KEY,
  number integer NOT NULL UNIQUE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  revelation_type text NOT NULL, -- 'meccan' | 'medinan'
  ayah_count integer NOT NULL,
  source text NOT NULL DEFAULT 'tanzil',
  source_url text,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quran_ayahs (
  id serial PRIMARY KEY,
  surah_number integer NOT NULL REFERENCES quran_surahs(number) ON DELETE CASCADE,
  ayah_number integer NOT NULL,
  text_ar text NOT NULL,
  translation_en text,
  transliteration text,
  source text NOT NULL DEFAULT 'tanzil',
  created_at timestamp DEFAULT now(),
  UNIQUE (surah_number, ayah_number)
);

CREATE INDEX IF NOT EXISTS idx_quran_ayahs_surah ON quran_ayahs(surah_number);
CREATE INDEX IF NOT EXISTS idx_quran_ayahs_number ON quran_ayahs(surah_number, ayah_number);

CREATE TABLE IF NOT EXISTS hadith_collections (
  id text PRIMARY KEY, -- 'bukhari', 'muslim', ...
  name_ar text NOT NULL,
  name_en text NOT NULL,
  compiler text NOT NULL,
  total_hadith_count integer NOT NULL,
  description_ar text,
  description_en text,
  is_available boolean NOT NULL DEFAULT false,
  source text NOT NULL,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hadith_records (
  id serial PRIMARY KEY,
  collection_id text NOT NULL REFERENCES hadith_collections(id) ON DELETE CASCADE,
  book_number integer NOT NULL,
  book_name_ar text NOT NULL,
  chapter_name_ar text NOT NULL,
  hadith_number integer NOT NULL,
  narrator_ar text NOT NULL,
  text_ar text NOT NULL,
  text_en text,
  grade_ar text NOT NULL,
  grade_en text,
  grade_source text NOT NULL,
  grade_assessor text,
  editorial_review_status text NOT NULL DEFAULT 'pending_review',
  content_availability text NOT NULL DEFAULT 'development_sample',
  provenance text NOT NULL,
  created_at timestamp DEFAULT now(),
  UNIQUE (collection_id, hadith_number, book_number)
);

CREATE INDEX IF NOT EXISTS idx_hadith_records_collection ON hadith_records(collection_id);
CREATE INDEX IF NOT EXISTS idx_hadith_records_number ON hadith_records(collection_id, hadith_number);

CREATE TABLE IF NOT EXISTS knowledge_entries (
  id serial PRIMARY KEY,
  category text NOT NULL,
  title_ar text NOT NULL,
  title_en text NOT NULL,
  content_ar text NOT NULL,
  content_en text,
  summary_ar text NOT NULL,
  summary_en text,
  source text NOT NULL,
  source_url text,
  review_status text NOT NULL DEFAULT 'pending_review',
  review_note text,
  tags jsonb DEFAULT '[]'::jsonb,
  difficulty text NOT NULL DEFAULT 'beginner',
  read_time_minutes integer NOT NULL DEFAULT 0,
  related_ids jsonb DEFAULT '[]'::jsonb,
  created_at timestamp DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_entries_category ON knowledge_entries(category);
CREATE INDEX IF NOT EXISTS idx_knowledge_entries_review_status ON knowledge_entries(review_status);

CREATE TABLE IF NOT EXISTS content_reviews (
  id serial PRIMARY KEY,
  content_type text NOT NULL, -- 'quran' | 'hadith' | 'knowledge'
  content_id text NOT NULL,
  reviewer_id integer REFERENCES users(id) ON DELETE SET NULL,
  decision text NOT NULL, -- 'approved' | 'rejected' | 'pending'
  decision_note text,
  reviewed_at timestamp DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_content_reviews_type_id ON content_reviews(content_type, content_id);
