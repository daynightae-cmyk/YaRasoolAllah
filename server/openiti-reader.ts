import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Express } from "express";
import { z } from "zod";
import {
  OPENITI_RELEASE_COMMIT,
  digitalVersionRegistry,
  workRegistry,
} from "../shared/knowledge-registry.js";
import {
  getPinnedCatalogOpenItiTarget,
  getPinnedOpenItiArtifactUrl,
  isOpenItiReaderEligible,
  isOpenItiReaderWithinBudget,
  OpenItiReaderBudgetError,
  readBoundedUtf8,
} from "../shared/openiti-reader-policy.js";
import { providerResourceRegistry, rightsLedger } from "../shared/source-registry.js";
import { evaluateResourceUsage } from "../shared/source-governance.js";

const querySchema = z.object({
  versionId: z.string().trim().min(1).max(220).optional(),
  cursor: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(50000).default(2),
  full: z.enum(["0", "1", "true", "false"]).optional(),
});

const CACHE_TTL_MS = 30 * 60_000;
// Parsed OpenITI books can approach the 32 MiB budget each. Keeping only a
// few in memory bounds the server while still avoiding repeated downloads.
const CACHE_LIMIT = 3;
const PAGE_MARKER = /PageV\d{2}P\d{3}[AB]?/g;

type SegmentKind = "heading" | "paragraph";

interface ReaderSegment {
  index: number;
  kind: SegmentKind;
  text: string;
  locator: string | null;
}

interface ParsedBook {
  segments: ReaderSegment[];
  toc: Array<{ title: string; segmentIndex: number }>;
}

const cache = new Map<string, { expiresAt: number; parsed: ParsedBook }>();

