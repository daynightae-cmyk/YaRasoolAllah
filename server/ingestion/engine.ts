/**
 * Core Ingestion Engine for YaRasoolAllah content platform.
 * Implements the pipeline: SOURCE_DISCOVERY → FETCH → RAW_STAGING → PARSE → NORMALIZE → CLASSIFY → RIGHTS_CHECK → VALIDATE → DEDUPLICATE → DOMAIN_MAPPING → PERSIST_METADATA → UPLOAD_ASSETS → INDEX → REVIEW → PUBLISH
 */

import { v4 as uuidv4 } from "uuid";
// import { jinaClient, JinaSearchResult, JinaReaderResult } from "./jina-client.js";
// import { storage } from "../storage.js";
// import { InsertQuranAyah, InsertHadithRecord, InsertKnowledgeEntry, InsertBook, InsertAudioTrack } from "../shared/schema.js";

export type IngestionStage =
  | "SOURCE_DISCOVERY"
  | "FETCH"
  | "RAW_STAGING"
  | "PARSE"
  | "NORMALIZE"
  | "CLASSIFY"
  | "RIGHTS_CHECK"
  | "VALIDATE"
  | "DEDUPLICATE"
  | "DOMAIN_MAPPING"
  | "PERSIST_METADATA"
  | "UPLOAD_ASSETS"
  | "INDEX"
  | "REVIEW"
  | "PUBLISH";

export type IngestionStatus = "pending" | "running" | "completed" | "failed" | "quarantined";

export interface IngestionRun {
  id: string;
  sourceId: string;
  sourceName: string;
  startedAt: Date;
  completedAt?: Date;
  status: IngestionStatus;
  stage: IngestionStage;
  stats: Record<string, number>;
  errors: string[];
  metadata: Record<string, unknown>;
}

export interface IngestionSource {
  id: string;
  name: string;
  type: "web" | "api" | "file" | "repository";
  url?: string;
  config: Record<string, unknown>;
  enabled: boolean;
  schedule?: string; // cron expression
  lastRunAt?: Date;
  lastRunStatus?: IngestionStatus;
}

export interface IngestionItem {
  id: string;
  runId: string;
  sourceId: string;
  sourceUrl: string;
  title: string;
  content: string;
  metadata: Record<string, unknown>;
  checksum: string;
  stage: IngestionStage;
  status: IngestionStatus;
  domainType?: string;
  domainId?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SourceConnector {
  readonly sourceId: string;
  readonly name: string;
  discover(): Promise<DiscoveredSource[]>;
  fetch(source: DiscoveredSource): Promise<RawContent>;
  parse(raw: RawContent): Promise<ParsedContent>;
  normalize(parsed: ParsedContent): Promise<NormalizedContent>;
  classify(normalized: NormalizedContent): Promise<ClassifiedContent>;
  checkRights(classified: ClassifiedContent): Promise<RightsCheckedContent>;
  validate(rightsChecked: RightsCheckedContent): Promise<ValidatedContent>;
  deduplicate(validated: ValidatedContent[]): Promise<DeduplicatedContent[]>;
  mapToDomain(deduplicated: DeduplicatedContent): Promise<DomainMappedContent>;
  persistMetadata(mapped: DomainMappedContent): Promise<PersistedContent>;
  uploadAssets(persisted: PersistedContent): Promise<AssetUploadedContent>;
  index(uploaded: AssetUploadedContent): Promise<IndexedContent>;
  review(indexed: IndexedContent): Promise<ReviewedContent>;
  publish(reviewed: ReviewedContent): Promise<PublishedContent>;
}

export interface DiscoveredSource {
  id: string;
  sourceId: string;
  url: string;
  title: string;
  description?: string;
  metadata: Record<string, unknown>;
  discoveredAt: Date;
}

export interface RawContent {
  id: string;
  sourceId: string;
  url: string;
  rawData: string;
  contentType: string;
  fetchedAt: Date;
  metadata: Record<string, unknown>;
}

export interface ParsedContent {
  id: string;
  sourceId: string;
  url: string;
  title: string;
  content: string;
  structure: Record<string, unknown>;
  language: string;
  metadata: Record<string, unknown>;
  parsedAt: Date;
}

export interface NormalizedContent {
  id: string;
  sourceId: string;
  url: string;
  title: string;
  content: string;
  normalizedFields: Record<string, unknown>;
  language: string;
  metadata: Record<string, unknown>;
  normalizedAt: Date;
}

export interface ClassifiedContent {
  id: string;
  sourceId: string;
  url: string;
  domainType: string;
  confidence: number;
  suggestedDomainId: string;
  metadata: Record<string, unknown>;
  classifiedAt: Date;
}

export interface RightsCheckedContent {
  id: string;
  sourceId: string;
  url: string;
  rightsStatus: "CLEARED" | "PENDING" | "DENIED" | "UNKNOWN";
  license?: string;
  attribution?: string;
  rightsMetadata: Record<string, unknown>;
  checkedAt: Date;
}

export interface ValidatedContent {
  id: string;
  sourceId: string;
  url: string;
  isValid: boolean;
  validationErrors: string[];
  validatedAt: Date;
}

export interface DeduplicatedContent {
  id: string;
  sourceId: string;
  url: string;
  isDuplicate: boolean;
  duplicateOf?: string;
  deduplicatedAt: Date;
}

export interface DomainMappedContent {
  id: string;
  sourceId: string;
  url: string;
  domainType: string;
  domainId: string;
  domainData: Record<string, unknown>;
  relationships: Array<{ type: string; targetId: string; evidence: string }>;
  mappedAt: Date;
}

export interface PersistedContent {
  id: string;
  sourceId: string;
  url: string;
  domainType: string;
  domainId: string;
  databaseIds: Record<string, string | number>;
  persistedAt: Date;
}

export interface AssetUploadedContent {
  id: string;
  sourceId: string;
  url: string;
  assetKeys: string[];
  uploadedAt: Date;
}

export interface IndexedContent {
  id: string;
  sourceId: string;
  url: string;
  indexIds: string[];
  indexedAt: Date;
}

export interface ReviewedContent {
  id: string;
  sourceId: string;
  url: string;
  reviewStatus: "APPROVED" | "REJECTED" | "PENDING";
  reviewerId?: string;
  reviewNote?: string;
  reviewedAt: Date;
}

export interface PublishedContent {
  id: string;
  sourceId: string;
  url: string;
  publishedAt: Date;
  publicIds: Record<string, string | number>;
}

export class IngestionEngine {
  private runs: Map<string, IngestionRun> = new Map();
  private sources: Map<string, IngestionSource> = new Map();
  private items: Map<string, IngestionItem[]> = new Map();
  private connectors: Map<string, SourceConnector> = new Map();

