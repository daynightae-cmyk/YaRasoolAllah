-- Row Level Security lockdown, reproducible from the repository.
--
-- The application connects as the table owner (postgres). PostgreSQL owners
-- bypass RLS unless FORCE ROW LEVEL SECURITY is set, so the server keeps full
-- access. The PostgREST roles anon/authenticated must not read or write
-- identity or application state.
--
-- This migration deliberately creates no permissive policies. The product does
-- not use PostgREST or Supabase Auth, so a policy would only widen exposure.
-- Enabling RLS with zero policies is an explicit deny-all posture that a new
-- environment inherits from migrations instead of manual dashboard changes.

-- Supabase provisions these roles; a plain PostgreSQL used for verification
-- does not. Create them only when missing so the lockdown is reproducible.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END
$$;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prayer_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quran_surahs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quran_ayahs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hadith_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hadith_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;

-- Identity and personal state: no anon/authenticated reads or writes.
REVOKE ALL PRIVILEGES ON TABLE
  public.users,
  public.progress,
  public.bookmarks,
  public.prayer_times,
  public.content_reviews,
  public.schema_migrations
FROM anon, authenticated;

-- Public content keeps its existing SELECT grant so the deny-all RLS posture
-- still governs reads, but every write privilege is removed.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.quran_surahs,
  public.quran_ayahs,
  public.hadith_collections,
  public.hadith_records,
  public.knowledge_entries
FROM anon, authenticated;

REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
