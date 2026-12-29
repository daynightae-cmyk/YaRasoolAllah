/**
 * Runtime schema bootstrap.
 *
 * The canonical schema lives in `migrations/*.sql` and is applied with
 * `npm run db:migrate` wherever a shell and SUPABASE_DATABASE_URL exist. A serverless
 * deployment has neither, so this module replays the exact same idempotent
 * DDL (CREATE TABLE / CREATE UNIQUE INDEX / ADD COLUMN IF NOT EXISTS) before
 * the first seed. Without it a fresh database answers every content request
 * with `relation "quran_surahs" does not exist`.
 *
 * Two rules keep this honest:
 * 1. Every statement is idempotent, so a bootstrap over an already-migrated
 *    database is a no-op.
 * 2. Each migration is recorded in `schema_migrations` only after all of its
 *    statements succeeded, so `npm run db:migrate:status` reports the truth.
 *
 * `scripts/schema-bootstrap-contract.test.ts` fails if a table, column or
 * unique index in `migrations/` is missing here.
 */

import { getDbPool } from "./db.js";
import { resolvePersistenceMode } from "./env.js";

export interface BootstrapMigration {
  /** Must match the file name in `migrations/`. */
  name: string;
  statements: string[];
}

export const BOOTSTRAP_MIGRATIONS: BootstrapMigration[] = [
  {
    name: "0001_identity.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
        id serial PRIMARY KEY,
        username text NOT NULL UNIQUE,
        email text NOT NULL UNIQUE,
        password text NOT NULL,
        preferred_language text DEFAULT 'ar',
        theme text DEFAULT 'light',
        created_at timestamp DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS progress (
        id serial PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content_type text NOT NULL,
        content_id text NOT NULL,
        last_accessed timestamp DEFAULT now(),
        UNIQUE (user_id, content_type, content_id)
      )`,
      `CREATE TABLE IF NOT EXISTS bookmarks (
        id serial PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content_type text NOT NULL,
        content_id text NOT NULL,
        title text NOT NULL,
        notes text,
        created_at timestamp DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS prayer_times (
        id serial PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        location text NOT NULL,
        latitude text NOT NULL,
        longitude text NOT NULL,
        timezone text NOT NULL,
        notifications_enabled boolean DEFAULT true,
        updated_at timestamp DEFAULT now()
      )`,
    ],
  },
  {
    name: "0002_islamic_content.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS quran_surahs (
        id serial PRIMARY KEY,
        number integer NOT NULL UNIQUE,
        name_ar text NOT NULL,
        name_en text NOT NULL,
        revelation_type text NOT NULL,
        ayah_count integer NOT NULL,
        source text NOT NULL DEFAULT 'tanzil',
        source_url text,
        created_at timestamp DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS quran_ayahs (
        id serial PRIMARY KEY,
        surah_number integer NOT NULL REFERENCES quran_surahs(number) ON DELETE CASCADE,
        ayah_number integer NOT NULL,
        text_ar text NOT NULL,
        translation_en text,
        transliteration text,
        source text NOT NULL DEFAULT 'tanzil',
        created_at timestamp DEFAULT now(),
        UNIQUE (surah_number, ayah_number)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_quran_ayahs_surah ON quran_ayahs(surah_number)`,
      `CREATE INDEX IF NOT EXISTS idx_quran_ayahs_number ON quran_ayahs(surah_number, ayah_number)`,
      `CREATE TABLE IF NOT EXISTS hadith_collections (
        id text PRIMARY KEY,
        name_ar text NOT NULL,
        name_en text NOT NULL,
        compiler text NOT NULL,
        total_hadith_count integer NOT NULL,
        description_ar text,
        description_en text,
        is_available boolean NOT NULL DEFAULT false,
        source text NOT NULL,
        created_at timestamp DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS hadith_records (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_hadith_records_collection ON hadith_records(collection_id)`,
      `CREATE INDEX IF NOT EXISTS idx_hadith_records_number ON hadith_records(collection_id, hadith_number)`,
      `CREATE TABLE IF NOT EXISTS knowledge_entries (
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
      )`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_entries_category ON knowledge_entries(category)`,
      `CREATE INDEX IF NOT EXISTS idx_knowledge_entries_review_status ON knowledge_entries(review_status)`,
      `CREATE TABLE IF NOT EXISTS content_reviews (
        id serial PRIMARY KEY,
        content_type text NOT NULL,
        content_id text NOT NULL,
        reviewer_id integer REFERENCES users(id) ON DELETE SET NULL,
        decision text NOT NULL,
        decision_note text,
        reviewed_at timestamp DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_content_reviews_type_id ON content_reviews(content_type, content_id)`,
    ],
  },
  {
    name: "0003_content_keys.sql",
    statements: [
      `ALTER TABLE knowledge_entries ADD COLUMN IF NOT EXISTS content_key text`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_entries_content_key
        ON knowledge_entries (content_key) WHERE content_key IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_quran_ayahs_surah_ayah
        ON quran_ayahs (surah_number, ayah_number)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_hadith_records_collection_book_number
        ON hadith_records (collection_id, hadith_number, book_number)`,
    ],
  },
  {
    name: "0004_seed_conflict_targets.sql",
    statements: [
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_quran_surahs_number
        ON quran_surahs (number)`,
    ],
  },
  {
    name: "0005_content_key_arbiter.sql",
    statements: [
      // A partial index cannot arbitrate ON CONFLICT (content_key); the seed
      // needs the full unique index. NULLs stay distinct either way.
      `DROP INDEX IF EXISTS idx_knowledge_entries_content_key`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_entries_content_key
        ON knowledge_entries (content_key)`,
    ],
  },
  {
    name: "0006_rls_lockdown.sql",
    statements: [
      // Supabase provisions anon/authenticated; a plain PostgreSQL does not.
      // CREATE ROLE has no IF NOT EXISTS, so guard it in a DO block.
      `DO $$
       BEGIN
         IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
           CREATE ROLE anon NOLOGIN;
         END IF;
         IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
           CREATE ROLE authenticated NOLOGIN;
         END IF;
       END
       $$`,
      // Deny-all posture: RLS enabled with no policies. The application
      // connects as the table owner and bypasses RLS.
      `ALTER TABLE public.users ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.progress ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.prayer_times ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.quran_surahs ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.quran_ayahs ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.hadith_collections ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.hadith_records ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.knowledge_entries ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.content_reviews ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE
         public.users,
         public.progress,
         public.bookmarks,
         public.prayer_times,
         public.content_reviews,
         public.schema_migrations
       FROM anon, authenticated`,
      `REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
         public.quran_surahs,
         public.quran_ayahs,
         public.hadith_collections,
         public.hadith_records,
         public.knowledge_entries
       FROM anon, authenticated`,
      `REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated`,
    ],
  },
  {
    name: "0007_auth_identities.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS auth_identities (
        id serial PRIMARY KEY,
        provider text NOT NULL,
        provider_account_id text NOT NULL,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email text,
        phone text,
        display_name text,
        credential jsonb,
        created_at timestamp NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS auth_identities_provider_account_idx
        ON auth_identities (provider, provider_account_id)`,
      `CREATE INDEX IF NOT EXISTS auth_identities_user_idx
        ON auth_identities (user_id)`,
      `CREATE INDEX IF NOT EXISTS auth_identities_email_idx
        ON auth_identities (lower(email))`,
      `CREATE INDEX IF NOT EXISTS auth_identities_phone_idx
        ON auth_identities (phone)`,
      `ALTER TABLE public.auth_identities ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.auth_identities FROM anon, authenticated`,
    ],
  },
  {
    name: "0008_ingestion_schema.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS ingestion_sources (
        id text PRIMARY KEY,
        name text NOT NULL,
        type text NOT NULL,
        url text,
        config jsonb DEFAULT '{}',
        enabled boolean DEFAULT true,
        schedule text,
        last_run_at timestamp with time zone,
        last_run_status text,
        created_at timestamp with time zone DEFAULT now(),
        updated_at timestamp with time zone DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS ingestion_sources_enabled_idx ON ingestion_sources (enabled)`,
      `CREATE TABLE IF NOT EXISTS ingestion_runs (
        id text PRIMARY KEY,
        source_id text NOT NULL REFERENCES ingestion_sources(id) ON DELETE CASCADE,
        source_name text NOT NULL,
        started_at timestamp with time zone DEFAULT now(),
        completed_at timestamp with time zone,
        status text NOT NULL DEFAULT 'pending',
        stage text NOT NULL DEFAULT 'SOURCE_DISCOVERY',
        stats jsonb DEFAULT '{}',
        errors jsonb DEFAULT '[]',
        metadata jsonb DEFAULT '{}'
      )`,
      `CREATE INDEX IF NOT EXISTS ingestion_runs_source_idx ON ingestion_runs (source_id)`,
      `CREATE INDEX IF NOT EXISTS ingestion_runs_status_idx ON ingestion_runs (status)`,
      `CREATE INDEX IF NOT EXISTS ingestion_runs_started_idx ON ingestion_runs (started_at)`,
      `CREATE TABLE IF NOT EXISTS ingestion_items (
        id text PRIMARY KEY,
        run_id text NOT NULL REFERENCES ingestion_runs(id) ON DELETE CASCADE,
        source_id text NOT NULL REFERENCES ingestion_sources(id) ON DELETE CASCADE,
        source_url text NOT NULL,
        title text NOT NULL,
        content text,
        metadata jsonb DEFAULT '{}',
        checksum text NOT NULL,
        stage text NOT NULL DEFAULT 'SOURCE_DISCOVERY',
        status text NOT NULL DEFAULT 'pending',
        domain_type text,
        domain_id text,
        error text,
        created_at timestamp with time zone DEFAULT now(),
        updated_at timestamp with time zone DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS ingestion_items_run_idx ON ingestion_items (run_id)`,
      `CREATE INDEX IF NOT EXISTS ingestion_items_source_idx ON ingestion_items (source_id)`,
      `CREATE INDEX IF NOT EXISTS ingestion_items_checksum_idx ON ingestion_items (checksum)`,
      `CREATE INDEX IF NOT EXISTS ingestion_items_domain_idx ON ingestion_items (domain_type, domain_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ingestion_items_run_checksum_idx ON ingestion_items (run_id, checksum)`,
      `CREATE TABLE IF NOT EXISTS content_provenance (
        id serial PRIMARY KEY,
        content_type text NOT NULL,
        content_id text NOT NULL,
        source_id text NOT NULL REFERENCES ingestion_sources(id) ON DELETE CASCADE,
        source_url text NOT NULL,
        source_title text,
        author_publisher text,
        edition text,
        language text DEFAULT 'ar',
        retrieval_timestamp timestamp with time zone DEFAULT now(),
        checksum text NOT NULL,
        license text,
        attribution text,
        parser_version text,
        schema_version text,
        validation_result jsonb,
        reviewer_id integer REFERENCES users(id),
        publication_status text DEFAULT 'pending',
        published_at timestamp with time zone
      )`,
      `CREATE INDEX IF NOT EXISTS content_provenance_source_idx ON content_provenance (source_id)`,
      `CREATE INDEX IF NOT EXISTS content_provenance_content_idx ON content_provenance (content_type, content_id)`,
      `CREATE INDEX IF NOT EXISTS content_provenance_checksum_idx ON content_provenance (checksum)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS content_provenance_unique_idx ON content_provenance (content_type, content_id, source_id)`,
      `CREATE TABLE IF NOT EXISTS content_rights (
        id serial PRIMARY KEY,
        provenance_id integer NOT NULL REFERENCES content_provenance(id) ON DELETE CASCADE,
        decision text NOT NULL,
        license_name text,
        license_url text,
        terms_snapshot_path text,
        attribution text,
        permissions jsonb DEFAULT '{}',
        checked_at timestamp with time zone DEFAULT now(),
        review_note text
      )`,
      `CREATE INDEX IF NOT EXISTS content_rights_provenance_idx ON content_rights (provenance_id)`,
      `CREATE INDEX IF NOT EXISTS content_rights_decision_idx ON content_rights (decision)`,
      `CREATE TABLE IF NOT EXISTS ingestion_jobs (
        id serial PRIMARY KEY,
        run_id text REFERENCES ingestion_runs(id) ON DELETE SET NULL,
        source_id text NOT NULL REFERENCES ingestion_sources(id) ON DELETE CASCADE,
        job_type text NOT NULL,
        payload jsonb NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        priority integer DEFAULT 0,
        attempts integer DEFAULT 0,
        max_attempts integer DEFAULT 3,
        leased_at timestamp with time zone,
        lease_expires_at timestamp with time zone,
        started_at timestamp with time zone,
        completed_at timestamp with time zone,
        error text,
        result jsonb,
        created_at timestamp with time zone DEFAULT now(),
        updated_at timestamp with time zone DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS ingestion_jobs_run_idx ON ingestion_jobs (run_id)`,
      `CREATE INDEX IF NOT EXISTS ingestion_jobs_source_idx ON ingestion_jobs (source_id)`,
      `CREATE INDEX IF NOT EXISTS ingestion_jobs_status_idx ON ingestion_jobs (status)`,
      `CREATE INDEX IF NOT EXISTS ingestion_jobs_lease_idx ON ingestion_jobs (leased_at, lease_expires_at)`,
      `CREATE TABLE IF NOT EXISTS media_assets (
        id serial PRIMARY KEY,
        provenance_id integer REFERENCES content_provenance(id) ON DELETE SET NULL,
        bucket text NOT NULL,
        object_key text NOT NULL,
        original_filename text,
        mime_type text NOT NULL,
        size_bytes integer NOT NULL,
        checksum text NOT NULL,
        dimensions jsonb,
        metadata jsonb DEFAULT '{}',
        rights_status text DEFAULT 'UNKNOWN',
        uploaded_at timestamp with time zone DEFAULT now(),
        processed_at timestamp with time zone
      )`,
      `CREATE INDEX IF NOT EXISTS media_assets_provenance_idx ON media_assets (provenance_id)`,
      `CREATE INDEX IF NOT EXISTS media_assets_bucket_key_idx ON media_assets (bucket, object_key)`,
      `CREATE INDEX IF NOT EXISTS media_assets_checksum_idx ON media_assets (checksum)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS media_assets_unique_idx ON media_assets (bucket, object_key)`,
      `CREATE TABLE IF NOT EXISTS asset_derivatives (
        id serial PRIMARY KEY,
        asset_id integer NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
        derivative_type text NOT NULL,
        bucket text NOT NULL,
        object_key text NOT NULL,
        mime_type text NOT NULL,
        size_bytes integer NOT NULL,
        checksum text NOT NULL,
        parameters jsonb DEFAULT '{}',
        created_at timestamp with time zone DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS asset_derivatives_asset_idx ON asset_derivatives (asset_id)`,
      `CREATE INDEX IF NOT EXISTS asset_derivatives_type_idx ON asset_derivatives (derivative_type)`,
      `ALTER TABLE public.ingestion_sources ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.ingestion_sources FROM anon, authenticated`,
      `ALTER TABLE public.ingestion_runs ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.ingestion_runs FROM anon, authenticated`,
      `ALTER TABLE public.ingestion_items ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.ingestion_items FROM anon, authenticated`,
      `ALTER TABLE public.content_provenance ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.content_provenance FROM anon, authenticated`,
      `ALTER TABLE public.content_rights ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.content_rights FROM anon, authenticated`,
      `ALTER TABLE public.ingestion_jobs ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.ingestion_jobs FROM anon, authenticated`,
      `ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.media_assets FROM anon, authenticated`,
      `ALTER TABLE public.asset_derivatives ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.asset_derivatives FROM anon, authenticated`,
    ],
  },
  {
    name: "0009_content_mirror.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS hadith_corpus_editions (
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
      )`,
      `CREATE TABLE IF NOT EXISTS hadith_corpus_books (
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
      )`,
      `CREATE INDEX IF NOT EXISTS hadith_corpus_books_collection_idx
        ON hadith_corpus_books (collection_id, book_number)`,
      `CREATE TABLE IF NOT EXISTS hadith_corpus_records (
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
      )`,
      `CREATE INDEX IF NOT EXISTS hadith_corpus_records_collection_number_idx
        ON hadith_corpus_records (collection_id, hadith_number)`,
      `CREATE INDEX IF NOT EXISTS hadith_corpus_records_book_idx
        ON hadith_corpus_records (collection_id, book_number)`,
      `CREATE INDEX IF NOT EXISTS hadith_corpus_records_tokens_idx
        ON hadith_corpus_records USING gin (text_tokens)`,
      `CREATE TABLE IF NOT EXISTS library_works (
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
      )`,
      `CREATE INDEX IF NOT EXISTS library_works_category_idx ON library_works (category)`,
      `CREATE INDEX IF NOT EXISTS library_works_digital_idx ON library_works (has_digital_version)`,
      `CREATE INDEX IF NOT EXISTS library_works_title_tokens_idx
        ON library_works USING gin (title_tokens)`,
      `CREATE TABLE IF NOT EXISTS library_editions (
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
      )`,
      `CREATE INDEX IF NOT EXISTS library_editions_work_idx ON library_editions (work_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS content_rights_provenance_unique_idx
        ON content_rights (provenance_id)`,
      `ALTER TABLE public.hadith_corpus_editions ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.hadith_corpus_editions FROM anon, authenticated`,
      `ALTER TABLE public.hadith_corpus_books ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.hadith_corpus_books FROM anon, authenticated`,
      `ALTER TABLE public.hadith_corpus_records ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.hadith_corpus_records FROM anon, authenticated`,
      `ALTER TABLE public.library_works ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.library_works FROM anon, authenticated`,
      `ALTER TABLE public.library_editions ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.library_editions FROM anon, authenticated`,
    ],
  },
  {
    name: "0010_corpus_numbering.sql",
    statements: [
      `DO $$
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
END $$`,
      `DROP INDEX IF EXISTS hadith_corpus_records_collection_number_idx`,
      `CREATE INDEX IF NOT EXISTS hadith_corpus_records_collection_number_idx
        ON hadith_corpus_records (collection_id, hadith_number)`,
    ],
  },
  {
    name: "0011_library_titles.sql",
    statements: [
      `DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'library_works'
       AND column_name = 'title_ar' AND is_nullable = 'NO'
  ) THEN
    EXECUTE 'ALTER TABLE public.library_works ALTER COLUMN title_ar DROP NOT NULL';
  END IF;
END $$`,
      `DO $$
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
END $$`,
    ],
  },
  {
    name: "0012_library_death_years.sql",
    statements: [
      `DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'library_works'
       AND column_name = 'death_hijri'
  ) THEN
    EXECUTE 'ALTER TABLE public.library_works DROP COLUMN death_hijri';
  END IF;
