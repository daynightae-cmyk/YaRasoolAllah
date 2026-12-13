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