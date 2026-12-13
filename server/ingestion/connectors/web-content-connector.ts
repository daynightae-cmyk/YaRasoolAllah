/**
 * Generic Web Content Connector for books, stories, articles, and general Islamic content.
 * Uses Jina AI to discover and extract content from various sources.
 */

import { createHash } from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import { jinaClient } from "../jina-client.js";
import { SourceConnector, DiscoveredSource, RawContent, ParsedContent, NormalizedContent, ClassifiedContent, RightsCheckedContent, ValidatedContent, DeduplicatedContent, DomainMappedContent, PersistedContent, AssetUploadedContent, IndexedContent, ReviewedContent, PublishedContent } from "../engine.js";

export interface ContentSourceConfig {
  name: string;
  domain: string;
  searchQueries: string[];
  contentTypes: string[];
  licenseInfo?: {
    status: "CLEARED" | "PENDING" | "DENIED" | "UNKNOWN";
    license?: string;
    attribution?: string;
    licenseUrl?: string;
  };
}

export const CONTENT_SOURCES: ContentSourceConfig[] = [
  {
    name: "Open Library",
    domain: "openlibrary.org",
    searchQueries: [
      "Islamic books Arabic openlibrary.org",
      "Quran tafsir openlibrary.org",
      "Hadith books openlibrary.org",
      "Seerah books openlibrary.org",
    ],
    contentTypes: ["book", "text"],
    licenseInfo: {
      status: "CLEARED",
      license: "Open Library (public domain / open access)",
      licenseUrl: "https://openlibrary.org/developers/licenses",
    },
  },
  {
    name: "Internet Archive",
    domain: "archive.org",
    searchQueries: [
      "Islamic books Arabic archive.org",
      "Quran translation archive.org",
      "Hadith collection archive.org",
      "Seerah biography archive.org",
    ],
    contentTypes: ["book", "text", "audio"],
    licenseInfo: {
      status: "PENDING",
      license: "Varies by item (public domain / CC / copyright)",
      licenseUrl: "https://archive.org/about/terms.php",
    },
  },
  {
    name: "Waqfeya.net",
    domain: "waqfeya.net",
    searchQueries: [
      "كتب إسلامية waqfeya.net",
      "تفاسير waqfeya.net",
      "حديث waqfeya.net",
      "سيرة نبوية waqfeya.net",
    ],
    contentTypes: ["book", "text"],
    licenseInfo: {
      status: "CLEARED",
      license: "Waqfeya (Islamic endowment library - free distribution)",
      licenseUrl: "https://waqfeya.net",
    },
  },
  {
    name: "Shamela.ws",
    domain: "shamela.ws",
    searchQueries: [
      "مكتبة الشامله كتب",
      "تفاسير الشامله",
      "حديث الشامله",
      "سيرة الشامله",
    ],
    contentTypes: ["book", "text"],
    licenseInfo: {
      status: "PENDING",
      license: "Shamela (verify terms per book)",
      licenseUrl: "https://shamela.ws",
    },
  },
  {
    name: "Al-Maktaba.org",
    domain: "al-maktaba.org",
    searchQueries: [
      "المكتبة الشاملة كتب",
      "تفاسير المكتبة الشاملة",
      "حديث المكتبة الشاملة",
      "سيرة المكتبة الشاملة",
    ],
    contentTypes: ["book", "text"],
    licenseInfo: {
      status: "PENDING",
      license: "Al-Maktaba (verify terms)",
      licenseUrl: "https://al-maktaba.org",
    },
  },
];

export class WebContentConnector implements SourceConnector {
  readonly sourceId = "web-content-generic";
  readonly name = "Generic Web Content (Books, Stories, Articles)";

  private readonly sources: ContentSourceConfig[];

  constructor(sources?: ContentSourceConfig[]) {
    this.sources = sources || CONTENT_SOURCES;
  }

