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

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  preferredLanguage: text("preferred_language").default("ar"),
  theme: text("theme").default("light"),
  createdAt: timestamp("created_at").defaultNow(),
});

/**
 * External identity links (P0-03): Google `sub`, E.164 phone, or WebAuthn
 * credential id -> local user. Passkey credential material is stored as the
 * `PasskeyCredential` shape from server/auth-identities.ts.
 */
export const authIdentities = pgTable(
  "auth_identities",
  {
    id: serial("id").primaryKey(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    userId: integer("user_id")
      .references(() => users.id)
      .notNull(),
    email: text("email"),
    phone: text("phone"),
    displayName: text("display_name"),
    credential: jsonb("credential"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("auth_identities_provider_account_idx").on(table.provider, table.providerAccountId),
    index("auth_identities_user_idx").on(table.userId),
    index("auth_identities_phone_idx").on(table.phone),
  ],
);

export const progress = pgTable("progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  contentType: text("content_type").notNull(),
  contentId: text("content_id").notNull(),
  lastAccessed: timestamp("last_accessed").defaultNow(),
});

export const userProgress = pgTable("user_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  lastVisitedPage: text("last_visited_page").default("/"),
  completedLessons: jsonb("completed_lessons").default([]),
  currentStreak: integer("current_streak").default(0),
  totalPoints: integer("total_points").default(0),
  bookmarks: jsonb("bookmarks").default([]),
  readingProgress: jsonb("reading_progress").default({}),
  updatedAt: timestamp("updated_at").defaultNow(),
});

/**
 * Account-backed mirror of the client's institution store.
 *
 * The whole personal state blob (theme, language, favorites, notes, journey,
 * reading progress, tasbih, prayer location/settings) is one document so the
 * device-to-device sync is a single read-modify-write and never has to
 * reconstruct a user's library from separate tables. Keyed by user so a sign-in
 * on any device recovers the exact same personal state. RLS stays deny-all
 * (0006 posture): only the authenticated app connection, filtered by user id,
 * ever reads or writes it.
 */
