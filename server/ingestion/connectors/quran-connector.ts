/**
 * Quran Content Connector using Jina AI for source discovery and extraction.
 * Targets authoritative sources: tanzil.net, quran.com, quranenc.com, etc.
 */

import { createHash } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import { jinaClient } from "../jina-client.js";
import { SourceConnector, DiscoveredSource, RawContent, ParsedContent, NormalizedContent, ClassifiedContent, RightsCheckedContent, ValidatedContent, DeduplicatedContent, DomainMappedContent, PersistedContent, AssetUploadedContent, IndexedContent, ReviewedContent, PublishedContent } from "../engine.js";
// import { storage } from "../../storage.js";
// import { InsertQuranSurah, InsertQuranAyah } from "../../shared/schema.js";

export class QuranConnector implements SourceConnector {
  readonly sourceId = "quran-tanzil";
  readonly name = "Quran Text from Tanzil.net";

  private readonly authoritativeSources = [
    "https://tanzil.net",
    "https://quran.com",
    "https://quranenc.com",
    "https://api.quran.com",
  ];

  async discover(): Promise<DiscoveredSource[]> {
    const discovered: DiscoveredSource[] = [];

    // Discover Quran text sources
    for (const baseUrl of this.authoritativeSources) {
      try {
        const results = await jinaClient.search(`${baseUrl} Quran Arabic text download`, 3);
        for (const result of results) {
          discovered.push({
            id: uuidv4(),
            sourceId: this.sourceId,
            url: result.url,
            title: result.title,
            description: result.description,
            metadata: {
              sourceDomain: new URL(baseUrl).hostname,
              searchResult: result,
            },
            discoveredAt: new Date(),
          });
        }
      } catch (e) {
        console.warn(`Discovery failed for ${baseUrl}:`, e);
      }
    }

    // Also discover translation sources
    const translationResults = await jinaClient.search("Quran translation Arabic English authorized license", 5);
    for (const result of translationResults) {
      discovered.push({
        id: uuidv4(),
        sourceId: this.sourceId,
        url: result.url,
        title: result.title,
        description: result.description,
        metadata: {
          contentType: "translation",
          searchResult: result,
        },
        discoveredAt: new Date(),
      });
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
      },
    };
  }

  async parse(raw: RawContent): Promise<ParsedContent> {
    // Parse Quran text from the raw HTML/content
    const content = raw.rawData;
    const lines = content.split("\n").map(l => l.trim()).filter(Boolean);

    // Look for Quran verse patterns (surah:ayah format)
    const versePattern = /(\d+):(\d+)\s+(.+)/;
    const verses: Array<{ surah: number; ayah: number; text: string }> = [];

    for (const line of lines) {
      const match = line.match(versePattern);
      if (match) {
        verses.push({
          surah: parseInt(match[1], 10),
          ayah: parseInt(match[2], 10),
          text: match[3].trim(),
        });
      }
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: raw.url,
      title: raw.metadata.title as string || "Quran Text",
      content,
      structure: { verses },
      language: "ar",
      metadata: {
        verseCount: verses.length,
        sourceUrl: raw.url,
      },
      parsedAt: new Date(),
    };
  }

  async normalize(parsed: ParsedContent): Promise<NormalizedContent> {
    const verses = parsed.structure.verses as Array<{ surah: number; ayah: number; text: string }> || [];

    // Normalize verse text - ensure consistent formatting
    const normalizedVerses = verses.map(v => ({
      surahNumber: v.surah,
      ayahNumber: v.ayah,
      textAr: v.text.normalize("NFC"), // Normalize Arabic text
    }));

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: parsed.url,
      title: parsed.title,
      content: parsed.content,
      normalizedFields: { verses: normalizedVerses },
      language: "ar",
      metadata: {
        ...parsed.metadata,
        verseCount: normalizedVerses.length,
        normalizedAt: new Date().toISOString(),
      },
      normalizedAt: new Date(),
    };
  }

  async classify(normalized: NormalizedContent): Promise<ClassifiedContent> {
    const verses = normalized.normalizedFields.verses as Array<{ surahNumber: number; ayahNumber: number; textAr: string }> || [];

    // Determine if this is Quran text (high confidence if verses match expected structure)
    const isQuranText = verses.length > 0 && verses.every(v =>
      v.surahNumber >= 1 && v.surahNumber <= 114 &&
      v.ayahNumber >= 1 &&
      v.textAr && v.textAr.length > 0
    );

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: normalized.url,
      domainType: isQuranText ? "quran_ayah" : "unknown",
      confidence: isQuranText ? 0.95 : 0.1,
      suggestedDomainId: isQuranText ? "quran" : "unclassified",
      metadata: {
        verseCount: verses.length,
        surahsCovered: [...new Set(verses.map(v => v.surahNumber))].length,
      },
      classifiedAt: new Date(),
    };
  }

  async checkRights(classified: ClassifiedContent): Promise<RightsCheckedContent> {
    // Tanzil.net allows verbatim copying with attribution
    // https://tanzil.net/docs/Text_License
    // Check if URL is from tanzil.net
    const isTanzil = classified.url.includes("tanzil.net");

    if (classified.domainType === "quran_ayah" && isTanzil) {
      return {
        id: uuidv4(),
        sourceId: this.sourceId,
        url: classified.url,
        rightsStatus: "CLEARED",
        license: "Tanzil Text License (verbatim copying permitted with attribution)",
        attribution: "النص القرآني: مشروع تنزيل (tanzil.net)",
        rightsMetadata: {
          licenseUrl: "https://tanzil.net/docs/Text_License",
          permitsVerbatim: true,
          requiresAttribution: true,
          modificationForbidden: true,
        },
        checkedAt: new Date(),
      };
    }

    // For other Quran sources, mark as pending review
    if (classified.domainType === "quran_ayah") {
      return {
        id: uuidv4(),
        sourceId: this.sourceId,
        url: classified.url,
        rightsStatus: "PENDING",
        rightsMetadata: {
          reason: "Quran text from non-Tanzil source requires manual rights verification",
          sourceUrl: classified.url,
        },
        checkedAt: new Date(),
      };
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: classified.url,
      rightsStatus: "UNKNOWN",
      rightsMetadata: { reason: "Not classified as Quran text" },
      checkedAt: new Date(),
    };
  }

  async validate(rightsChecked: RightsCheckedContent): Promise<ValidatedContent> {
    const errors: string[] = [];

    if (rightsChecked.rightsStatus === "DENIED") {
      errors.push("Rights explicitly denied");
    } else if (rightsChecked.rightsStatus === "UNKNOWN") {
      errors.push("Rights status unknown - requires manual review");
    }
    // CLEARED and PENDING are both valid for processing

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
    const seen = new Map<string, string>(); // checksum -> id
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

      // Create checksum based on URL and content type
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
    // Map to Quran ayah domain
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: deduplicated.url,
      domainType: "quran_ayah",
      domainId: "quran",
      domainData: {
        source: "tanzil",
        version: "1.1",
        textType: "uthmani-min",
      },
      relationships: [],
      mappedAt: new Date(),
    };
  }

  async persistMetadata(mapped: DomainMappedContent): Promise<PersistedContent> {
    // This would integrate with the storage layer
    // For now, return a mock persisted result
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: mapped.url,
      domainType: mapped.domainType,
      domainId: mapped.domainId,
      databaseIds: { quran_ayahs: 0 }, // Would be actual IDs from DB
      persistedAt: new Date(),
    };
  }

  async uploadAssets(persisted: PersistedContent): Promise<AssetUploadedContent> {
    // Quran text doesn't typically have binary assets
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
    // Quran text requires human review for religious content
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

export const quranConnector = new QuranConnector();