  async discover(): Promise<DiscoveredSource[]> {
    const discovered: DiscoveredSource[] = [];

    for (const source of this.sources) {
      for (const query of source.searchQueries) {
        try {
          const results = await jinaClient.search(query, 5);
          for (const result of results) {
            // Filter to target domain
            try {
              const resultDomain = new URL(result.url).hostname;
              if (!resultDomain.includes(source.domain)) continue;
            } catch {
              continue;
            }

            discovered.push({
              id: uuidv4(),
              sourceId: this.sourceId,
              url: result.url,
              title: result.title,
              description: result.description,
              metadata: {
                sourceName: source.name,
                sourceDomain: source.domain,
                contentTypes: source.contentTypes,
                licenseInfo: source.licenseInfo,
                searchQuery: query,
              },
              discoveredAt: new Date(),
            });
          }
        } catch (e) {
          console.warn(`Discovery failed for ${source.name} (${query}):`, e);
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

    // Extract structured content based on content type
    const contentTypes = (sourceMeta.contentTypes as string[]) || ["text"];
    let extractedData: Record<string, unknown> = {};

    if (contentTypes.includes("book")) {
      extractedData = this.parseBookContent(content);
    } else if (contentTypes.includes("text")) {
      extractedData = this.parseTextContent(content);
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: raw.url,
      title: raw.metadata.title as string || "Untitled",
      content,
      structure: extractedData,
      language: this.detectLanguage(content),
      metadata: {
        ...raw.metadata,
        sourceMetadata: sourceMeta,
        extractedFields: Object.keys(extractedData),
      },
      parsedAt: new Date(),
    };
  }

  private parseBookContent(content: string): Record<string, unknown> {
    const _lines = content.split("\n").map(l => l.trim()).filter(Boolean);

    // Extract book metadata patterns
    const titleMatch = content.match(/(?:Title|العنوان|اسم الكتاب)[:\s]+(.+)/i);
    const authorMatch = content.match(/(?:Author|المؤلف|المصنف)[:\s]+(.+)/i);
    const publisherMatch = content.match(/(?:Publisher|الناشر|دار النشر)[:\s]+(.+)/i);
    const yearMatch = content.match(/(?:Year|السنة|سنة النشر)[:\s]+(\d{4})/i);
    const isbnMatch = content.match(/(?:ISBN|ردمك)[:\s]+([\d\-X]+)/i);

    // Extract chapters/sections
    const chapterPattern = /(?:Chapter|فصل|باب)\s+(\d+)[:\s]*(.+)/gi;
    const chapters: Array<{ number: number; title: string }> = [];
    let match;
    while ((match = chapterPattern.exec(content)) !== null) {
      chapters.push({
        number: parseInt(match[1], 10),
        title: match[2].trim(),
      });
    }

    return {
      title: titleMatch?.[1]?.trim(),
      author: authorMatch?.[1]?.trim(),
      publisher: publisherMatch?.[1]?.trim(),
      year: yearMatch?.[1] ? parseInt(yearMatch[1], 10) : null,
      isbn: isbnMatch?.[1]?.trim(),
      chapters,
      fullText: content,
    };
  }

  private parseTextContent(content: string): Record<string, unknown> {
    // Generic text extraction
    const paragraphs = content.split("\n\n").map(p => p.trim()).filter(p => p.length > 50);
    const headings = content.match(/^(#{1,6}\s+.+|.+:{2,})/gm) || [];

    return {
      paragraphs: paragraphs.slice(0, 100), // Limit for processing
      headings: headings.slice(0, 20),
      wordCount: content.split(/\s+/).length,
      fullText: content,
    };
  }

  private detectLanguage(content: string): string {
    // Simple Arabic detection
    const arabicChars = (content.match(/[\u0600-\u06FF]/g) || []).length;
    const totalChars = content.replace(/\s/g, "").length;
    return (arabicChars / totalChars) > 0.3 ? "ar" : "en";
  }

  async normalize(parsed: ParsedContent): Promise<NormalizedContent> {
    const structure = parsed.structure as Record<string, unknown>;

    // Normalize based on content type
    let normalizedFields: Record<string, unknown> = {};

    if (structure.title || structure.author) {
      // Book-like content
      normalizedFields = {
        title: structure.title ? String(structure.title).normalize("NFC") : null,
        author: structure.author ? String(structure.author).normalize("NFC") : null,
        publisher: structure.publisher ? String(structure.publisher).normalize("NFC") : null,
        year: structure.year,
        isbn: structure.isbn ? String(structure.isbn).normalize("NFC") : null,
        chapters: Array.isArray(structure.chapters) ? structure.chapters.map(c => ({
          number: c.number,
          title: String(c.title).normalize("NFC"),
        })) : [],
      };
    } else if (structure.paragraphs) {
      // Article/text content
      normalizedFields = {
        paragraphs: Array.isArray(structure.paragraphs) ?
          structure.paragraphs.map((p: unknown) => String(p).normalize("NFC")) : [],
        headings: Array.isArray(structure.headings) ?
          structure.headings.map((h: unknown) => String(h).normalize("NFC")) : [],
        wordCount: structure.wordCount,
      };
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: parsed.url,
      title: parsed.title,
      content: parsed.content,
      normalizedFields,
      language: parsed.language,
      metadata: {
        ...parsed.metadata,
        normalizedAt: new Date().toISOString(),
      },
      normalizedAt: new Date(),
    };
  }

  async classify(normalized: NormalizedContent): Promise<ClassifiedContent> {
    const fields = normalized.normalizedFields as Record<string, unknown>;
    const sourceMeta = normalized.metadata.sourceMetadata as Record<string, unknown> || {};
    const contentTypes = (sourceMeta.contentTypes as string[]) || [];

    let domainType = "unknown";
    let confidence = 0.1;

    if (fields.title && fields.author && Array.isArray(fields.chapters) && fields.chapters.length > 0) {
      domainType = "book";
      confidence = 0.9;
    } else if (fields.paragraphs && Array.isArray(fields.paragraphs) && fields.paragraphs.length > 5) {
      domainType = "article";
      confidence = 0.7;
    } else if (contentTypes.includes("book")) {
      domainType = "book";
      confidence = 0.6;
    }

    // Check for specific Islamic content categories
    const text = JSON.stringify(fields).toLowerCase();
    if (text.includes("تفسير") || text.includes("tafsir")) {
      domainType = "tafsir";
      confidence = Math.max(confidence, 0.8);
    } else if (text.includes("حديث") || text.includes("hadith")) {
      domainType = "hadith";
      confidence = Math.max(confidence, 0.8);
    } else if (text.includes("سيرة") || text.includes("seerah") || text.includes("سيره")) {
      domainType = "seerah";
      confidence = Math.max(confidence, 0.8);
    } else if (text.includes("قصة") || text.includes("story") || text.includes("حكاية")) {
      domainType = "story";
      confidence = Math.max(confidence, 0.75);
    }

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: normalized.url,
      domainType,
      confidence,
      suggestedDomainId: domainType,
      metadata: {
        contentTypes,
        sourceName: sourceMeta.sourceName,
        detectedFields: Object.keys(fields),
      },
      classifiedAt: new Date(),
    };
  }

  async checkRights(classified: ClassifiedContent): Promise<RightsCheckedContent> {
    const sourceMeta = classified.metadata as Record<string, unknown>;
    const licenseInfo = sourceMeta.licenseInfo as Record<string, unknown> || {};

    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: classified.url,
      rightsStatus: (licenseInfo.status as RightsCheckedContent["rightsStatus"]) || "UNKNOWN",
      license: licenseInfo.license as string,
      attribution: licenseInfo.attribution as string,
      rightsMetadata: {
        licenseUrl: licenseInfo.licenseUrl,
        sourceName: sourceMeta.sourceName,
        requiresReview: licenseInfo.status === "PENDING",
      },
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
    // The domain type would be determined from the classified stage
    // For now, use a generic mapping
    return {
      id: uuidv4(),
      sourceId: this.sourceId,
      url: deduplicated.url,
      domainType: "content_entry",
      domainId: "general",
      domainData: { source: "web" },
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
      databaseIds: { knowledge_entries: 0 },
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

export const webContentConnector = new WebContentConnector();