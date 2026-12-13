/**
 * Hadith Content Connector using Jina AI for source discovery and extraction.
 * Targets authoritative sources: sunnah.com, hadith.inoor.ir, dorar.net, etc.
 */

import { createHash } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import { jinaClient } from "../jina-client.js";
import { SourceConnector, DiscoveredSource, RawContent, ParsedContent, NormalizedContent, ClassifiedContent, RightsCheckedContent, ValidatedContent, DeduplicatedContent, DomainMappedContent, PersistedContent, AssetUploadedContent, IndexedContent, ReviewedContent, PublishedContent } from "../engine.js";

const HADITH_SOURCES = [
  { name: "Sunnah.com", url: "https://sunnah.com", collections: ["bukhari", "muslim", "nasai", "abu-dawud", "tirmidhi", "ibn-majah"] },
  { name: "Dorar.net", url: "https://dorar.net", collections: [] },
  { name: "Hadith.inoor.ir", url: "https://hadith.inoor.ir", collections: [] },
  { name: "Al-Maktaba.org", url: "https://al-maktaba.org", collections: [] },
];

export class HadithConnector implements SourceConnector {
  readonly sourceId = "hadith-sunnah";
  readonly name = "Hadith Collections from Authoritative Sources";

  async discover(): Promise<DiscoveredSource[]> {
    const discovered: DiscoveredSource[] = [];

    for (const source of HADITH_SOURCES) {
      // Discover main collection pages
      try {
        const results = await jinaClient.search(`${source.url} hadith collection Arabic`, 3);
        for (const result of results) {
          discovered.push({
            id: uuidv4(),
            sourceId: this.sourceId,
            url: result.url,
            title: result.title,
            description: result.description,
            metadata: {
              sourceName: source.name,
              sourceDomain: new URL(source.url).hostname,
              contentType: "collection_index",
            },
            discoveredAt: new Date(),
          });
        }
      } catch (e) {
        console.warn(`Discovery failed for ${source.url}:`, e);
      }

      // Discover specific collections
      for (const collection of source.collections) {
        try {
          const results = await jinaClient.search(`${source.url} ${collection} hadith Arabic text`, 2);
          for (const result of results) {
            discovered.push({
              id: uuidv4(),
              sourceId: this.sourceId,
              url: result.url,
              title: result.title,
              description: result.description,
              metadata: {
                sourceName: source.name,
                sourceDomain: new URL(source.url).hostname,
                contentType: "collection",
                collection,
              },
              discoveredAt: new Date(),
            });
          }
        } catch (e) {
          console.warn(`Discovery failed for ${source.url}/${collection}:`, e);
        }
      }
    }

    return discovered;
  }

