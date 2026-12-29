import { and, eq, ilike, or, sql } from "drizzle-orm";
import {
  users,
  progress,
  bookmarks,
  prayerTimes,
  userState,
  quranSurahs,
  quranAyahs,
  hadithCollections,
  hadithRecords,
  knowledgeEntries,
  contentReviews,
  type User,
  type InsertUser,
  type Progress,
  type InsertProgress,
  type Bookmark,
  type InsertBookmark,
  type PrayerTimes,
  type InsertPrayerTimes,
  type QuranSurah,
  type InsertQuranSurah,
  type QuranAyah,
  type InsertQuranAyah,
  type HadithCollection,
  type InsertHadithCollection,
  type HadithRecord,
  type InsertHadithRecord,
  type KnowledgeEntry,
  type InsertKnowledgeEntry,
  type ContentReview,
  type InsertContentReview,
  type UserState,
} from "../shared/schema.js";
import { getDb } from "./db.js";
import { resolvePersistenceMode } from "./env.js";
import type {
  ApprovedAudioLibrary,
  ApprovedAudioSource,
} from "../shared/audio-library.js";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<InsertUser>): Promise<User | undefined>;

  getUserProgress(userId: number): Promise<Progress[]>;
  getProgress(
    userId: number,
    contentType: string,
    contentId: string,
  ): Promise<Progress | undefined>;
  createProgress(progress: InsertProgress): Promise<Progress>;
  updateProgress(
    id: number,
    updates: Partial<InsertProgress>,
  ): Promise<Progress | undefined>;

  getUserBookmarks(userId: number): Promise<Bookmark[]>;
  createBookmark(bookmark: InsertBookmark): Promise<Bookmark>;
  deleteBookmark(id: number, userId: number): Promise<boolean>;

  getUserState(userId: number): Promise<UserState | undefined>;
  saveUserState(userId: number, state: Record<string, unknown>): Promise<UserState>;

  getPrayerSettings(userId: number): Promise<PrayerTimes | undefined>;
  createPrayerSettings(settings: InsertPrayerTimes): Promise<PrayerTimes>;
  updatePrayerSettings(
    userId: number,
    updates: Partial<InsertPrayerTimes>,
  ): Promise<PrayerTimes | undefined>;

  /* ---- Quran ---- */
  getAllSurahs(): Promise<QuranSurah[]>;
  getSurahByNumber(number: number): Promise<QuranSurah | undefined>;
  getAyahsBySurah(surahNumber: number): Promise<QuranAyah[]>;
  getAllQuranAyahs(): Promise<QuranAyah[]>;

  /* ---- Hadith ---- */
  getAllHadithCollections(): Promise<HadithCollection[]>;
  getHadithCollectionById(id: string): Promise<HadithCollection | undefined>;
  getHadithRecordsByCollection(
    collectionId: string,
  ): Promise<HadithRecord[]>;
  searchHadith(query: string): Promise<HadithRecord[]>;

  /* ---- Knowledge ---- */
  getAllKnowledgeEntries(): Promise<KnowledgeEntry[]>;
  getKnowledgeEntryById(id: number): Promise<KnowledgeEntry | undefined>;
  getKnowledgeEntriesByCategory(category: string): Promise<KnowledgeEntry[]>;

  /* ---- Reviews ---- */
  getContentReviews(
    contentType: string,
    contentId: string,
  ): Promise<ContentReview[]>;
  createContentReview(review: InsertContentReview): Promise<ContentReview>;

  /* ---- Seeding (idempotent upserts) ---- */
  seedQuranSurahs(rows: InsertQuranSurah[]): Promise<number>;
  seedQuranAyahs(rows: InsertQuranAyah[]): Promise<number>;
  countQuranAyahs(): Promise<number>;
  seedHadithCollections(rows: InsertHadithCollection[]): Promise<number>;
  seedHadithRecords(rows: InsertHadithRecord[]): Promise<number>;
  seedKnowledgeEntries(rows: InsertKnowledgeEntry[]): Promise<number>;

  /* ---- Mihrab audio library (B11) — approved sources only ---- */
  getApprovedAudioLibrary(): Promise<ApprovedAudioLibrary>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private progress: Map<number, Progress>;
  private bookmarks: Map<number, Bookmark>;
  private prayerSettings: Map<number, PrayerTimes>;
  private userState: Map<number, UserState>;
  private quranSurahs: Map<number, QuranSurah>;
  private quranAyahs: Map<number, QuranAyah>;
  private hadithCollections: Map<string, HadithCollection>;
  private hadithRecords: Map<string, HadithRecord>;
  private knowledgeEntries: Map<number, KnowledgeEntry>;
  /** Registry key -> row id, so re-seeding updates instead of duplicating. */
  private knowledgeKeyToId: Map<string, number>;
  private contentReviews: Map<number, ContentReview>;
  private currentUserId: number;
  private currentProgressId: number;
  private currentBookmarkId: number;
  private currentPrayerSettingsId: number;
  private currentSurahId: number;
  private currentAyahId: number;
  private currentHadithCollectionId: number;
  private currentHadithRecordId: number;
  private currentKnowledgeId: number;
  private currentReviewId: number;

  constructor() {
    this.users = new Map();
    this.progress = new Map();
    this.bookmarks = new Map();
    this.prayerSettings = new Map();
    this.userState = new Map();
    this.quranSurahs = new Map();
    this.quranAyahs = new Map();
    this.hadithCollections = new Map();
    this.hadithRecords = new Map();
    this.knowledgeEntries = new Map();
    this.knowledgeKeyToId = new Map();
    this.contentReviews = new Map();
    this.currentUserId = 1;
    this.currentProgressId = 1;
    this.currentBookmarkId = 1;
    this.currentPrayerSettingsId = 1;
    this.currentSurahId = 1;
    this.currentAyahId = 1;
    this.currentHadithCollectionId = 1;
    this.currentHadithRecordId = 1;
    this.currentKnowledgeId = 1;
    this.currentReviewId = 1;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find((user) => user.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find((user) => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = {
      ...insertUser,
      id,
      preferredLanguage: insertUser.preferredLanguage ?? null,
      theme: insertUser.theme ?? null,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: number, updates: Partial<InsertUser>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;

    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getUserProgress(userId: number): Promise<Progress[]> {
    return Array.from(this.progress.values()).filter((item) => item.userId === userId);
  }

  async getProgress(
    userId: number,
    contentType: string,
    contentId: string,
  ): Promise<Progress | undefined> {
    return Array.from(this.progress.values()).find(
      (item) => item.userId === userId && item.contentType === contentType && item.contentId === contentId,
    );
  }

  async createProgress(insertProgress: InsertProgress): Promise<Progress> {
    const id = this.currentProgressId++;
    const progressItem: Progress = {
      ...insertProgress,
      id,
      lastAccessed: new Date(),
    };
    this.progress.set(id, progressItem);
    return progressItem;
  }

  async updateProgress(
    id: number,
    updates: Partial<InsertProgress>,
  ): Promise<Progress | undefined> {
    const progressItem = this.progress.get(id);
    if (!progressItem) return undefined;

    const updatedProgress = {
      ...progressItem,
      ...updates,
      lastAccessed: new Date(),
    };
    this.progress.set(id, updatedProgress);
    return updatedProgress;
  }

  async getUserBookmarks(userId: number): Promise<Bookmark[]> {
    return Array.from(this.bookmarks.values()).filter((item) => item.userId === userId);
  }

  async createBookmark(insertBookmark: InsertBookmark): Promise<Bookmark> {
    const id = this.currentBookmarkId++;
    const bookmark: Bookmark = {
      ...insertBookmark,
      id,
      notes: insertBookmark.notes ?? null,
      createdAt: new Date(),
    };
    this.bookmarks.set(id, bookmark);
    return bookmark;
  }

  async deleteBookmark(id: number, userId: number): Promise<boolean> {
    const bookmark = this.bookmarks.get(id);
    if (!bookmark || bookmark.userId !== userId) return false;
    return this.bookmarks.delete(id);
  }

  async getUserState(userId: number): Promise<UserState | undefined> {
    return this.userState.get(userId);
  }

  async saveUserState(userId: number, state: Record<string, unknown>): Promise<UserState> {
    const row: UserState = { userId, state, updatedAt: new Date() };
    this.userState.set(userId, row);
    return row;
  }

  async getPrayerSettings(userId: number): Promise<PrayerTimes | undefined> {
    return Array.from(this.prayerSettings.values()).find((item) => item.userId === userId);
  }

  async createPrayerSettings(insertSettings: InsertPrayerTimes): Promise<PrayerTimes> {
    const id = this.currentPrayerSettingsId++;
    const settings: PrayerTimes = {
      ...insertSettings,
      id,
      notificationsEnabled: insertSettings.notificationsEnabled ?? true,
      updatedAt: new Date(),
    };
    this.prayerSettings.set(id, settings);
    return settings;
  }

  async updatePrayerSettings(
    userId: number,
    updates: Partial<InsertPrayerTimes>,
  ): Promise<PrayerTimes | undefined> {
    const settings = Array.from(this.prayerSettings.values()).find((item) => item.userId === userId);
    if (!settings) return undefined;

    const updatedSettings = { ...settings, ...updates, updatedAt: new Date() };
    this.prayerSettings.set(settings.id, updatedSettings);
    return updatedSettings;
  }

  /* ---- Quran ---- */
  async getAllSurahs(): Promise<QuranSurah[]> {
    return Array.from(this.quranSurahs.values()).sort(
      (a, b) => a.number - b.number,
    );
  }

  async getSurahByNumber(number: number): Promise<QuranSurah | undefined> {
    return this.quranSurahs.get(number);
  }

  async getAyahsBySurah(surahNumber: number): Promise<QuranAyah[]> {
    return Array.from(this.quranAyahs.values())
      .filter((a) => a.surahNumber === surahNumber)
      .sort((a, b) => a.ayahNumber - b.ayahNumber);
  }

  async getAllQuranAyahs(): Promise<QuranAyah[]> {
    return Array.from(this.quranAyahs.values()).sort(
      (a, b) => a.surahNumber - b.surahNumber || a.ayahNumber - b.ayahNumber,
    );
  }

  /* ---- Hadith ---- */
  async getAllHadithCollections(): Promise<HadithCollection[]> {
    return Array.from(this.hadithCollections.values());
  }

  async getHadithCollectionById(
    id: string,
  ): Promise<HadithCollection | undefined> {
    return this.hadithCollections.get(id);
  }

  async getHadithRecordsByCollection(
    collectionId: string,
  ): Promise<HadithRecord[]> {
    return Array.from(this.hadithRecords.values())
      .filter((r) => r.collectionId === collectionId)
      .sort((a, b) => a.hadithNumber - b.hadithNumber);
  }

  async searchHadith(query: string): Promise<HadithRecord[]> {
    const q = query.toLowerCase();
    return Array.from(this.hadithRecords.values()).filter(
      (r) =>
        r.textAr.toLowerCase().includes(q) ||
        r.narratorAr.toLowerCase().includes(q) ||
        r.bookNameAr.toLowerCase().includes(q) ||
        r.chapterNameAr.toLowerCase().includes(q),
    );
  }

  /* ---- Knowledge ---- */
  async getAllKnowledgeEntries(): Promise<KnowledgeEntry[]> {
    return Array.from(this.knowledgeEntries.values()).sort(
      (a, b) => a.id - b.id,
    );
  }

  async getKnowledgeEntryById(
    id: number,
  ): Promise<KnowledgeEntry | undefined> {
    return this.knowledgeEntries.get(id);
  }

  async getKnowledgeEntriesByCategory(
    category: string,
  ): Promise<KnowledgeEntry[]> {
    return Array.from(this.knowledgeEntries.values())
      .filter((e) => e.category === category)
      .sort((a, b) => a.id - b.id);
  }

  /* ---- Reviews ---- */
  async getContentReviews(
    contentType: string,
    contentId: string,
  ): Promise<ContentReview[]> {
    return Array.from(this.contentReviews.values()).filter(
      (r) => r.contentType === contentType && r.contentId === contentId,
    );
  }

  async createContentReview(
    review: InsertContentReview,
  ): Promise<ContentReview> {
    const id = this.currentReviewId++;
    const entry: ContentReview = {
      ...review,
      id,
      reviewerId: review.reviewerId ?? null,
      decisionNote: review.decisionNote ?? null,
      reviewedAt: new Date(),
    };
    this.contentReviews.set(id, entry);
    return entry;
  }

  /* ---- Mihrab audio library (B11) ---- */
  // Memory mode carries no rights evidence, so the approved library is
  // honestly empty: unapproved sources must never be surfaced here.
  async getApprovedAudioLibrary(): Promise<ApprovedAudioLibrary> {
    return [];
  }

  /* ---- Seeding (idempotent) ---- */
  async seedQuranSurahs(rows: InsertQuranSurah[]): Promise<number> {
    let written = 0;
    for (const row of rows) {
      const existing = this.quranSurahs.get(row.number);
      if (existing) {
        this.quranSurahs.set(row.number, { ...existing, ...row, id: existing.id });
        continue;
      }
      const id = this.currentSurahId++;
      this.quranSurahs.set(row.number, {
        ...row,
        id,
        sourceUrl: row.sourceUrl ?? null,
        createdAt: new Date(),
      } as QuranSurah);
      written += 1;
    }
    return written;
  }

  async seedQuranAyahs(rows: InsertQuranAyah[]): Promise<number> {
    let written = 0;
    for (const row of rows) {
      const key = row.surahNumber * 1000 + row.ayahNumber;
      const existing = this.quranAyahs.get(key);
      if (existing) {
        this.quranAyahs.set(key, { ...existing, ...row, id: existing.id });
        continue;
      }
      const id = this.currentAyahId++;
      this.quranAyahs.set(key, {
        ...row,
        id,
        translationEn: row.translationEn ?? null,
        transliteration: row.transliteration ?? null,
        source: row.source ?? "tanzil",
        createdAt: new Date(),
      } as QuranAyah);
      written += 1;
    }
    return written;
  }

  async countQuranAyahs(): Promise<number> {
    return this.quranAyahs.size;
  }

  async seedHadithCollections(rows: InsertHadithCollection[]): Promise<number> {
    let written = 0;
    for (const row of rows) {
      const existing = this.hadithCollections.get(row.id);
      if (existing) {
        this.hadithCollections.set(row.id, { ...existing, ...row });
        continue;
      }
      this.hadithCollections.set(row.id, {
        ...row,
        descriptionAr: row.descriptionAr ?? null,
        descriptionEn: row.descriptionEn ?? null,
        isAvailable: row.isAvailable ?? false,
        createdAt: new Date(),
      } as HadithCollection);
      written += 1;
    }
    return written;
  }

  async seedHadithRecords(rows: InsertHadithRecord[]): Promise<number> {
    let written = 0;
    for (const row of rows) {
      const key = this.hadithRecordKey(row.collectionId, row.hadithNumber);
      const existing = this.hadithRecords.get(key);
      if (existing) {
        this.hadithRecords.set(key, { ...existing, ...row, id: existing.id });
        continue;
      }
      const id = this.currentHadithRecordId++;
      this.hadithRecords.set(key, {
        ...row,
        id,
        textEn: row.textEn ?? null,
        gradeEn: row.gradeEn ?? null,
        gradeAssessor: row.gradeAssessor ?? null,
        editorialReviewStatus: row.editorialReviewStatus ?? "pending_review",
        contentAvailability: row.contentAvailability ?? "development_sample",
        createdAt: new Date(),
      } as HadithRecord);
      written += 1;
    }
    return written;
  }

  async seedKnowledgeEntries(rows: InsertKnowledgeEntry[]): Promise<number> {
    let written = 0;
    for (const row of rows) {
      const key = row.contentKey ?? `entry-${row.category}-${written}`;
      const existingId = this.knowledgeKeyToId.get(key);
      if (existingId !== undefined) {
        const existing = this.knowledgeEntries.get(existingId);
        if (existing) {
          this.knowledgeEntries.set(existingId, {
            ...existing,
            ...row,
            id: existing.id,
          });
        }
        continue;
      }
      const id = this.currentKnowledgeId++;
      this.knowledgeKeyToId.set(key, id);
      this.knowledgeEntries.set(id, {
        ...row,
        id,
        contentKey: key,
        contentEn: row.contentEn ?? null,
        summaryEn: row.summaryEn ?? null,
        sourceUrl: row.sourceUrl ?? null,
        reviewNote: row.reviewNote ?? null,
        tags: row.tags ?? [],
        relatedIds: row.relatedIds ?? [],
        createdAt: new Date(),
      } as KnowledgeEntry);
      written += 1;
    }
    return written;
  }

  /** Stable map key for a hadith record (collection + number). */
  private hadithRecordKey(collectionId: string, hadithNumber: number): string {
    return `${collectionId}:${hadithNumber}`;
  }
}

export class PgStorage implements IStorage {
  constructor(private readonly db = getDb()) {}

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.username, username)).limit(1);
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await this.db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, updates: Partial<InsertUser>): Promise<User | undefined> {
    const [user] = await this.db.update(users).set(updates).where(eq(users.id, id)).returning();
    return user;
  }

  async getUserProgress(userId: number): Promise<Progress[]> {
    return this.db.select().from(progress).where(eq(progress.userId, userId));
  }

  async getProgress(
    userId: number,
    contentType: string,
    contentId: string,
  ): Promise<Progress | undefined> {
    const [item] = await this.db
      .select()
      .from(progress)
      .where(
        and(
          eq(progress.userId, userId),
          eq(progress.contentType, contentType),
          eq(progress.contentId, contentId),
        ),
      )
      .limit(1);
    return item;
  }

  async createProgress(insertProgress: InsertProgress): Promise<Progress> {
    const [item] = await this.db.insert(progress).values(insertProgress).returning();
    return item;
  }

  async updateProgress(
    id: number,
    updates: Partial<InsertProgress>,
  ): Promise<Progress | undefined> {
    const [item] = await this.db
      .update(progress)
      .set({ ...updates, lastAccessed: new Date() })
      .where(eq(progress.id, id))
      .returning();
    return item;
  }

  async getUserBookmarks(userId: number): Promise<Bookmark[]> {
    return this.db.select().from(bookmarks).where(eq(bookmarks.userId, userId));
  }

  async createBookmark(insertBookmark: InsertBookmark): Promise<Bookmark> {
    const [item] = await this.db.insert(bookmarks).values(insertBookmark).returning();
    return item;
  }

  async deleteBookmark(id: number, userId: number): Promise<boolean> {
    const deleted = await this.db
      .delete(bookmarks)
      .where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)))
      .returning({ id: bookmarks.id });
    return deleted.length > 0;
  }

  async getUserState(userId: number): Promise<UserState | undefined> {
    const [item] = await this.db
      .select()
      .from(userState)
      .where(eq(userState.userId, userId))
      .limit(1);
    return item;
  }

  async saveUserState(userId: number, state: Record<string, unknown>): Promise<UserState> {
    const [item] = await this.db
      .insert(userState)
      .values({ userId, state, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: userState.userId,
        set: { state, updatedAt: new Date() },
      })
      .returning();
    return item;
  }

  async getPrayerSettings(userId: number): Promise<PrayerTimes | undefined> {
    const [item] = await this.db
      .select()
      .from(prayerTimes)
      .where(eq(prayerTimes.userId, userId))
      .limit(1);
    return item;
  }

  async createPrayerSettings(insertSettings: InsertPrayerTimes): Promise<PrayerTimes> {
    const [item] = await this.db.insert(prayerTimes).values(insertSettings).returning();
    return item;
  }

  async updatePrayerSettings(
    userId: number,
    updates: Partial<InsertPrayerTimes>,
  ): Promise<PrayerTimes | undefined> {
    const [item] = await this.db
      .update(prayerTimes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(prayerTimes.userId, userId))
      .returning();
    return item;
  }

  /* ---- Quran ---- */
  async getAllSurahs(): Promise<QuranSurah[]> {
    return await this.db.select().from(quranSurahs).orderBy(quranSurahs.number);
  }

  async getSurahByNumber(number: number): Promise<QuranSurah | undefined> {
    const [item] = await this.db
      .select()
      .from(quranSurahs)
      .where(eq(quranSurahs.number, number));
    return item ?? undefined;
  }

  async getAyahsBySurah(surahNumber: number): Promise<QuranAyah[]> {
    return await this.db
      .select()
      .from(quranAyahs)
      .where(eq(quranAyahs.surahNumber, surahNumber))
      .orderBy(quranAyahs.ayahNumber);
  }

  async getAllQuranAyahs(): Promise<QuranAyah[]> {
    return await this.db
      .select()
      .from(quranAyahs)
      .orderBy(quranAyahs.surahNumber, quranAyahs.ayahNumber);
  }

  /* ---- Hadith ---- */
  async getAllHadithCollections(): Promise<HadithCollection[]> {
    return await this.db.select().from(hadithCollections);
  }

  async getHadithCollectionById(
    id: string,
  ): Promise<HadithCollection | undefined> {
    const [item] = await this.db
      .select()
      .from(hadithCollections)
      .where(eq(hadithCollections.id, id));
    return item ?? undefined;
  }

  async getHadithRecordsByCollection(
    collectionId: string,
  ): Promise<HadithRecord[]> {
    return await this.db
      .select()
      .from(hadithRecords)
      .where(eq(hadithRecords.collectionId, collectionId))
      .orderBy(hadithRecords.hadithNumber);
  }

  async searchHadith(query: string): Promise<HadithRecord[]> {
    return await this.db
      .select()
      .from(hadithRecords)
      .where(
        or(
          ilike(hadithRecords.textAr, `%${query}%`),
          ilike(hadithRecords.narratorAr, `%${query}%`),
          ilike(hadithRecords.bookNameAr, `%${query}%`),
          ilike(hadithRecords.chapterNameAr, `%${query}%`),
        ),
      );
  }

  /* ---- Knowledge ---- */
  async getAllKnowledgeEntries(): Promise<KnowledgeEntry[]> {
    return await this.db
      .select()
      .from(knowledgeEntries)
      .orderBy(knowledgeEntries.id);
  }

  async getKnowledgeEntryById(
    id: number,
  ): Promise<KnowledgeEntry | undefined> {
    const [item] = await this.db
      .select()
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.id, id));
    return item ?? undefined;
  }

  async getKnowledgeEntriesByCategory(
    category: string,
  ): Promise<KnowledgeEntry[]> {
    return await this.db
      .select()
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.category, category))
      .orderBy(knowledgeEntries.id);
  }

  /* ---- Reviews ---- */
  async getContentReviews(
    contentType: string,
    contentId: string,
  ): Promise<ContentReview[]> {
    return await this.db
      .select()
      .from(contentReviews)
      .where(
        and(
          eq(contentReviews.contentType, contentType),
          eq(contentReviews.contentId, contentId),
        ),
      );
  }

  async createContentReview(
    review: InsertContentReview,
  ): Promise<ContentReview> {
    const [item] = await this.db
      .insert(contentReviews)
      .values(review)
      .returning();
    return item;
  }

  /* ---- Mihrab audio library (B11) ---- */
  // The mh_* tables are governed by migrations/0019_mihrab_core.sql and are
  // intentionally absent from the drizzle schema, so this read uses raw SQL.
  // Deny-by-default: only `terms_allow` / `written_permission` sources ever
  // leave the database, and 0019 CHECKs guarantee each of them carries
  // evidence + checked_on + attribution. Recitations without a single track
  // row are still listed (surah availability is what the client renders);
  // a recitation with zero available surahs cannot start playback.
  async getApprovedAudioLibrary(): Promise<ApprovedAudioLibrary> {
    const { rows } = await this.db.execute<{
      key: string;
      name_ar: string;
      homepage_url: string;
      terms_url: string | null;
      permission: string;
      checked_on: string | null;
      attribution: string | null;
      stream_allowed: boolean;
      embed_allowed: boolean;
      offline_allowed: boolean;
      recitation_id: number;
      external_id: string;
      reciter_name_ar: string;
      riwaya: string;
      style: string | null;
      server_url: string;
      surah_list: number[] | null;
      embed_url: string | null;
      is_default: boolean;
      track_count: number;
      available_surahs: number[] | null;
    }>(sql`
      SELECT
        s.key,
        s.name_ar,
        s.homepage_url,
        s.terms_url,
        s.permission,
        s.checked_on::text AS checked_on,
        s.attribution,
        s.stream_allowed,
        s.embed_allowed,
        s.offline_allowed,
        r.id AS recitation_id,
        r.external_id,
        r.reciter_name_ar,
        r.riwaya,
        r.style,
        r.server_url,
        r.surah_list,
        r.embed_url,
        r.is_default,
        (SELECT count(*)::int FROM mh_recitation_tracks t WHERE t.recitation_id = r.id) AS track_count,
        COALESCE(
          (SELECT array_agg(DISTINCT t.surah ORDER BY t.surah)
             FROM mh_recitation_tracks t WHERE t.recitation_id = r.id),
          '{}'::int[]
        ) AS available_surahs
      FROM mh_recitation_sources s
      JOIN mh_recitations r ON r.source_id = s.id
      WHERE s.permission IN ('terms_allow', 'written_permission')
      ORDER BY s.id, r.is_default DESC, r.id
    `);

    const bySource = new Map<string, ApprovedAudioSource>();
    for (const row of rows) {
      let source = bySource.get(row.key);
      if (!source) {
        source = {
          key: row.key,
          nameAr: row.name_ar,
          homepageUrl: row.homepage_url,
          termsUrl: row.terms_url,
          permission: row.permission as "terms_allow" | "written_permission",
          checkedOn: row.checked_on,
          // 0019 CHECK makes attribution non-null for approved sources; the
          // source's own Arabic name is the only honest fallback.
          attribution: row.attribution ?? row.name_ar,
          streamAllowed: row.stream_allowed,
          embedAllowed: row.embed_allowed,
          offlineAllowed: row.offline_allowed,
          recitations: [],
        };
        bySource.set(row.key, source);
      }
      source.recitations.push({
        id: row.recitation_id,
        externalId: row.external_id,
        reciterNameAr: row.reciter_name_ar,
        riwaya: row.riwaya,
        style: row.style,
        serverUrl: row.server_url,
        surahList: row.surah_list ?? [],
        embedUrl: row.embed_url,
        isDefault: row.is_default,
        availableSurahs: row.available_surahs ?? [],
        trackCount: row.track_count,
      });
    }
    return [...bySource.values()];
  }

  /* ---- Seeding (idempotent) ---- */
  async seedQuranSurahs(rows: InsertQuranSurah[]): Promise<number> {
    if (rows.length === 0) return 0;
    await this.db
      .insert(quranSurahs)
      .values(rows)
      .onConflictDoUpdate({
        target: quranSurahs.number,
        set: {
          nameAr: sql`excluded.name_ar`,
          nameEn: sql`excluded.name_en`,
          revelationType: sql`excluded.revelation_type`,
          ayahCount: sql`excluded.ayah_count`,
          source: sql`excluded.source`,
          sourceUrl: sql`excluded.source_url`,
        },
      });
    return rows.length;
  }

  async seedQuranAyahs(rows: InsertQuranAyah[]): Promise<number> {
    if (rows.length === 0) return 0;
    // Chunked so a 6236-verse seed never builds one huge statement.
    const chunkSize = 500;
    for (let index = 0; index < rows.length; index += chunkSize) {
      const chunk = rows.slice(index, index + chunkSize);
      await this.db
        .insert(quranAyahs)
        .values(chunk)
        .onConflictDoNothing({
          target: [quranAyahs.surahNumber, quranAyahs.ayahNumber],
        });
    }
    return rows.length;
  }

  async countQuranAyahs(): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(quranAyahs);
    return row?.count ?? 0;
  }

  async seedHadithCollections(rows: InsertHadithCollection[]): Promise<number> {
    if (rows.length === 0) return 0;
    await this.db
      .insert(hadithCollections)
      .values(rows)
      .onConflictDoUpdate({
        target: hadithCollections.id,
        set: {
          nameAr: sql`excluded.name_ar`,
          nameEn: sql`excluded.name_en`,
          compiler: sql`excluded.compiler`,
          totalHadithCount: sql`excluded.total_hadith_count`,
          descriptionAr: sql`excluded.description_ar`,
          descriptionEn: sql`excluded.description_en`,
          isAvailable: sql`excluded.is_available`,
          source: sql`excluded.source`,
        },
      });
    return rows.length;
  }

  async seedHadithRecords(rows: InsertHadithRecord[]): Promise<number> {
    if (rows.length === 0) return 0;
    await this.db
      .insert(hadithRecords)
      .values(rows)
      .onConflictDoNothing({
        target: [
          hadithRecords.collectionId,
          hadithRecords.hadithNumber,
          hadithRecords.bookNumber,
        ],
      });
    return rows.length;
  }

  async seedKnowledgeEntries(rows: InsertKnowledgeEntry[]): Promise<number> {
    if (rows.length === 0) return 0;
    await this.db
      .insert(knowledgeEntries)
      .values(rows)
      .onConflictDoUpdate({
        target: knowledgeEntries.contentKey,
        set: {
          category: sql`excluded.category`,
          titleAr: sql`excluded.title_ar`,
          titleEn: sql`excluded.title_en`,
          contentAr: sql`excluded.content_ar`,
          contentEn: sql`excluded.content_en`,
          summaryAr: sql`excluded.summary_ar`,
          summaryEn: sql`excluded.summary_en`,
          source: sql`excluded.source`,
          sourceUrl: sql`excluded.source_url`,
          reviewStatus: sql`excluded.review_status`,
          reviewNote: sql`excluded.review_note`,
          tags: sql`excluded.tags`,
          difficulty: sql`excluded.difficulty`,
          readTimeMinutes: sql`excluded.read_time_minutes`,
          relatedIds: sql`excluded.related_ids`,
        },
      });
    return rows.length;
  }
}

export function createStorage(): IStorage {
  // resolvePersistenceMode (not the throwing getPersistenceMode) so importing
  // this module can never crash a serverless cold start. The main API still
  // fails closed at startup via assertRuntimeConfig() in create-app.ts.
  return resolvePersistenceMode() === "postgres" ? new PgStorage() : new MemStorage();
}

export const storage = createStorage();
