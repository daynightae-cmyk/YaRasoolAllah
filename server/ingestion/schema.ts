/**
 * Ingestion Engine Database Schema
 * Defines tables for tracking ingestion runs, sources, items, and content provenance.
 */

import {
  pgTable,
  text,
  serial,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const ingestionStageEnum = pgEnum("ingestion_stage", [
  "SOURCE_DISCOVERY",
  "FETCH",
  "RAW_STAGING",
  "PARSE",
  "NORMALIZE",
  "CLASSIFY",
  "RIGHTS_CHECK",
  "VALIDATE",
  "DEDUPLICATE",
  "DOMAIN_MAPPING",
  "PERSIST_METADATA",
  "UPLOAD_ASSETS",
  "INDEX",
  "REVIEW",
  "PUBLISH",
]);

export const ingestionStatusEnum = pgEnum("ingestion_status", [
  "pending",
  "running",
  "completed",
  "failed",
  "quarantined",
]);

export const rightsStatusEnum = pgEnum("rights_status", [
  "CLEARED",
  "PENDING",
  "DENIED",
  "UNKNOWN",
]);

export const reviewStatusEnum = pgEnum("review_status", [
  "APPROVED",
  "REJECTED",
  "PENDING",
]);

// Ingestion Sources
export const ingestionSources = pgTable("ingestion_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // "web" | "api" | "file" | "repository"
  url: text("url"),
  config: jsonb("config").default({}),
  enabled: boolean("enabled").default(true),
  schedule: text("schedule"), // cron expression
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastRunStatus: ingestionStatusEnum("last_run_status"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// Ingestion Runs
export const ingestionRuns = pgTable("ingestion_runs", {
  id: text("id").primaryKey(),
  sourceId: text("source_id")
    .references(() => ingestionSources.id)
    .notNull(),
  sourceName: text("source_name").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  status: ingestionStatusEnum("status").notNull().default("pending"),
  stage: ingestionStageEnum("stage").notNull().default("SOURCE_DISCOVERY"),
  stats: jsonb("stats").default({}),
  errors: jsonb("errors").default([]),
  metadata: jsonb("metadata").default({}),
}, (table) => [
  index("ingestion_runs_source_idx").on(table.sourceId),
  index("ingestion_runs_status_idx").on(table.status),
  index("ingestion_runs_started_idx").on(table.startedAt),
]);

// Ingestion Items (individual content items processed)
export const ingestionItems = pgTable("ingestion_items", {
  id: text("id").primaryKey(),
  runId: text("run_id")
    .references(() => ingestionRuns.id)
    .notNull(),
  sourceId: text("source_id")
    .references(() => ingestionSources.id)
    .notNull(),
  sourceUrl: text("source_url").notNull(),
  title: text("title").notNull(),
  content: text("content"),
  metadata: jsonb("metadata").default({}),
  checksum: text("checksum").notNull(),
  stage: ingestionStageEnum("stage").notNull().default("SOURCE_DISCOVERY"),
  status: ingestionStatusEnum("status").notNull().default("pending"),
  domainType: text("domain_type"),
  domainId: text("domain_id"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("ingestion_items_run_idx").on(table.runId),
  index("ingestion_items_source_idx").on(table.sourceId),
  index("ingestion_items_checksum_idx").on(table.checksum),
  index("ingestion_items_domain_idx").on(table.domainType, table.domainId),
  uniqueIndex("ingestion_items_run_checksum_idx").on(table.runId, table.checksum),
]);

// Content Provenance (tracks origin and lineage of content)
export const contentProvenance = pgTable("content_provenance", {
  id: serial("id").primaryKey(),
  contentType: text("content_type").notNull(), // "quran_ayah", "hadith_record", "book", "article", etc.
  contentId: text("content_id").notNull(), // ID in the domain table
  sourceId: text("source_id")
    .references(() => ingestionSources.id)
    .notNull(),
  sourceUrl: text("source_url").notNull(),
  sourceTitle: text("source_title"),
  authorPublisher: text("author_publisher"),
  edition: text("edition"),
  language: text("language").default("ar"),
  retrievalTimestamp: timestamp("retrieval_timestamp", { withTimezone: true }).notNull().defaultNow(),
  checksum: text("checksum").notNull(),
  license: text("license"),
  attribution: text("attribution"),
  parserVersion: text("parser_version"),
  schemaVersion: text("schema_version"),
  validationResult: jsonb("validation_result"),
  reviewerId: integer("reviewer_id"), // references users.id
  publicationStatus: text("publication_status").default("pending"), // pending, published, rejected
  publishedAt: timestamp("published_at", { withTimezone: true }),
}, (table) => [
  index("content_provenance_source_idx").on(table.sourceId),
  index("content_provenance_content_idx").on(table.contentType, table.contentId),
  index("content_provenance_checksum_idx").on(table.checksum),
  uniqueIndex("content_provenance_unique_idx").on(table.contentType, table.contentId, table.sourceId),
]);

// Content Rights (separate from provenance for governance)
export const contentRights = pgTable("content_rights", {
  id: serial("id").primaryKey(),
  provenanceId: integer("provenance_id")
    .references(() => contentProvenance.id)
    .notNull(),
  decision: text("decision").notNull(), // "CLEARED", "PENDING", "DENIED"
  licenseName: text("license_name"),
  licenseUrl: text("license_url"),
  termsSnapshotPath: text("terms_snapshot_path"),
  attribution: text("attribution"),
  permissions: jsonb("permissions").default({}),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  reviewNote: text("review_note"),
}, (table) => [
  index("content_rights_provenance_idx").on(table.provenanceId),
  index("content_rights_decision_idx").on(table.decision),
]);

// Ingestion Jobs Queue (for durable queue implementation)
export const ingestionJobs = pgTable("ingestion_jobs", {
  id: serial("id").primaryKey(),
  runId: text("run_id")
    .references(() => ingestionRuns.id),
  sourceId: text("source_id")
    .references(() => ingestionSources.id)
    .notNull(),
  jobType: text("job_type").notNull(), // "discover", "fetch", "parse", "normalize", etc.
  payload: jsonb("payload").notNull(),
  status: ingestionStatusEnum("status").notNull().default("pending"),
  priority: integer("priority").default(0),
  attempts: integer("attempts").default(0),
  maxAttempts: integer("max_attempts").default(3),
  leasedAt: timestamp("leased_at", { withTimezone: true }),
  leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  error: text("error"),
  result: jsonb("result"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("ingestion_jobs_run_idx").on(table.runId),
  index("ingestion_jobs_source_idx").on(table.sourceId),
  index("ingestion_jobs_status_idx").on(table.status),
  index("ingestion_jobs_lease_idx").on(table.leasedAt, table.leaseExpiresAt),
]);

// Media Assets (for binary content: audio, video, images, 3D)
export const mediaAssets = pgTable("media_assets", {
  id: serial("id").primaryKey(),
  provenanceId: integer("provenance_id")
    .references(() => contentProvenance.id),
  bucket: text("bucket").notNull(),
  objectKey: text("object_key").notNull(),
  originalFilename: text("original_filename"),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  checksum: text("checksum").notNull(), // SHA-256
  dimensions: jsonb("dimensions"), // { width, height } for images, { duration } for audio/video
  metadata: jsonb("metadata").default({}),
  rightsStatus: rightsStatusEnum("rights_status").default("UNKNOWN"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
}, (table) => [
  index("media_assets_provenance_idx").on(table.provenanceId),
  index("media_assets_bucket_key_idx").on(table.bucket, table.objectKey),
  index("media_assets_checksum_idx").on(table.checksum),
  uniqueIndex("media_assets_unique_idx").on(table.bucket, table.objectKey),
]);

// Asset Derivatives (transcoded, resized, optimized versions)
export const assetDerivatives = pgTable("asset_derivatives", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id")
    .references(() => mediaAssets.id)
    .notNull(),
  derivativeType: text("derivative_type").notNull(), // "thumbnail", "preview", "optimized", "hls", "dash"
  bucket: text("bucket").notNull(),
  objectKey: text("object_key").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  checksum: text("checksum").notNull(),
  parameters: jsonb("parameters").default({}), // encoding params, dimensions, etc.
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("asset_derivatives_asset_idx").on(table.assetId),
  index("asset_derivatives_type_idx").on(table.derivativeType),
]);

// Insert schemas
export const insertIngestionSourceSchema = createInsertSchema(ingestionSources).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertIngestionRunSchema = createInsertSchema(ingestionRuns).omit({
  startedAt: true,
});

export const insertIngestionItemSchema = createInsertSchema(ingestionItems).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertContentProvenanceSchema = createInsertSchema(contentProvenance).omit({
  id: true,
  retrievalTimestamp: true,
});

export const insertContentRightsSchema = createInsertSchema(contentRights).omit({
  id: true,
  checkedAt: true,
});

export const insertIngestionJobSchema = createInsertSchema(ingestionJobs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMediaAssetSchema = createInsertSchema(mediaAssets).omit({
  id: true,
  uploadedAt: true,
});

export const insertAssetDerivativeSchema = createInsertSchema(assetDerivatives).omit({
  id: true,
  createdAt: true,
});

// Types
export type IngestionSource = typeof ingestionSources.$inferSelect;
export type InsertIngestionSource = z.infer<typeof insertIngestionSourceSchema>;

export type IngestionRun = typeof ingestionRuns.$inferSelect;
export type InsertIngestionRun = z.infer<typeof insertIngestionRunSchema>;

export type IngestionItem = typeof ingestionItems.$inferSelect;
export type InsertIngestionItem = z.infer<typeof insertIngestionItemSchema>;

export type ContentProvenanceRow = typeof contentProvenance.$inferSelect;
export type InsertContentProvenanceRow = z.infer<typeof insertContentProvenanceSchema>;

export type ContentRightsRow = typeof contentRights.$inferSelect;
export type InsertContentRightsRow = z.infer<typeof insertContentRightsSchema>;

export type IngestionJob = typeof ingestionJobs.$inferSelect;
export type InsertIngestionJob = z.infer<typeof insertIngestionJobSchema>;

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type InsertMediaAsset = z.infer<typeof insertMediaAssetSchema>;

export type AssetDerivative = typeof assetDerivatives.$inferSelect;
export type InsertAssetDerivative = z.infer<typeof insertAssetDerivativeSchema>;