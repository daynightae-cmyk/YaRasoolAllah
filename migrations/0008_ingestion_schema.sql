-- Ingestion Engine Schema (P0-08)
--
-- Core tables for the content ingestion pipeline:
-- - ingestion_sources: registered content sources
-- - ingestion_runs: execution runs of the pipeline
-- - ingestion_items: individual content items processed
-- - content_provenance: origin tracking for published content
-- - content_rights: rights/licensing decisions
-- - ingestion_jobs: durable job queue for async processing
-- - media_assets: binary media storage metadata
-- - asset_derivatives: transcoded/derived media assets
--
-- All tables follow the existing RLS pattern (enabled, no policies for owner access)

-- Ingestion Sources
CREATE TABLE IF NOT EXISTS ingestion_sources (
  id text PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL, -- "web" | "api" | "file" | "repository"
  url text,
  config jsonb DEFAULT '{}',
  enabled boolean DEFAULT true,
  schedule text, -- cron expression
  last_run_at timestamp with time zone,
  last_run_status text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ingestion_sources_enabled_idx ON ingestion_sources (enabled);

ALTER TABLE public.ingestion_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.ingestion_sources FROM anon, authenticated;

-- Ingestion Runs
CREATE TABLE IF NOT EXISTS ingestion_runs (
  id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES ingestion_sources(id) ON DELETE CASCADE,
  source_name text NOT NULL,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  status text NOT NULL DEFAULT 'pending', -- pending, running, completed, failed, quarantined
  stage text NOT NULL DEFAULT 'SOURCE_DISCOVERY',
  stats jsonb DEFAULT '{}',
  errors jsonb DEFAULT '[]',
  metadata jsonb DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS ingestion_runs_source_idx ON ingestion_runs (source_id);
CREATE INDEX IF NOT EXISTS ingestion_runs_status_idx ON ingestion_runs (status);
CREATE INDEX IF NOT EXISTS ingestion_runs_started_idx ON ingestion_runs (started_at);

ALTER TABLE public.ingestion_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.ingestion_runs FROM anon, authenticated;

-- Ingestion Items
CREATE TABLE IF NOT EXISTS ingestion_items (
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
);

CREATE INDEX IF NOT EXISTS ingestion_items_run_idx ON ingestion_items (run_id);
CREATE INDEX IF NOT EXISTS ingestion_items_source_idx ON ingestion_items (source_id);
CREATE INDEX IF NOT EXISTS ingestion_items_checksum_idx ON ingestion_items (checksum);
CREATE INDEX IF NOT EXISTS ingestion_items_domain_idx ON ingestion_items (domain_type, domain_id);
CREATE UNIQUE INDEX IF NOT EXISTS ingestion_items_run_checksum_idx ON ingestion_items (run_id, checksum);

ALTER TABLE public.ingestion_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.ingestion_items FROM anon, authenticated;

-- Content Provenance
CREATE TABLE IF NOT EXISTS content_provenance (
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
);

CREATE INDEX IF NOT EXISTS content_provenance_source_idx ON content_provenance (source_id);
CREATE INDEX IF NOT EXISTS content_provenance_content_idx ON content_provenance (content_type, content_id);
CREATE INDEX IF NOT EXISTS content_provenance_checksum_idx ON content_provenance (checksum);
CREATE UNIQUE INDEX IF NOT EXISTS content_provenance_unique_idx ON content_provenance (content_type, content_id, source_id);

ALTER TABLE public.content_provenance ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.content_provenance FROM anon, authenticated;

-- Content Rights
CREATE TABLE IF NOT EXISTS content_rights (
  id serial PRIMARY KEY,
  provenance_id integer NOT NULL REFERENCES content_provenance(id) ON DELETE CASCADE,
  decision text NOT NULL, -- CLEARED, PENDING, DENIED
  license_name text,
  license_url text,
  terms_snapshot_path text,
  attribution text,
  permissions jsonb DEFAULT '{}',
  checked_at timestamp with time zone DEFAULT now(),
  review_note text
);

CREATE INDEX IF NOT EXISTS content_rights_provenance_idx ON content_rights (provenance_id);
CREATE INDEX IF NOT EXISTS content_rights_decision_idx ON content_rights (decision);

ALTER TABLE public.content_rights ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.content_rights FROM anon, authenticated;

-- Ingestion Jobs Queue
CREATE TABLE IF NOT EXISTS ingestion_jobs (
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
);

CREATE INDEX IF NOT EXISTS ingestion_jobs_run_idx ON ingestion_jobs (run_id);
CREATE INDEX IF NOT EXISTS ingestion_jobs_source_idx ON ingestion_jobs (source_id);
CREATE INDEX IF NOT EXISTS ingestion_jobs_status_idx ON ingestion_jobs (status);
CREATE INDEX IF NOT EXISTS ingestion_jobs_lease_idx ON ingestion_jobs (leased_at, lease_expires_at);

ALTER TABLE public.ingestion_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.ingestion_jobs FROM anon, authenticated;

-- Media Assets
CREATE TABLE IF NOT EXISTS media_assets (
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
);

CREATE INDEX IF NOT EXISTS media_assets_provenance_idx ON media_assets (provenance_id);
CREATE INDEX IF NOT EXISTS media_assets_bucket_key_idx ON media_assets (bucket, object_key);
CREATE INDEX IF NOT EXISTS media_assets_checksum_idx ON media_assets (checksum);
CREATE UNIQUE INDEX IF NOT EXISTS media_assets_unique_idx ON media_assets (bucket, object_key);

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.media_assets FROM anon, authenticated;

-- Asset Derivatives
CREATE TABLE IF NOT EXISTS asset_derivatives (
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
);

CREATE INDEX IF NOT EXISTS asset_derivatives_asset_idx ON asset_derivatives (asset_id);
CREATE INDEX IF NOT EXISTS asset_derivatives_type_idx ON asset_derivatives (derivative_type);

ALTER TABLE public.asset_derivatives ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.asset_derivatives FROM anon, authenticated;