END $$`,
      `ALTER TABLE public.library_works
        ADD COLUMN IF NOT EXISTS death_hijri_recorded text`,
      `ALTER TABLE public.library_works
        ADD COLUMN IF NOT EXISTS death_hijri_ah integer`,
      `CREATE INDEX IF NOT EXISTS library_works_death_hijri_ah_idx
        ON library_works (death_hijri_ah)`,
    ],
  },
  {
    name: "0014_library_search_surface.sql",
    statements: [
      `ALTER TABLE public.library_works
        ADD COLUMN IF NOT EXISTS author_plain text NOT NULL DEFAULT ''`,
      `ALTER TABLE public.library_works
        ADD COLUMN IF NOT EXISTS search_plain text NOT NULL DEFAULT ''`,
      `DO $$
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
END $$`,
      `CREATE INDEX IF NOT EXISTS library_works_search_tokens_idx
        ON library_works USING gin (search_tokens)`,
      `CREATE INDEX IF NOT EXISTS library_works_author_plain_idx
        ON library_works (author_plain)`,
    ],
  },
  {
    name: "0015_quran_search_surface.sql",
    statements: [
      `ALTER TABLE public.quran_ayahs
        ADD COLUMN IF NOT EXISTS text_plain text NOT NULL DEFAULT ''`,
      `DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'quran_ayahs'
       AND column_name = 'search_tokens'
  ) THEN
    EXECUTE 'ALTER TABLE public.quran_ayahs
               ADD COLUMN search_tokens tsvector
               GENERATED ALWAYS AS (to_tsvector(''simple'', text_plain)) STORED';
  END IF;