function cleanInline(value: string) {
  return value
    .replace(PAGE_MARKER, " ")
    .replace(/~~/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseOpenIti(raw: string): ParsedBook {
  const splitter = "#META#Header#End#";
  const body = raw.includes(splitter) ? raw.slice(raw.indexOf(splitter) + splitter.length) : raw;
  const lines = body.replace(/\r/g, "").split("\n");
  const atoms: Array<{ kind: SegmentKind; text: string; locator: string | null }> = [];
  let paragraph = "";
  let locator: string | null = null;

  const flushParagraph = () => {
    const text = cleanInline(paragraph);
    if (text) atoms.push({ kind: "paragraph", text, locator });
    paragraph = "";
  };

  for (const rawLine of lines) {
    const markers = rawLine.match(PAGE_MARKER);
    if (markers?.length) locator = markers[markers.length - 1];

    const line = rawLine.replace(PAGE_MARKER, "").trim();
    if (!line) {
      flushParagraph();
      continue;
    }

    const heading = line.match(/^###\s+\|+\s*(.*)$/);
    if (heading) {
      flushParagraph();
      const title = cleanInline(heading[1]);
      if (title) atoms.push({ kind: "heading", text: title, locator });
      continue;
    }

    if (/^#META#/.test(line) || /^######?OpenITI#/.test(line)) continue;

    if (/^#\s+/.test(line)) {
      flushParagraph();
      paragraph = line.replace(/^#\s+/, "");
      continue;
    }

    if (/^~~/.test(line)) {
      paragraph += ` ${line.replace(/^~~\s*/, "")}`;
      continue;
    }

    paragraph += ` ${line.replace(/^#+\s*/, "")}`;
  }
  flushParagraph();

  const segments: ReaderSegment[] = [];
  let buffer = "";
  let bufferLocator: string | null = null;

  const flushBuffer = () => {
    const text = cleanInline(buffer);
    if (!text) return;
    segments.push({ index: segments.length, kind: "paragraph", text, locator: bufferLocator });
    buffer = "";
    bufferLocator = null;
  };

  for (const atom of atoms) {
    if (atom.kind === "heading") {
      flushBuffer();
      segments.push({ index: segments.length, ...atom });
      continue;
    }
    if (!buffer) bufferLocator = atom.locator;
    if (buffer.length + atom.text.length > 2200) flushBuffer();
    if (!buffer) bufferLocator = atom.locator;
    buffer += `${buffer ? "\n\n" : ""}${atom.text}`;
  }
  flushBuffer();

  const toc = segments
    .filter((segment) => segment.kind === "heading")
    .slice(0, 180)
    .map((segment) => ({ title: segment.text, segmentIndex: segment.index }));

  return { segments, toc };
}

async function loadParsedSource(cacheKey: string, rawUrl: string): Promise<ParsedBook> {
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.parsed;

  const response = await fetch(rawUrl, {
    signal: AbortSignal.timeout(30_000),
    headers: {
      Accept: "text/plain",
      "User-Agent": "YaRasoolAllah/0.1 (historical OpenITI reading desk)",
    },
  });
  if (!response.ok) throw new Error(`OpenITI HTTP ${response.status}`);

  // The decoding ceiling is enforced on the stream, not on the compressed
  // `content-length` header.
  const raw = await readBoundedUtf8(response);

  const parsed = parseOpenIti(raw);
  if (!parsed.segments.length) throw new Error("OpenITI artifact contains no readable segments");

  if (cache.size >= CACHE_LIMIT) {
    const firstKey = cache.keys().next().value as string | undefined;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(cacheKey, { parsed, expiresAt: Date.now() + CACHE_TTL_MS });
  return parsed;
}

async function loadParsedBook(version: (typeof digitalVersionRegistry)[number]): Promise<ParsedBook> {
  if (!isOpenItiReaderWithinBudget(version)) throw new OpenItiReaderBudgetError();
  const rawUrl = getPinnedOpenItiArtifactUrl(version);
  if (!rawUrl) throw new Error("OpenITI version is not pinned to the governed release");
  return loadParsedSource(version.versionId, rawUrl);
}

/**
 * Catalog-backed reader targets.
 *
 * The shipped 9k-work OpenITI catalog is the library's real corpus. Its rows
 * are readable only through the shared pinned-release policy: cleared rights,
 * structured text format, importable reading flag, and an OpenITI RELEASE
 * artifact path that is rebuilt against the immutable commit (never the
 * floating tag in the catalog URL). The parsed book is cached exactly like a
 * registry version and goes through the same 32 MiB streaming budget.
 */
interface CatalogDigitalRecord {
  id?: string;
  fileUrl?: string | null;
  format?: string;
  rights?: string;
  reading?: string;
  searchableText?: boolean;
}

interface CatalogWorkRecord {
  id: string;
  titleAr?: string | null;
  titleEn?: string | null;
  authorAr?: string | null;
  authorEn?: string | null;
  openitiUri?: string | null;
  status?: string;
  digital?: CatalogDigitalRecord | null;
}

let catalogIndexPromise: Promise<Map<string, CatalogWorkRecord>> | null = null;

function loadCatalogIndex(): Promise<Map<string, CatalogWorkRecord>> {
  if (!catalogIndexPromise) {
    catalogIndexPromise = (async () => {
      const file = join(process.cwd(), "client", "public", "data", "library-catalog.v1.json");
      const raw = await readFile(file, "utf8");
      const parsed = JSON.parse(raw) as { works?: CatalogWorkRecord[] };
      const index = new Map<string, CatalogWorkRecord>();
      for (const work of parsed.works ?? []) {
        if (!work || typeof work.id !== "string") continue;
        index.set(work.id, work);
        if (work.digital?.id) index.set(work.digital.id, work);
        if (work.openitiUri) index.set(work.openitiUri, work);
      }
      return index;
    })().catch((error) => {
      catalogIndexPromise = null;
      throw error;
    });
  }
  return catalogIndexPromise;
}

interface ResolvedReaderTarget {
  work: {
    workId: string;
    title: string;
    author: string;
    scholarlyReviewStatus: string;
  };
  version: {
    versionId: string;
    openitiUri: string;
    releaseCommit: string;
    sourceUrl: string;
    metadataUrl: string;
    rightsState: string;
  };
  cacheKey: string;
  rawUrl: string;
  load: () => Promise<ParsedBook>;
}

function resolveRegistryTarget(workId: string, versionId?: string): ResolvedReaderTarget | "not_found" | "not_readable" {
  const work = workRegistry.find((item) => item.workId === workId);
  if (!work) return "not_found";
  const readableVersions = digitalVersionRegistry.filter(
    (version) =>
      version.workId === work.workId &&
      isOpenItiReaderEligible(version) &&
      isOpenItiReaderWithinBudget(version),
  );
  const requestedUri = versionId ? catalogVersionUri(versionId) ?? versionId : null;
  const version = versionId
    ? readableVersions.find((item) => item.versionId === versionId || item.openitiUri === requestedUri)
    : readableVersions[0];
  if (!version) return "not_readable";
  const rawUrl = getPinnedOpenItiArtifactUrl(version);
  if (!rawUrl) return "not_readable";
  return {
    work: {
      workId: work.workId,
      title: work.titleAr,
      author: work.authorAr,
      scholarlyReviewStatus: work.scholarlyReviewStatus,
    },
    version: {
      versionId: version.versionId,
      openitiUri: version.openitiUri,
      releaseCommit: version.releaseCommit,
      sourceUrl: version.sourceUrl,
      metadataUrl: version.versionMetadataUrl,
      rightsState: version.rightsState,
    },
    cacheKey: version.versionId,
    rawUrl,
    load: () => loadParsedBook(version),
  };
}

async function resolveCatalogTarget(
  key: string,
  requestedVersionId?: string,
): Promise<ResolvedReaderTarget | "not_found" | "not_readable"> {
  const index = await loadCatalogIndex();
  const work = index.get(key);
  if (!work) return "not_found";

  // A requested version id must name this work's own edition; unknown ids fail
  // closed rather than silently opening a different edition.
  if (requestedVersionId && work.digital?.id && requestedVersionId !== work.digital.id) {
    const digitalUri = catalogVersionUri(work.digital.id);
    if (requestedVersionId !== digitalUri) return "not_readable";
  }

  const target = getPinnedCatalogOpenItiTarget({
    digital: work.digital
      ? {
          fileUrl: work.digital.fileUrl ?? null,
          format: work.digital.format ?? "",
          rights: work.digital.rights ?? "",
          reading: work.digital.reading,
          searchableText: work.digital.searchableText,
        }
      : null,
  });
  if (!target) return "not_readable";

  const versionId = work.digital?.id || `openiti_dv_${work.openitiUri ?? work.id}`;
  const openitiUri = catalogVersionUri(versionId) ?? work.openitiUri ?? work.id;
  const directory = dirname(target.artifactPath).replace(/\\/g, "/");
  const releaseBase = `https://github.com/OpenITI/RELEASE/blob/${OPENITI_RELEASE_COMMIT}`;
  const sourceUrl = `${releaseBase}/${target.artifactPath}`;
  const metadataUrl = `${releaseBase}/${directory}/${openitiUri}.yml`;

  return {
    work: {
      workId: work.id,
      title: work.titleAr || work.titleEn || "",
      author: work.authorAr || work.authorEn || "",
      scholarlyReviewStatus: "scholarly_review_pending",
    },
    version: {
      versionId,
      openitiUri,
      releaseCommit: target.releaseCommit,
      sourceUrl,
      metadataUrl,
      rightsState: work.digital?.rights ?? "CLEARED_WITH_ATTRIBUTION",
    },
    cacheKey: versionId,
    rawUrl: target.rawUrl,
    load: () => loadParsedSource(versionId, target.rawUrl),
  };
}

function catalogVersionUri(versionId: string): string | null {
  const prefix = "openiti_dv_";
  return versionId.startsWith(prefix) ? versionId.slice(prefix.length) : null;
}

export function registerOpenItiReaderRoutes(app: Express) {
  app.get("/api/content/library/read/:workId", async (req, res) => {
    const query = querySchema.safeParse(req.query);
    if (!query.success) return res.status(400).json({ message: "طلب القراءة غير صالح." });

    let resolved: ResolvedReaderTarget | "not_found" | "not_readable";
    try {
      resolved = resolveRegistryTarget(req.params.workId, query.data.versionId);
      if (resolved === "not_found") {
        resolved = await resolveCatalogTarget(req.params.workId, query.data.versionId);
      }
    } catch {
      return res.status(503).json({ message: "تعذر تحميل فهرس المكتبة الآن. حاول مرة أخرى." });
    }

    if (resolved === "not_found") {
      return res.status(404).json({ message: "سجل الكتاب غير موجود." });
    }
    if (resolved === "not_readable") {
      return res.status(409).json({
        message: "لا توجد نسخة نصية مسموح بعرضها داخل المنصة لهذا العمل.",
        availability: "catalog_only",
      });
    }

    // Registry works additionally pass the curated resource-rights gate; the
    // catalog path already passed the shared pinned-release policy resolver.
    if (workRegistry.some((item) => item.workId === resolved.work.workId)) {
      const resource = providerResourceRegistry.find(
        (item) => item.resourceId === "resource-openiti-historical-texts-pinned",
      );
      const rights = resource
        ? rightsLedger.find((item) => item.rightsId === resource.rightsId)
        : undefined;
      if (!resource || !rights) {
        return res.status(503).json({ message: "سجل حقوق القراءة غير مكتمل." });
      }

      const gate = evaluateResourceUsage(resource, rights, "full_text", "production");
      if (!gate.allowed) {
        return res.status(403).json({ message: gate.reason });
      }
    }

    try {
      const parsed = await resolved.load();
      const full = query.data.full === "1" || query.data.full === "true";
      const cursor = Math.min(query.data.cursor, Math.max(0, parsed.segments.length - 1));
      const end = Math.min(parsed.segments.length, cursor + query.data.limit);
      const segments = full ? parsed.segments : parsed.segments.slice(cursor, end);

      return res.json({
        work: resolved.work,
        version: { ...resolved.version, rawUrl: resolved.rawUrl },
        reader: {
          cursor: full ? 0 : cursor,
          nextCursor: full ? null : end < parsed.segments.length ? end : null,
          previousCursor: full ? null : cursor > 0 ? Math.max(0, cursor - query.data.limit) : null,
          totalSegments: parsed.segments.length,
          segments,
          toc: parsed.toc,
          numbering: "digital_segments_not_print_pages",
        },
        attribution: "Open Islamicate Texts Initiative (OpenITI) — pinned RELEASE commit",
        rightsUrl: "https://openiti.org/docs/Copyright_Questions.html",
      });
    } catch (error) {
      if (error instanceof OpenItiReaderBudgetError) {
        return res.status(413).json({
          message: "حجم النسخة يتجاوز حد القارئ الداخلي المحدود. يبقى سجل الكتاب وروابط المصدر متاحين.",
          availability: "full_text_cleared",
          readerState: "exceeds_reader_budget",
        });
      }
      return res.status(503).json({
        message: "تعذر تحميل النص المثبت من OpenITI الآن. سجل الكتاب وروابط المصدر ما زالت متاحة.",
      });
    }
  });
}