export const userState = pgTable("user_state", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  state: jsonb("state").notNull().default({}),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const prayerTimes = pgTable("prayer_times", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  location: text("location").notNull(),
  latitude: text("latitude").notNull(),
  longitude: text("longitude").notNull(),
  timezone: text("timezone").notNull(),
  notificationsEnabled: boolean("notifications_enabled").default(true),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const bookmarks = pgTable("bookmarks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  contentType: text("content_type").notNull(), // "verse", "hadith", "seerah", "knowledge"
  contentId: text("content_id").notNull(),
  title: text("title").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const islamicContent = pgTable("islamic_content", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // "verse", "hadith", "seerah", "pillar", "knowledge"
  category: text("category").notNull(),
  title: text("title").notNull(),
  content: jsonb("content").notNull(), // Multi-language content
  metadata: jsonb("metadata").default({}),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const chatSessions = pgTable("chat_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  messages: jsonb("messages").default([]),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const books = pgTable("books", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  titleEn: text("title_en"),
  author: text("author").notNull(),
  authorEn: text("author_en"),
  category: text("category").notNull(),
  language: text("language").notNull().default("ar"),
  format: text("format").notNull().default("pdf"),
  pages: integer("pages").default(0),
  description: text("description"),
  descriptionEn: text("description_en"),
  downloadUrl: text("download_url").notNull(),
  coverImage: text("cover_image"),
  tags: jsonb("tags").default([]),
  publishedYear: integer("published_year"),
  size: text("size"),
  isAudioAvailable: boolean("is_audio_available").default(false),
  audioUrl: text("audio_url"),
  rating: text("rating").default("0"),
  downloads: integer("downloads").default(0),
  featured: boolean("featured").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const audioTracks = pgTable("audio_tracks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  titleEn: text("title_en"),
  reciter: text("reciter"),
  reciterEn: text("reciter_en"),
  type: text("type").notNull(), // "quran", "hadith", "seerah", "lecture"
  language: text("language").notNull().default("ar"),
  totalDuration: text("total_duration"),
  totalTracks: integer("total_tracks").default(1),
  description: text("description"),
  downloadUrl: text("download_url").notNull(),
  coverImage: text("cover_image"),
  quality: text("quality").default("128kbps"),
  size: text("size"),
  featured: boolean("featured").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const readingProgress = pgTable("reading_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  bookId: integer("book_id")
    .references(() => books.id)
    .notNull(),
  currentPage: integer("current_page").default(1),
  totalPages: integer("total_pages").default(0),
  readingTime: integer("reading_time").default(0), // in seconds
  bookmarks: jsonb("bookmarks").default([]),
  notes: jsonb("notes").default([]),
  lastReadAt: timestamp("last_read_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Source governance is intentionally separate from content tables. A work,
// digital artifact and provider endpoint can have different rights decisions.
export const sourceRegistryEntries = pgTable("source_registry", {
  sourceId: text("source_id").primaryKey(),
  title: text("title").notNull(),
  provider: text("provider").notNull(),
  kind: text("kind").notNull(),
  canonicalUrl: text("canonical_url"),
  version: text("version"),
  artifactSha256: text("artifact_sha256"),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  editorialStatus: text("editorial_status").notNull(),
  notes: text("notes").notNull(),
});

export const rightsLedgerEntries = pgTable("rights_ledger", {
  rightsId: text("rights_id").primaryKey(),
  sourceId: text("source_id")
    .references(() => sourceRegistryEntries.sourceId)
    .notNull(),
  decision: text("decision").notNull(),
  licenseName: text("license_name"),
  licenseUrl: text("license_url"),
  termsSnapshotPath: text("terms_snapshot_path"),
  attribution: text("attribution"),
  permissions: jsonb("permissions").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  reviewNote: text("review_note").notNull(),
});

export const providerResourceRegistryEntries = pgTable(
  "provider_resource_registry",
  {
    resourceId: text("resource_id").primaryKey(),
    sourceId: text("source_id")
      .references(() => sourceRegistryEntries.sourceId)
      .notNull(),
    rightsId: text("rights_id")
      .references(() => rightsLedgerEntries.rightsId)
      .notNull(),
    provider: text("provider").notNull(),
    resourceType: text("resource_type").notNull(),
    integrationMode: text("integration_mode").notNull(),
    endpoint: text("endpoint"),
    acquisitionStatus: text("acquisition_status").notNull(),
    credentialsRequired: boolean("credentials_required").notNull().default(false),
    credentialsConfigured: boolean("credentials_configured").notNull().default(false),
    allowedUsages: jsonb("allowed_usages").notNull().default([]),
    productionReady: boolean("production_ready").notNull().default(false),
  },
);

// Schema validation
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertProgressSchema = createInsertSchema(progress).omit({
  id: true,
  lastAccessed: true,
});

export const insertUserProgressSchema = createInsertSchema(userProgress).omit({
  id: true,
  updatedAt: true,
});

export const insertPrayerTimesSchema = createInsertSchema(prayerTimes).omit({
  id: true,
  updatedAt: true,
});

export const insertBookmarkSchema = createInsertSchema(bookmarks).omit({
  id: true,
  createdAt: true,
});

export const insertIslamicContentSchema = createInsertSchema(
  islamicContent,
).omit({
  id: true,
  createdAt: true,
});

export const insertChatSessionSchema = createInsertSchema(chatSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBookSchema = createInsertSchema(books).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAudioTrackSchema = createInsertSchema(audioTracks).omit({
  id: true,
  createdAt: true,
});

export const insertReadingProgressSchema = createInsertSchema(
  readingProgress,
).omit({
  id: true,
  lastReadAt: true,
  completedAt: true,
});

export const insertSourceRegistryEntrySchema = createInsertSchema(sourceRegistryEntries);
export const insertRightsLedgerEntrySchema = createInsertSchema(rightsLedgerEntries);
export const insertProviderResourceRegistryEntrySchema = createInsertSchema(
  providerResourceRegistryEntries,
);

/* ------------------------------------------------------------------ */
/*  Quran tables                                                      */
/* ------------------------------------------------------------------ */
export const quranSurahs = pgTable("quran_surahs", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  revelationType: text("revelation_type").notNull(), // "meccan" | "medinan"
  ayahCount: integer("ayah_count").notNull(),
  source: text("source").notNull().default("tanzil"),
  sourceUrl: text("source_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const quranAyahs = pgTable("quran_ayahs", {
  id: serial("id").primaryKey(),
  surahNumber: integer("surah_number").notNull().references(() => quranSurahs.number),
  ayahNumber: integer("ayah_number").notNull(),
  textAr: text("text_ar").notNull(),
  translationEn: text("translation_en"),
  transliteration: text("transliteration"),
  source: text("source").notNull().default("tanzil"),
  createdAt: timestamp("created_at").defaultNow(),
});

/* ------------------------------------------------------------------ */
/*  Hadith tables                                                     */
/* ------------------------------------------------------------------ */
export const hadithCollections = pgTable("hadith_collections", {
  id: text("id").primaryKey(), // "bukhari", "muslim", ...
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  compiler: text("compiler").notNull(),
  totalHadithCount: integer("total_hadith_count").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  isAvailable: boolean("is_available").notNull().default(false),
  source: text("source").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const hadithRecords = pgTable("hadith_records", {
  id: serial("id").primaryKey(),
  collectionId: text("collection_id").notNull().references(() => hadithCollections.id),
  bookNumber: integer("book_number").notNull(),
  bookNameAr: text("book_name_ar").notNull(),
  chapterNameAr: text("chapter_name_ar").notNull(),
  hadithNumber: integer("hadith_number").notNull(),
  narratorAr: text("narrator_ar").notNull(),
  textAr: text("text_ar").notNull(),
  textEn: text("text_en"),
  gradeAr: text("grade_ar").notNull(),
  gradeEn: text("grade_en"),
  gradeSource: text("grade_source").notNull(),
  gradeAssessor: text("grade_assessor"),
  editorialReviewStatus: text("editorial_review_status").notNull().default("pending_review"),
  contentAvailability: text("content_availability").notNull().default("development_sample"),
  provenance: text("provenance").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

/* ------------------------------------------------------------------ */
/*  Knowledge entries & reviews                                       */
/* ------------------------------------------------------------------ */
export const knowledgeEntries = pgTable("knowledge_entries", {
  id: serial("id").primaryKey(),
  /**
   * Stable key of the entry inside the verified content registry
   * (e.g. "pillar-1"). The serial id is an internal row number; the
   * content key is what links a database row to the published entry.
   */
  contentKey: text("content_key"),
  category: text("category").notNull(),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  contentAr: text("content_ar").notNull(),
  contentEn: text("content_en"),
  summaryAr: text("summary_ar").notNull(),
  summaryEn: text("summary_en"),
  source: text("source").notNull(),
  sourceUrl: text("source_url"),
  reviewStatus: text("review_status").notNull().default("pending_review"),
  reviewNote: text("review_note"),
  tags: jsonb("tags").default([]),
  difficulty: text("difficulty").notNull().default("beginner"),
  readTimeMinutes: integer("read_time_minutes").notNull().default(0),
  relatedIds: jsonb("related_ids").default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

export const contentReviews = pgTable("content_reviews", {
  id: serial("id").primaryKey(),
  contentType: text("content_type").notNull(), // "quran" | "hadith" | "knowledge"
  contentId: text("content_id").notNull(),
  reviewerId: integer("reviewer_id").references(() => users.id),
  decision: text("decision").notNull(), // "approved" | "rejected" | "pending"
  decisionNote: text("decision_note"),
  reviewedAt: timestamp("reviewed_at").defaultNow(),
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Progress = typeof progress.$inferSelect;
export type InsertProgress = z.infer<typeof insertProgressSchema>;

export type UserProgress = typeof userProgress.$inferSelect;
export type InsertUserProgress = z.infer<typeof insertUserProgressSchema>;

export type UserState = typeof userState.$inferSelect;

export type PrayerTimes = typeof prayerTimes.$inferSelect;
export type InsertPrayerTimes = z.infer<typeof insertPrayerTimesSchema>;

export type Bookmark = typeof bookmarks.$inferSelect;
export type InsertBookmark = z.infer<typeof insertBookmarkSchema>;

export type IslamicContent = typeof islamicContent.$inferSelect;
export type InsertIslamicContent = z.infer<typeof insertIslamicContentSchema>;

export type ChatSession = typeof chatSessions.$inferSelect;
export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;

export type Book = typeof books.$inferSelect;
export type InsertBook = z.infer<typeof insertBookSchema>;

export type AudioTrack = typeof audioTracks.$inferSelect;
export type InsertAudioTrack = z.infer<typeof insertAudioTrackSchema>;

export type ReadingProgress = typeof readingProgress.$inferSelect;
export type InsertReadingProgress = z.infer<typeof insertReadingProgressSchema>;

export type SourceRegistryRow = typeof sourceRegistryEntries.$inferSelect;
export type InsertSourceRegistryRow = z.infer<typeof insertSourceRegistryEntrySchema>;

export type RightsLedgerRow = typeof rightsLedgerEntries.$inferSelect;
export type InsertRightsLedgerRow = z.infer<typeof insertRightsLedgerEntrySchema>;

export type ProviderResourceRegistryRow =
  typeof providerResourceRegistryEntries.$inferSelect;
export type InsertProviderResourceRegistryRow = z.infer<
  typeof insertProviderResourceRegistryEntrySchema
>;

export type QuranSurah = typeof quranSurahs.$inferSelect;
export type InsertQuranSurah = z.infer<typeof insertQuranSurahSchema>;
export type QuranAyah = typeof quranAyahs.$inferSelect;
export type InsertQuranAyah = z.infer<typeof insertQuranAyahSchema>;

export type HadithCollection = typeof hadithCollections.$inferSelect;
export type InsertHadithCollection = z.infer<typeof insertHadithCollectionSchema>;
export type HadithRecord = typeof hadithRecords.$inferSelect;
export type InsertHadithRecord = z.infer<typeof insertHadithRecordSchema>;

export type KnowledgeEntry = typeof knowledgeEntries.$inferSelect;
export type InsertKnowledgeEntry = z.infer<typeof insertKnowledgeEntrySchema>;
export type ContentReview = typeof contentReviews.$inferSelect;
export type InsertContentReview = z.infer<typeof insertContentReviewSchema>;

/* ------------------------------------------------------------------ */
/*  Insert schemas for new tables                                     */
/* ------------------------------------------------------------------ */
export const insertQuranSurahSchema = createInsertSchema(quranSurahs).omit({
  id: true,
  createdAt: true,
});
export const insertQuranAyahSchema = createInsertSchema(quranAyahs).omit({
  id: true,
  createdAt: true,
});

export const insertHadithCollectionSchema = createInsertSchema(hadithCollections).omit({
  createdAt: true,
});
export const insertHadithRecordSchema = createInsertSchema(hadithRecords).omit({
  id: true,
  createdAt: true,
});

export const insertKnowledgeEntrySchema = createInsertSchema(knowledgeEntries).omit({
  id: true,
  createdAt: true,
});
export const insertContentReviewSchema = createInsertSchema(contentReviews).omit({
  id: true,
  reviewedAt: true,
});

/* ------------------------------------------------------------------ */
/*  Ingestion Engine tables                                           */
/* ------------------------------------------------------------------ */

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

export const ingestionSources = pgTable("ingestion_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  url: text("url"),
  config: jsonb("config").default({}),
  enabled: boolean("enabled").default(true),
  schedule: text("schedule"),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastRunStatus: ingestionStatusEnum("last_run_status"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const ingestionRuns = pgTable("ingestion_runs", {
  id: text("id").primaryKey(),
  sourceId: text("source_id").references(() => ingestionSources.id).notNull(),
  sourceName: text("source_name").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  status: ingestionStatusEnum("status").default("pending"),
  stage: ingestionStageEnum("stage").default("SOURCE_DISCOVERY"),
  stats: jsonb("stats").default({}),
  errors: jsonb("errors").default([]),
  metadata: jsonb("metadata").default({}),
}, (table) => [
  index("ingestion_runs_source_idx").on(table.sourceId),
  index("ingestion_runs_status_idx").on(table.status),
  index("ingestion_runs_started_idx").on(table.startedAt),
]);

export const ingestionItems = pgTable("ingestion_items", {
  id: text("id").primaryKey(),
  runId: text("run_id").references(() => ingestionRuns.id).notNull(),
  sourceId: text("source_id").references(() => ingestionSources.id).notNull(),
  sourceUrl: text("source_url").notNull(),
  title: text("title").notNull(),
  content: text("content"),
  metadata: jsonb("metadata").default({}),
  checksum: text("checksum").notNull(),
  stage: ingestionStageEnum("stage").default("SOURCE_DISCOVERY"),
  status: ingestionStatusEnum("status").default("pending"),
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

export const contentProvenance = pgTable("content_provenance", {
  id: serial("id").primaryKey(),
  contentType: text("content_type").notNull(),
  contentId: text("content_id").notNull(),
  sourceId: text("source_id").references(() => ingestionSources.id).notNull(),
  sourceUrl: text("source_url").notNull(),
  sourceTitle: text("source_title"),
  authorPublisher: text("author_publisher"),
  edition: text("edition"),
  language: text("language").default("ar"),
  retrievalTimestamp: timestamp("retrieval_timestamp", { withTimezone: true }).defaultNow(),
  checksum: text("checksum").notNull(),
  license: text("license"),
  attribution: text("attribution"),
  parserVersion: text("parser_version"),
  schemaVersion: text("schema_version"),
  validationResult: jsonb("validation_result"),
  reviewerId: integer("reviewer_id").references(() => users.id),
  publicationStatus: text("publication_status").default("pending"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
}, (table) => [
  index("content_provenance_source_idx").on(table.sourceId),
  index("content_provenance_content_idx").on(table.contentType, table.contentId),
  index("content_provenance_checksum_idx").on(table.checksum),
  uniqueIndex("content_provenance_unique_idx").on(table.contentType, table.contentId, table.sourceId),
]);

export const contentRights = pgTable("content_rights", {
  id: serial("id").primaryKey(),
  provenanceId: integer("provenance_id").references(() => contentProvenance.id).notNull(),
  decision: text("decision").notNull(),
  licenseName: text("license_name"),
  licenseUrl: text("license_url"),
  termsSnapshotPath: text("terms_snapshot_path"),
  attribution: text("attribution"),
  permissions: jsonb("permissions").default({}),
  checkedAt: timestamp("checked_at", { withTimezone: true }).defaultNow(),
  reviewNote: text("review_note"),
}, (table) => [
  index("content_rights_provenance_idx").on(table.provenanceId),
  index("content_rights_decision_idx").on(table.decision),
]);

export const ingestionJobs = pgTable("ingestion_jobs", {
  id: serial("id").primaryKey(),
  runId: text("run_id").references(() => ingestionRuns.id),
  sourceId: text("source_id").references(() => ingestionSources.id).notNull(),
  jobType: text("job_type").notNull(),
  payload: jsonb("payload").notNull(),
  status: ingestionStatusEnum("status").default("pending"),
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

export const mediaAssets = pgTable("media_assets", {
  id: serial("id").primaryKey(),
  provenanceId: integer("provenance_id").references(() => contentProvenance.id),
  bucket: text("bucket").notNull(),
  objectKey: text("object_key").notNull(),
  originalFilename: text("original_filename"),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  checksum: text("checksum").notNull(),
  dimensions: jsonb("dimensions"),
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

export const assetDerivatives = pgTable("asset_derivatives", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id").references(() => mediaAssets.id).notNull(),
  derivativeType: text("derivative_type").notNull(),
  bucket: text("bucket").notNull(),
  objectKey: text("object_key").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  checksum: text("checksum").notNull(),
  parameters: jsonb("parameters").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("asset_derivatives_asset_idx").on(table.assetId),
  index("asset_derivatives_type_idx").on(table.derivativeType),
]);

// Insert schemas for ingestion tables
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

// Types for ingestion tables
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