  constructor() {}

  registerSource(source: IngestionSource): void {
    this.sources.set(source.id, source);
  }

  registerConnector(connector: SourceConnector): void {
    this.connectors.set(connector.sourceId, connector);
  }

  async createRun(sourceId: string, metadata: Record<string, unknown> = {}): Promise<IngestionRun> {
    const source = this.sources.get(sourceId);
    if (!source) throw new Error(`Source not found: ${sourceId}`);

    const run: IngestionRun = {
      id: uuidv4(),
      sourceId,
      sourceName: source.name,
      startedAt: new Date(),
      status: "pending",
      stage: "SOURCE_DISCOVERY",
      stats: {},
      errors: [],
      metadata,
    };

    this.runs.set(run.id, run);
    return run;
  }

  async executeRun(runId: string): Promise<IngestionRun> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`Run not found: ${runId}`);

    const source = this.sources.get(run.sourceId);
    const connector = this.connectors.get(run.sourceId);
    if (!source || !connector) throw new Error(`Source or connector not found for run: ${runId}`);

    run.status = "running";
    this.runs.set(run.id, run);

    try {
      // STAGE 1: SOURCE_DISCOVERY
      run.stage = "SOURCE_DISCOVERY";
      this.runs.set(run.id, run);
      const discovered = await connector.discover();
      run.stats.discovered = discovered.length;

      // STAGE 2: FETCH
      run.stage = "FETCH";
      this.runs.set(run.id, run);
      const fetched: RawContent[] = [];
      for (const d of discovered) {
        try {
          const raw = await connector.fetch(d);
          fetched.push(raw);
        } catch (e) {
          run.errors.push(`FETCH failed for ${d.url}: ${e}`);
        }
      }
      run.stats.fetched = fetched.length;

      // STAGE 3: RAW_STAGING
      run.stage = "RAW_STAGING";
      this.runs.set(run.id, run);
      // Raw content is already staged in fetched array
      run.stats.rawStaged = fetched.length;

      // STAGE 4: PARSE
      run.stage = "PARSE";
      this.runs.set(run.id, run);
      const parsed: ParsedContent[] = [];
      for (const f of fetched) {
        try {
          const p = await connector.parse(f);
          parsed.push(p);
        } catch (e) {
          run.errors.push(`PARSE failed for ${f.url}: ${e}`);
        }
      }
      run.stats.parsed = parsed.length;

      // STAGE 5: NORMALIZE
      run.stage = "NORMALIZE";
      this.runs.set(run.id, run);
      const normalized: NormalizedContent[] = [];
      for (const p of parsed) {
        try {
          const n = await connector.normalize(p);
          normalized.push(n);
        } catch (e) {
          run.errors.push(`NORMALIZE failed for ${p.url}: ${e}`);
        }
      }
      run.stats.normalized = normalized.length;

      // STAGE 6: CLASSIFY
      run.stage = "CLASSIFY";
      this.runs.set(run.id, run);
      const classified: ClassifiedContent[] = [];
      for (const n of normalized) {
        try {
          const c = await connector.classify(n);
          classified.push(c);
        } catch (e) {
          run.errors.push(`CLASSIFY failed for ${n.url}: ${e}`);
        }
      }
      run.stats.classified = classified.length;

      // STAGE 7: RIGHTS_CHECK
      run.stage = "RIGHTS_CHECK";
      this.runs.set(run.id, run);
      const rightsChecked: RightsCheckedContent[] = [];
      for (const c of classified) {
        try {
          const r = await connector.checkRights(c);
          rightsChecked.push(r);
        } catch (e) {
          run.errors.push(`RIGHTS_CHECK failed for ${c.url}: ${e}`);
        }
      }
      run.stats.rightsChecked = rightsChecked.length;

      // STAGE 8: VALIDATE
      run.stage = "VALIDATE";
      this.runs.set(run.id, run);
      const validated: ValidatedContent[] = [];
      for (const r of rightsChecked) {
        try {
          const v = await connector.validate(r);
          if (v.isValid) validated.push(v);
          else run.errors.push(`VALIDATE failed for ${r.url}: ${v.validationErrors.join(", ")}`);
        } catch (e) {
          run.errors.push(`VALIDATE error for ${r.url}: ${e}`);
        }
      }
      run.stats.validated = validated.length;

      // STAGE 9: DEDUPLICATE
      run.stage = "DEDUPLICATE";
      this.runs.set(run.id, run);
      const deduplicated = await connector.deduplicate(validated);
      run.stats.deduplicated = deduplicated.filter(d => !d.isDuplicate).length;
      run.stats.duplicatesSkipped = deduplicated.filter(d => d.isDuplicate).length;

      // STAGE 10: DOMAIN_MAPPING
      run.stage = "DOMAIN_MAPPING";
      this.runs.set(run.id, run);
      const domainMapped: DomainMappedContent[] = [];
      for (const d of deduplicated) {
        if (d.isDuplicate) continue;
        try {
          const m = await connector.mapToDomain(d);
          domainMapped.push(m);
        } catch (e) {
          run.errors.push(`DOMAIN_MAPPING failed for ${d.url}: ${e}`);
        }
      }
      run.stats.domainMapped = domainMapped.length;

      // STAGE 11: PERSIST_METADATA
      run.stage = "PERSIST_METADATA";
      this.runs.set(run.id, run);
      const persisted: PersistedContent[] = [];
      for (const m of domainMapped) {
        try {
          const p = await connector.persistMetadata(m);
          persisted.push(p);
        } catch (e) {
          run.errors.push(`PERSIST_METADATA failed for ${m.url}: ${e}`);
        }
      }
      run.stats.persisted = persisted.length;

      // STAGE 12: UPLOAD_ASSETS
      run.stage = "UPLOAD_ASSETS";
      this.runs.set(run.id, run);
      const uploaded: AssetUploadedContent[] = [];
      for (const p of persisted) {
        try {
          const u = await connector.uploadAssets(p);
          uploaded.push(u);
        } catch (e) {
          run.errors.push(`UPLOAD_ASSETS failed for ${p.url}: ${e}`);
        }
      }
      run.stats.uploaded = uploaded.length;

      // STAGE 13: INDEX
      run.stage = "INDEX";
      this.runs.set(run.id, run);
      const indexed: IndexedContent[] = [];
      for (const u of uploaded) {
        try {
          const i = await connector.index(u);
          indexed.push(i);
        } catch (e) {
          run.errors.push(`INDEX failed for ${u.url}: ${e}`);
        }
      }
      run.stats.indexed = indexed.length;

      // STAGE 14: REVIEW
      run.stage = "REVIEW";
      this.runs.set(run.id, run);
      const reviewed: ReviewedContent[] = [];
      for (const i of indexed) {
        try {
          const r = await connector.review(i);
          reviewed.push(r);
        } catch (e) {
          run.errors.push(`REVIEW failed for ${i.url}: ${e}`);
        }
      }
      run.stats.reviewed = reviewed.length;

      // STAGE 15: PUBLISH
      run.stage = "PUBLISH";
      this.runs.set(run.id, run);
      const published: PublishedContent[] = [];
      for (const r of reviewed) {
        if (r.reviewStatus !== "APPROVED") continue;
        try {
          const p = await connector.publish(r);
          published.push(p);
        } catch (e) {
          run.errors.push(`PUBLISH failed for ${r.url}: ${e}`);
        }
      }
      run.stats.published = published.length;

      run.status = run.errors.length > 0 ? "failed" : "completed";
      run.completedAt = new Date();
      this.runs.set(run.id, run);

      return run;
    } catch (e) {
      run.status = "failed";
      run.errors.push(`Fatal error: ${e}`);
      run.completedAt = new Date();
      this.runs.set(run.id, run);
      throw e;
    }
  }

  getRun(runId: string): IngestionRun | undefined {
    return this.runs.get(runId);
  }

  getAllRuns(): IngestionRun[] {
    return Array.from(this.runs.values());
  }

  getSource(sourceId: string): IngestionSource | undefined {
    return this.sources.get(sourceId);
  }

  getAllSources(): IngestionSource[] {
    return Array.from(this.sources.values());
  }
}

export const ingestionEngine = new IngestionEngine();