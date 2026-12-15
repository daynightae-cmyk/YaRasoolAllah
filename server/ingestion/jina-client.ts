/**
 * Jina AI Client for content discovery and extraction.
 * Uses Jina AI's public search (s.jina.ai) and reader (r.jina.ai) endpoints.
 * No API key required for basic usage.
 */

import { assertSafeSourceUrl } from "../../shared/ssrf-guard.js";

export interface JinaSearchResult {
  title: string;
  url: string;
  description: string;
  content: string;
  finalUrl: string;
  metadata: Record<string, unknown>;
  external: Record<string, unknown>;
  httpStatus: number;
  usage: { tokens: number };
}

export interface JinaReaderResult {
  title: string;
  description: string;
  url: string;
  finalUrl: string;
  content: string;
  metadata: Record<string, unknown>;
}

export interface JinaSearchResponse {
  code: number;
  status: number;
  data: JinaSearchResult[];
}

export interface JinaReaderResponse {
  code: number;
  status: number;
  data: JinaReaderResult;
}

export class JinaClient {
  private readonly apiKey: string;
  private readonly searchBaseUrl = "https://s.jina.ai";
  private readonly readerBaseUrl = "https://r.jina.ai";

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? process.env.JINA_API_KEY ?? "";
  }

  /**
   * Search the web using Jina AI Search API (public endpoint).
   * @param query Search query
   * @param num Number of results (default: 10)
   * @returns Array of search results
   */
  async search(query: string, num = 10): Promise<JinaSearchResult[]> {
    const encodedQuery = encodeURIComponent(query);
    const url = `${this.searchBaseUrl}/${encodedQuery}&num=${num}`;

    const headers: Record<string, string> = {
      "Accept": "application/json",
    };

    if (this.apiKey) {
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }

    const response = await fetch(url, { headers });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Jina Search API error ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    return data.data ?? data ?? [];
  }

  /**
   * Extract content from a URL using Jina AI Reader API (public endpoint).
   * @param url URL to extract content from
   * @returns Extracted content with metadata
   */
  async read(url: string): Promise<JinaReaderResult> {
    // The reader endpoint fetches the target server-side, so an unvalidated
    // target would let a crafted source reach internal hosts through Jina.
    // Validate before handing the address to the third party.
    const safe = assertSafeSourceUrl(url);
    const encodedUrl = encodeURIComponent(safe.toString());
    const requestUrl = `${this.readerBaseUrl}/${encodedUrl}?format=json`;

    const headers: Record<string, string> = {
      "Accept": "application/json",
    };

    if (this.apiKey) {
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }

    const response = await fetch(requestUrl, { headers });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Jina Reader API error ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    return data.data ?? data;
  }

  /**
   * Search and then read the top results.
   * @param query Search query
   * @param num Number of results to fetch and read
   * @returns Array of search results with full content
   */
  async searchAndRead(query: string, num = 5): Promise<Array<JinaSearchResult & { fullContent?: string }>> {
    const results = await this.search(query, num);
    const enriched = await Promise.all(
      results.map(async (result) => {
        try {
          const readerResult = await this.read(result.url);
          return { ...result, fullContent: readerResult.content };
        } catch {
          return result;
        }
      })
    );
    return enriched;
  }
}

export const jinaClient = new JinaClient();