END $$`,
      `CREATE INDEX IF NOT EXISTS quran_ayahs_search_tokens_idx
        ON quran_ayahs USING gin (search_tokens)`,
    ],
  },
  {
    name: "0016_trigram_substring_indexes.sql",
    statements: [
      `DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') THEN
    RAISE NOTICE 'pg_trgm is unavailable on this instance; substring search keeps its current plan';
    RETURN;
  END IF;
  EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_trgm';
END $$`,
      `DO $$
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
END $$`,
    ],
  },
  {
    name: "0017_token_blacklist.sql",
    statements: [
      // Durable backing store for JWT revocation (runtime set lives in
      // server/token-blacklist.ts). Each row is a revoked `jti`; expires_at
      // lets a sweep drop rows whose tokens can no longer be presented.
      `CREATE TABLE IF NOT EXISTS token_blacklist (
        jti text PRIMARY KEY,
        expires_at timestamp with time zone NOT NULL,
        revoked_at timestamp with time zone NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS token_blacklist_expires_at_idx
        ON token_blacklist (expires_at)`,
      `ALTER TABLE public.token_blacklist ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.token_blacklist FROM anon, authenticated`,
    ],
  },
  {
    name: "0018_kids_core_schema.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS child_profiles (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
        nickname text NOT NULL CHECK (length(nickname) BETWEEN 2 AND 40),
        age_band text NOT NULL CHECK (age_band IN ('4-6','7-9','10-12')),
        avatar_key text,
        created_at timestamptz DEFAULT now()
      )`,
      `ALTER TABLE child_profiles ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'child_profiles' AND policyname = 'child_profiles_parent_own') THEN CREATE POLICY "child_profiles_parent_own" ON child_profiles FOR ALL USING (EXISTS (SELECT 1 FROM auth.users au WHERE au.id = child_profiles.parent_id AND au.id = auth.uid())); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS progress_events (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
        activity_key text NOT NULL CHECK (length(activity_key) BETWEEN 1 AND 128),
        kind text NOT NULL CHECK (kind IN ('completed','reviewed','perfect')),
        score int NOT NULL DEFAULT 0 CHECK (score >= 0),
        meta jsonb DEFAULT '{}'::jsonb,
        created_at timestamptz DEFAULT now()
      )`,
      `ALTER TABLE progress_events ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'progress_events' AND policyname = 'progress_events_child_own') THEN CREATE POLICY "progress_events_child_own" ON progress_events FOR ALL USING (EXISTS (SELECT 1 FROM child_profiles cp WHERE cp.id = progress_events.child_id AND cp.parent_id = auth.uid())); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS points_ledger (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        delta int NOT NULL,
        reason text NOT NULL,
        source_event_id bigint REFERENCES progress_events(id),
        created_at timestamptz DEFAULT now()
      )`,
      `ALTER TABLE points_ledger ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'points_ledger' AND policyname = 'points_ledger_child_own') THEN CREATE POLICY "points_ledger_child_own" ON points_ledger FOR ALL USING (EXISTS (SELECT 1 FROM child_profiles cp WHERE cp.id = points_ledger.child_id AND cp.parent_id = auth.uid())); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS badges (
        key text PRIMARY KEY,
        world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards','any')),
        title_ar text NOT NULL,
        criteria jsonb NOT NULL DEFAULT '{}'::jsonb,
        icon text NOT NULL
      )`,
      `ALTER TABLE badges ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'badges' AND policyname = 'badges_read_all') THEN CREATE POLICY "badges_read_all" ON badges FOR SELECT USING (true); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS child_badges (
        child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        badge_key text NOT NULL REFERENCES badges(key),
        earned_at timestamptz DEFAULT now(),
        PRIMARY KEY (child_id, badge_key)
      )`,
      `ALTER TABLE child_badges ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'child_badges' AND policyname = 'child_badges_child_own') THEN CREATE POLICY "child_badges_child_own" ON child_badges FOR ALL USING (EXISTS (SELECT 1 FROM child_profiles cp WHERE cp.id = child_badges.child_id AND cp.parent_id = auth.uid())); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS favorites (
        child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        content_type text NOT NULL,
        content_id uuid NOT NULL,
        created_at timestamptz DEFAULT now(),
        PRIMARY KEY (child_id, content_type, content_id)
      )`,
      `ALTER TABLE favorites ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'favorites' AND policyname = 'favorites_child_own') THEN CREATE POLICY "favorites_child_own" ON favorites FOR ALL USING (EXISTS (SELECT 1 FROM child_profiles cp WHERE cp.id = favorites.child_id AND cp.parent_id = auth.uid())); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS recently_played (
        child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
        world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
        activity_key text NOT NULL,
        last_played timestamptz DEFAULT now(),
        PRIMARY KEY (child_id, activity_key)
      )`,
      `ALTER TABLE recently_played ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'recently_played' AND policyname = 'recently_played_child_own') THEN CREATE POLICY "recently_played_child_own" ON recently_played FOR ALL USING (EXISTS (SELECT 1 FROM child_profiles cp WHERE cp.id = recently_played.child_id AND cp.parent_id = auth.uid())); END IF; END $$`,
      `CREATE TABLE IF NOT EXISTS daily_missions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        day date NOT NULL,
        world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
        activity_key text NOT NULL,
        title_ar text NOT NULL,
        reward_points int NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
        created_at timestamptz DEFAULT now()
      )`,
      `ALTER TABLE daily_missions ENABLE ROW LEVEL SECURITY`,
      `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'daily_missions' AND policyname = 'daily_missions_read_all') THEN CREATE POLICY "daily_missions_read_all" ON daily_missions FOR SELECT USING (true); END IF; END $$`,
      `CREATE INDEX IF NOT EXISTS progress_events_child_world_idx ON progress_events (child_id, world)`,
      `CREATE INDEX IF NOT EXISTS progress_events_activity_idx ON progress_events (activity_key)`,
      `CREATE INDEX IF NOT EXISTS points_ledger_child_idx ON points_ledger (child_id)`,
      `CREATE INDEX IF NOT EXISTS child_badges_badge_idx ON child_badges (badge_key)`,
      `CREATE INDEX IF NOT EXISTS recently_played_child_idx ON recently_played (child_id)`,
    ],
  },
  {
    name: "0019_mihrab_core.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS mh_content_registry (
  id serial PRIMARY KEY,
  kind text NOT NULL,
  ref_table text NOT NULL,
  ref_id text NOT NULL,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  source_name text,
  source_ref text,
  license text,
  reviewed_by integer REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS mh_content_registry_ref_uq
  ON mh_content_registry (ref_table, ref_id)`,
      `CREATE INDEX IF NOT EXISTS mh_content_registry_kind_status_idx
  ON mh_content_registry (kind, status)`,
      `CREATE TABLE IF NOT EXISTS mh_recitation_sources (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  name_ar text NOT NULL,
  homepage_url text NOT NULL,
  terms_url text,
  permission text NOT NULL DEFAULT 'unverified'
    CHECK (permission IN ('unverified', 'terms_allow', 'written_permission', 'refused')),
  permission_evidence text,
  checked_on date,
  stream_allowed boolean NOT NULL DEFAULT false,
  embed_allowed boolean NOT NULL DEFAULT false,
  offline_allowed boolean NOT NULL DEFAULT false,
  max_cache_days integer CHECK (max_cache_days >= 0),
  attribution text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (permission IN ('terms_allow', 'written_permission')
         OR NOT (stream_allowed OR embed_allowed OR offline_allowed)),
  CHECK (permission NOT IN ('terms_allow', 'written_permission')
         OR (permission_evidence IS NOT NULL AND checked_on IS NOT NULL AND attribution IS NOT NULL))
)`,
      `CREATE TABLE IF NOT EXISTS mh_recitations (
  id serial PRIMARY KEY,
  source_id integer NOT NULL REFERENCES mh_recitation_sources(id) ON DELETE CASCADE,
  external_id text NOT NULL,
  reciter_name_ar text NOT NULL,
  reciter_name_en text,
  riwaya text NOT NULL,
  style text CHECK (style IN ('murattal', 'muallim', 'mujawwad')),
  server_url text NOT NULL CHECK (server_url LIKE 'https://%'),
  surah_list integer[] NOT NULL DEFAULT '{}',
  embed_url text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, external_id)
)`,
      `CREATE TABLE IF NOT EXISTS mh_recitation_tracks (
  recitation_id integer NOT NULL REFERENCES mh_recitations(id) ON DELETE CASCADE,
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  ayah integer NOT NULL DEFAULT 0 CHECK (ayah >= 0),
  audio_url text NOT NULL CHECK (audio_url LIKE 'https://%'),
  duration_ms integer CHECK (duration_ms > 0),
  PRIMARY KEY (recitation_id, surah, ayah)
)`,
      `CREATE INDEX IF NOT EXISTS mh_recitation_tracks_surah_idx
  ON mh_recitation_tracks (surah, ayah)`,
      `CREATE TABLE IF NOT EXISTS mh_adhkar_items (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  category text NOT NULL,
  title_ar text NOT NULL,
  body_ar text,
  surah_number integer,
  ayah_from integer,
  ayah_to integer,
  repeat_count integer NOT NULL DEFAULT 1 CHECK (repeat_count > 0),
  gate text,
  source_name text NOT NULL,
  source_ref text NOT NULL,
  grading text,
  grading_by text,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('verified', 'original_reviewed')
         OR (body_ar IS NOT NULL AND length(btrim(body_ar)) > 0)
         OR (surah_number IS NOT NULL AND ayah_from IS NOT NULL AND ayah_to IS NOT NULL))
)`,
      `CREATE INDEX IF NOT EXISTS mh_adhkar_items_category_idx
  ON mh_adhkar_items (category, status, sort_order)`,
      `CREATE TABLE IF NOT EXISTS mh_service_content (
  id serial PRIMARY KEY,
  service text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  title_ar text NOT NULL,
  body_md text NOT NULL DEFAULT '',
  madhhab text,
  source_name text NOT NULL,
  source_ref text,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
)`,
      `CREATE INDEX IF NOT EXISTS mh_service_content_service_idx
  ON mh_service_content (service, status, sort_order)`,
      `CREATE TABLE IF NOT EXISTS mh_child_profiles (
  id serial PRIMARY KEY,
  owner_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname text NOT NULL,
  age_band text NOT NULL CHECK (age_band IN ('4-6', '7-9', '10-12')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, nickname)
)`,
      `CREATE INDEX IF NOT EXISTS mh_child_profiles_owner_idx
  ON mh_child_profiles (owner_user_id)`,
      `CREATE TABLE IF NOT EXISTS mh_hifz_items (
  id serial PRIMARY KEY,
  child_id integer NOT NULL REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  ayah_from integer NOT NULL CHECK (ayah_from > 0),
  ayah_to integer NOT NULL,
  stage text NOT NULL DEFAULT 'learning'
    CHECK (stage IN ('learning', 'sabqi', 'manzil', 'mastered')),
  ease numeric NOT NULL DEFAULT 2.3,
  interval_days integer NOT NULL DEFAULT 0,
  repetitions integer NOT NULL DEFAULT 0,
  lapses integer NOT NULL DEFAULT 0,
  strength numeric NOT NULL DEFAULT 0 CHECK (strength BETWEEN 0 AND 1),
  last_reviewed timestamptz,
  due_at timestamptz NOT NULL DEFAULT now(),
  teacher_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ayah_to >= ayah_from),
  UNIQUE (child_id, surah, ayah_from, ayah_to),
  UNIQUE (id, child_id)
)`,
      `CREATE TABLE IF NOT EXISTS mh_hifz_reviews (
  id serial PRIMARY KEY,
  client_id text NOT NULL UNIQUE,
  item_id integer NOT NULL,
  child_id integer NOT NULL,
  mode text NOT NULL CHECK (mode IN ('listen', 'fill', 'order', 'recite_self', 'game')),
  quality integer NOT NULL CHECK (quality BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (item_id, child_id) REFERENCES mh_hifz_items(id, child_id) ON DELETE CASCADE
)`,
      `CREATE INDEX IF NOT EXISTS mh_hifz_reviews_child_idx
  ON mh_hifz_reviews (child_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS mh_game_sessions (
  id serial PRIMARY KEY,
  child_id integer NOT NULL REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  game text NOT NULL CHECK (game IN ('lanterns', 'fortress', 'river', 'stars')),
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
)`,
      `CREATE INDEX IF NOT EXISTS mh_game_sessions_child_idx
  ON mh_game_sessions (child_id, game)`,
      `CREATE TABLE IF NOT EXISTS mh_family_circles (
  id serial PRIMARY KEY,
  owner_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
)`,
      `CREATE TABLE IF NOT EXISTS mh_family_circle_members (
  id serial PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  member_user_id integer REFERENCES users(id) ON DELETE CASCADE,
  child_id integer REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('parent', 'child', 'teacher')),
  CHECK (((member_user_id IS NOT NULL)::int + (child_id IS NOT NULL)::int) = 1),
  CHECK ((role = 'child') = (child_id IS NOT NULL))
)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS mh_fcm_user_uq
  ON mh_family_circle_members (circle_id, member_user_id)
  WHERE member_user_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS mh_fcm_child_uq
  ON mh_family_circle_members (circle_id, child_id)
  WHERE child_id IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS mh_khatma_campaigns (
  id serial PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
)`,
      `CREATE TABLE IF NOT EXISTS mh_khatma_claims (
  campaign_id integer NOT NULL REFERENCES mh_khatma_campaigns(id) ON DELETE CASCADE,
  part integer NOT NULL CHECK (part BETWEEN 1 AND 30),
  claimed_by_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_at timestamptz,
  PRIMARY KEY (campaign_id, part)
)`,
      `CREATE TABLE IF NOT EXISTS mh_teacher_links (
  teacher_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_id integer NOT NULL REFERENCES mh_child_profiles(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  approved_by_parent boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (teacher_user_id, child_id)
)`,
      `CREATE TABLE IF NOT EXISTS mh_ruqyah_evidence (
  id serial PRIMARY KEY,
  item_key text NOT NULL,
  title_ar text NOT NULL,
  intent text NOT NULL CHECK (intent IN ('illness', 'before_sleep', 'pain_spot', 'morning_evening')),
  body_ar text,
  quran_ref text,
  evidence_kind text NOT NULL CHECK (evidence_kind IN ('quran', 'sunnah', 'sunnah_verified')),
  source_name text NOT NULL,
  source_ref text NOT NULL,
  grading text,
  grading_by text,
  status text NOT NULL DEFAULT 'needs_review'
    CHECK (status IN ('verified', 'licensed_asset', 'original_reviewed',
                      'needs_review', 'source_required', 'rejected')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_key, intent)
)`,
      `CREATE INDEX IF NOT EXISTS mh_ruqyah_evidence_intent_idx
  ON mh_ruqyah_evidence (intent, status, sort_order)`,
      `ALTER TABLE public.mh_content_registry ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_recitation_sources ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_recitations ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_recitation_tracks ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_adhkar_items ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_service_content ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_child_profiles ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_hifz_items ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_hifz_reviews ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_game_sessions ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_family_circles ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_family_circle_members ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_khatma_campaigns ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_khatma_claims ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_teacher_links ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_ruqyah_evidence ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE
  public.mh_content_registry,
  public.mh_recitation_sources,
  public.mh_recitations,
  public.mh_recitation_tracks,
  public.mh_adhkar_items,
  public.mh_service_content,
  public.mh_child_profiles,
  public.mh_hifz_items,
  public.mh_hifz_reviews,
  public.mh_game_sessions,
  public.mh_family_circles,
  public.mh_family_circle_members,
  public.mh_khatma_campaigns,
  public.mh_khatma_claims,
  public.mh_teacher_links,
  public.mh_ruqyah_evidence
FROM anon, authenticated`,
      `REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated`,
    ],
  },
  {
    name: "0020_family_circle_workflow.sql",
    statements: [
      `ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS invite_code text`,
      `ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS focus text[] NOT NULL DEFAULT '{}'`,
      `ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS family_note text NOT NULL DEFAULT ''`,
      `ALTER TABLE mh_family_circles ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false`,
      `CREATE UNIQUE INDEX IF NOT EXISTS mh_family_circles_invite_uq
  ON mh_family_circles (invite_code)
  WHERE invite_code IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS mh_circle_members (
  id serial PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('child', 'teacher')),
  display_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  UNIQUE (circle_id, role)
)`,
      `CREATE INDEX IF NOT EXISTS mh_circle_members_user_idx
  ON mh_circle_members (user_id, status)`,
      `CREATE TABLE IF NOT EXISTS mh_circle_submissions (
  id text PRIMARY KEY,
  circle_id integer NOT NULL REFERENCES mh_family_circles(id) ON DELETE CASCADE,
  child_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  surah integer NOT NULL CHECK (surah BETWEEN 1 AND 114),
  ayah_from integer NOT NULL CHECK (ayah_from > 0),
  ayah_to integer NOT NULL CHECK (ayah_to >= ayah_from),
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewed')),
  teacher_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
)`,
      `CREATE INDEX IF NOT EXISTS mh_circle_submissions_circle_idx
  ON mh_circle_submissions (circle_id, created_at DESC)`,
      `ALTER TABLE public.mh_circle_members ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.mh_circle_submissions ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.mh_circle_members, public.mh_circle_submissions FROM anon, authenticated`,
    ],
  },
  {
    name: "0021_user_state.sql",
    statements: [
      `CREATE TABLE IF NOT EXISTS user_state (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp DEFAULT now()
)`,
      `CREATE INDEX IF NOT EXISTS user_state_updated_at_idx ON user_state (updated_at DESC)`,
      `ALTER TABLE public.user_state ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.user_state FROM anon, authenticated`,
    ],
  },
  {
    name: "0022_kids_core_native.sql",
    statements: [
      `DO $$
BEGIN
  EXECUTE 'DROP TABLE IF EXISTS daily_missions CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS recently_played CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS favorites CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS child_badges CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS badges CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS points_ledger CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS progress_events CASCADE';
  EXECUTE 'DROP TABLE IF EXISTS child_profiles CASCADE';
END
$$`,
      `CREATE TABLE IF NOT EXISTS child_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (length(nickname) BETWEEN 2 AND 40),
  age_band text NOT NULL CHECK (age_band IN ('4-6','7-9','10-12')),
  avatar_key text,
  created_at timestamptz NOT NULL DEFAULT now()
)`,
      `CREATE INDEX IF NOT EXISTS child_profiles_parent_idx
  ON child_profiles (parent_id)`,
      `CREATE TABLE IF NOT EXISTS progress_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text NOT NULL CHECK (length(activity_key) BETWEEN 1 AND 128),
  kind text NOT NULL CHECK (kind IN ('completed','reviewed','perfect')),
  score int NOT NULL DEFAULT 0 CHECK (score >= 0),
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progress_events_child_activity_uq
    UNIQUE (child_id, world, activity_key, kind)
)`,
      `CREATE INDEX IF NOT EXISTS progress_events_child_world_idx
  ON progress_events (child_id, world)`,
      `CREATE INDEX IF NOT EXISTS progress_events_activity_idx
  ON progress_events (activity_key)`,
      `CREATE TABLE IF NOT EXISTS points_ledger (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  delta int NOT NULL,
  reason text NOT NULL,
  source_event_id bigint REFERENCES progress_events(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS points_ledger_source_uq
  ON points_ledger (source_event_id)
  WHERE source_event_id IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS points_ledger_child_idx
  ON points_ledger (child_id)`,
      `CREATE TABLE IF NOT EXISTS badges (
  key text PRIMARY KEY,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards','any')),
  title_ar text NOT NULL,
  criteria jsonb NOT NULL DEFAULT '{}'::jsonb,
  icon text NOT NULL
)`,
      `CREATE TABLE IF NOT EXISTS child_badges (
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  badge_key text NOT NULL REFERENCES badges(key) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, badge_key)
)`,
      `CREATE INDEX IF NOT EXISTS child_badges_badge_idx
  ON child_badges (badge_key)`,
      `CREATE TABLE IF NOT EXISTS favorites (
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  content_type text NOT NULL,
  content_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, content_type, content_id)
)`,
      `CREATE TABLE IF NOT EXISTS recently_played (
  child_id uuid NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text NOT NULL,
  last_played timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, activity_key)
)`,
      `CREATE INDEX IF NOT EXISTS recently_played_child_idx
  ON recently_played (child_id)`,
      `CREATE TABLE IF NOT EXISTS daily_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  world text NOT NULL CHECK (world IN ('quran','prophets','seerah','games','creative','values','sounds','rewards')),
  activity_key text NOT NULL,
  title_ar text NOT NULL,
  reward_points int NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
)`,
      `ALTER TABLE public.child_profiles ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.progress_events ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.child_badges ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.recently_played ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE public.daily_missions ENABLE ROW LEVEL SECURITY`,
      `REVOKE ALL PRIVILEGES ON TABLE public.child_profiles, public.progress_events, public.points_ledger, public.badges, public.child_badges, public.favorites, public.recently_played, public.daily_missions FROM anon, authenticated`,
    ],
  },
];
let bootstrapPromise: Promise<void> | null = null;

/**
 * Apply the idempotent DDL once per process. Memory mode is a no-op.
 * Rejects with a message naming the failing migration so the API can report
 * the real cause instead of an opaque SQL dump.
 */
export function ensureDatabaseSchema(): Promise<void> {
  if (resolvePersistenceMode() !== "postgres") return Promise.resolve();
  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().catch((error: unknown) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise;
}

async function runBootstrap(): Promise<void> {
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamp NOT NULL DEFAULT now())");

    const appliedRows = await client.query<{ name: string }>(
      "SELECT name FROM schema_migrations",
    );
    const applied = new Set(appliedRows.rows.map((row) => String(row.name)));

    for (const migration of BOOTSTRAP_MIGRATIONS) {
      if (applied.has(migration.name)) continue;

      try {
        await client.query("BEGIN");
        for (const statement of migration.statements) {
          await client.query(statement);
        }
        await client.query(
          "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
          [migration.name],
        );
        await client.query("COMMIT");
        console.log("[schema] applied " + migration.name);
      } catch (error: unknown) {
        await client.query("ROLLBACK").catch(() => undefined);
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error("schema bootstrap failed in " + migration.name + ": " + detail);
      }
    }
  } finally {
    client.release();
  }
}