  async fetch(source: DiscoveredSource): Promise<RawContent> {
    const readerResult = await jinaClient.read(source.url);
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: source.url,
      rawData: readerResult.content,
      contentType: "text/html",
      fetchedAt: new Date(),
      metadata: {
        title: readerResult.title,
        description: readerResult.description,
        finalUrl: readerResult.finalUrl,
        metadata: readerResult.metadata,
        sourceMetadata: source.metadata,
      },
    };
  }

  async parse(raw: RawContent): Promise<ParsedContent> {
    const content = raw.rawData;
    const sourceMeta = raw.metadata.sourceMetadata as Record<string, unknown> || {};

    // Parse hadith structure from content
    // Look for patterns like "Book X, Hadith Y" or "Chapter X"
    const _hadithPattern = /(?:Book|كتاب)\s+(\d+)[,\s]*(?:Hadith|حديث)\s+(\d+)/gi;
    const _chapterPattern = /(?:Chapter|باب)\s+(.+)/gi;

    const hadiths: Array<{
      bookNumber?: number;
      hadithNumber?: number;
      chapterName?: string;
      textAr?: string;
      narratorAr?: string;
    }> = [];

    // This is a simplified parser - real implementation would be more sophisticated
    const lines = content.split("\n").map(l => l.trim()).filter(Boolean);

    let currentBook = 0;
    let currentChapter = "";
    let currentHadith = 0;

    for (const line of lines) {
      const bookMatch = line.match(/^Book\s+(\d+)/i) || line.match(/^كتاب\s+(\d+)/);
      if (bookMatch) {
        currentBook = parseInt(bookMatch[1], 10);
        continue;
      }

      const chapterMatch = line.match(/^Chapter\s+(.+)/i) || line.match(/^باب\s+(.+)/);
      if (chapterMatch) {
        currentChapter = chapterMatch[1].trim();
        continue;
      }

      const hadithMatch = line.match(/^(\d+)\.\s+(.+)/);
      if (hadithMatch) {
        currentHadith = parseInt(hadithMatch[1], 10);
        hadiths.push({
          bookNumber: currentBook || undefined,
          hadithNumber: currentHadith,
          chapterName: currentChapter || undefined,
          textAr: hadithMatch[2].trim(),
        });
      }
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: raw.url,
      title: raw.metadata.title as string || "Hadith Collection",
      content,
      structure: { hadiths, collection: sourceMeta.collection },
      language: "ar",
      metadata: {
        hadithCount: hadiths.length,
        collection: sourceMeta.collection,
        sourceName: sourceMeta.sourceName,
        sourceUrl: raw.url,
      },
      parsedAt: new Date(),
    };
  }

  async normalize(parsed: ParsedContent): Promise<NormalizedContent> {
    const hadiths = parsed.structure.hadiths as Array<{
      bookNumber?: number;
      hadithNumber?: number;
      chapterName?: string;
      textAr?: string;
      narratorAr?: string;
    }> || [];

    // Normalize Arabic text and structure
    const normalizedHadiths = hadiths.map(h => ({
      bookNumber: h.bookNumber ?? 0,
      hadithNumber: h.hadithNumber ?? 0,
      chapterNameAr: h.chapterName?.normalize("NFC") || "",
      textAr: h.textAr?.normalize("NFC") || "",
      narratorAr: h.narratorAr?.normalize("NFC") || "",
    }));

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: parsed.url,
      title: parsed.title,
      content: parsed.content,
      normalizedFields: { hadiths: normalizedHadiths },
      language: "ar",
      metadata: {
        ...parsed.metadata,
        hadithCount: normalizedHadiths.length,
        normalizedAt: new Date().toISOString(),
      },
      normalizedAt: new Date(),
    };
  }

  async classify(normalized: NormalizedContent): Promise<ClassifiedContent> {
    const hadiths = normalized.normalizedFields.hadiths as Array<{
      bookNumber: number;
      hadithNumber: number;
      textAr: string;
    }> || [];

    const isHadithCollection = hadiths.length > 0 &&
      hadiths.every(h => h.hadithNumber > 0 && h.textAr && h.textAr.length > 0);

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: normalized.url,
      domainType: isHadithCollection ? "hadith_record" : "unknown",
      confidence: isHadithCollection ? 0.85 : 0.1,
      suggestedDomainId: isHadithCollection ? "hadith" : "unclassified",
      metadata: {
        hadithCount: hadiths.length,
        booksCovered: [...new Set(hadiths.map(h => h.bookNumber))].length,
        collection: normalized.metadata.collection,
      },
      classifiedAt: new Date(),
    };
  }

  async checkRights(classified: ClassifiedContent): Promise<RightsCheckedContent> {
    if (classified.domainType === "hadith_record") {
      // Most hadith collections on sunnah.com etc. are public domain or freely available
      // But we need to verify each source's terms
      return {
        id: uuidv4(),
        sourceId: this.sourceId,
        url: classified.url,
        rightsStatus: "PENDING", // Requires manual verification per source
        rightsMetadata: {
          requiresManualReview: true,
          reason: "Hadith collection rights vary by source; verify each source's terms",
          collection: classified.metadata.collection,
          sourceName: classified.metadata.sourceName,
        },
        checkedAt: new Date(),
      };
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: classified.url,
      rightsStatus: "UNKNOWN",
      rightsMetadata: { reason: "Not classified as hadith collection" },
      checkedAt: new Date(),
    };
  }

  async validate(rightsChecked: RightsCheckedContent): Promise<ValidatedContent> {
    const errors: string[] = [];

    if (rightsChecked.rightsStatus === "UNKNOWN") {
      errors.push("Rights status unknown");
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: rightsChecked.url,
      isValid: errors.length === 0,
      validationErrors: errors,
      validatedAt: new Date(),
    };
  }

  async deduplicate(validated: ValidatedContent[]): Promise<DeduplicatedContent[]> {
    const seen = new Map<string, string>();
    const results: DeduplicatedContent[] = [];

    for (const v of validated) {
      if (!v.isValid) {
        results.push({
          id: uuidv4(),
          sourceId: this.sourceId,
          url: v.url,
          isDuplicate: false,
          deduplicatedAt: new Date(),
        });
        continue;
      }

      const checksum = createHash("sha256")
        .update(`${this.sourceId}|${v.url}`)
        .digest("hex")
        .substring(0, 16);

      if (seen.has(checksum)) {
        results.push({
          id: uuidv4(),
          sourceId: this.sourceId,
          url: v.url,
          isDuplicate: true,
          duplicateOf: seen.get(checksum),
          deduplicatedAt: new Date(),
        });
      } else {
        seen.set(checksum, v.url);
        results.push({
          id: uuidv4(),
          sourceId: this.sourceId,
          url: v.url,
          isDuplicate: false,
          deduplicatedAt: new Date(),
        });
      }
    }

    return results;
  }

  async mapToDomain(deduplicated: DeduplicatedContent): Promise<DomainMappedContent> {
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: deduplicated.url,
      domainType: "hadith_record",
      domainId: "hadith",
      domainData: {
        source: "sunnah.com",
        collection: "auto-detected",
      },
      relationships: [],
      mappedAt: new Date(),
    };
  }

  async persistMetadata(mapped: DomainMappedContent): Promise<PersistedContent> {
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: mapped.url,
      domainType: mapped.domainType,
      domainId: mapped.domainId,
      databaseIds: { hadith_records: 0 },
      persistedAt: new Date(),
    };
  }

  async uploadAssets(persisted: PersistedContent): Promise<AssetUploadedContent> {
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: persisted.url,
      assetKeys: [],
      uploadedAt: new Date(),
    };
  }

  async index(uploaded: AssetUploadedContent): Promise<IndexedContent> {
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: uploaded.url,
      indexIds: [],
      indexedAt: new Date(),
    };
  }

  async review(indexed: IndexedContent): Promise<ReviewedContent> {
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: indexed.url,
      reviewStatus: "PENDING",
      reviewedAt: new Date(),
    };
  }

  async publish(reviewed: ReviewedContent): Promise<PublishedContent> {
    if (reviewed.reviewStatus !== "APPROVED") {
      throw new Error("Content not approved for publication");
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: reviewed.url,
      publishedAt: new Date(),
      publicIds: {},
    };
  }
}

export const hadithConnector = new HadithConnector();