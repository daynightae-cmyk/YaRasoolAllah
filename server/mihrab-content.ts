/**
 * Mihrab governed content — adhkar, ruqyah evidence and the content
 * registry, served from the 0019 tables seeded by the single-source
 * catalogs in `shared/mihrab-content.ts`.
 *
 * Routes:
 *   GET /api/mihrab/adhkar?category=    (public, verified rows only)
 *   GET /api/mihrab/ruqyah?intent=      (public, verified rows only)
 *   GET /api/mihrab/registry?kind=&status=  (signed-in; governance view)
 *
 * Public reads are fixed to status='verified' — needs_review material is
 * never served to anonymous clients. Verse text is never stored: rows
 * carry surah:ayah references and pages fetch text from the governed
 * corpus, as they always have.
 *
 * Persistence mirrors the sibling stores: Pg fail-closed in postgres
 * mode; the JSON store derives its answers directly from the shared
 * catalogs (dev/CI — the catalogs ARE the seed in both modes).
 * Recitation streams deliberately stay behind the shipped governed
 * /api/content/audio routes; the registry records that asset's posture
 * instead of mirroring a stale copy into mh_recitations.
 */
import type { Express, NextFunction, Request, Response } from "express";
import { getPersistenceMode } from "./env.js";
import {
  MIHRAB_CONTENT_SOURCE,
  MIHRAB_REGISTRY_SEED,
  RUQYAH_INTENTS,
  RUQYAH_VERSES_CATALOG,
  SHIELD_DHIKR_CATALOG,
  type RegistrySeedEntry,
} from "../shared/mihrab-content.js";

/* ------------------------------------------------------------------ */
/* Row types                                                           */
/* ------------------------------------------------------------------ */

export interface AdhkarRow {
  key: string;
  category: string;
  titleAr: string;
  bodyAr: string | null;
  surahNumber: number | null;
  ayahFrom: number | null;
  ayahTo: number | null;
  repeatCount: number;
  gate: string | null;
  sourceName: string;
  sourceRef: string | null;
  grading: string | null;
  status: string;
  sortOrder: number;
}

export interface RuqyahRow {
  itemKey: string;
  titleAr: string;
  intent: string;
  bodyAr: string | null;
  quranRef: string | null;
  evidenceKind: string;
  sourceName: string;
  sourceRef: string | null;
  grading: string | null;
  status: string;
  sortOrder: number;
}

export interface RegistryRow {
  id: number;
  kind: string;
  refTable: string;
  refId: string;
  status: string;
  sourceName: string | null;
  sourceRef: string | null;
  license: string | null;
  reviewedBy: number | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MihrabContentStore {
  listAdhkar(category?: string): Promise<AdhkarRow[]>;
  listRuqyah(intent?: string): Promise<RuqyahRow[]>;
  listRegistry(opts: { kind?: string; status?: string }): Promise<RegistryRow[]>;
}

/** The full registry seed (catalog-generated rows + static entries). */
export function registrySeedRows(): RegistrySeedEntry[] {
  const adhkar = SHIELD_DHIKR_CATALOG.map((item) => ({
    kind: "adhkar",
    refTable: "mh_adhkar_items",
    refId: item.id,
    status: "verified",
    sourceName: MIHRAB_CONTENT_SOURCE,
    sourceRef: `${item.surah}:${item.ayah}`,
    license: null,
  }));
  const ruqyah = RUQYAH_VERSES_CATALOG.map((verse) => ({
    kind: "ruqyah",
    refTable: "mh_ruqyah_evidence",
    refId: verse.id,
    status: "verified",
    sourceName: MIHRAB_CONTENT_SOURCE,
    sourceRef: `${verse.surah}:${verse.ayah}`,
    license: null,
  }));
  return [...adhkar, ...ruqyah, ...MIHRAB_REGISTRY_SEED];
}

/* ------------------------------------------------------------------ */
/* Catalog-derived store (dev/CI)                                      */
/* ------------------------------------------------------------------ */

export class JsonMihrabContentStore implements MihrabContentStore {
  async listAdhkar(category?: string): Promise<AdhkarRow[]> {
    return SHIELD_DHIKR_CATALOG.filter((item) => !category || item.category === category).map(
      (item) => ({
        key: item.id,
        category: item.category,
        titleAr: item.titleAr,
        bodyAr: null,
        surahNumber: item.surah,
        ayahFrom: item.ayah,
        ayahTo: item.ayah,
        repeatCount: 1,
        gate: null,
        sourceName: MIHRAB_CONTENT_SOURCE,
        sourceRef: `${item.surah}:${item.ayah}`,
        grading: null,
        status: "verified",
        sortOrder: SHIELD_DHIKR_CATALOG.indexOf(item),
      }),
    );
  }

  async listRuqyah(intent?: string): Promise<RuqyahRow[]> {
    const rows: RuqyahRow[] = [];
    for (const [index, verse] of RUQYAH_VERSES_CATALOG.entries()) {
      for (const rowIntent of RUQYAH_INTENTS[verse.id] ?? []) {
        if (intent && rowIntent !== intent) continue;
        rows.push({
          itemKey: verse.id,
          titleAr: verse.label,
          intent: rowIntent,
          bodyAr: null,
          quranRef: `${verse.surah}:${verse.ayah}`,
          evidenceKind: "quran",
          sourceName: MIHRAB_CONTENT_SOURCE,
          sourceRef: `${verse.surah}:${verse.ayah}`,
          grading: null,
          status: "verified",
          sortOrder: index,
        });
      }
    }
    return rows.sort(
      (a, b) => a.sortOrder - b.sortOrder || a.itemKey.localeCompare(b.itemKey) || a.intent.localeCompare(b.intent),
    );
  }

  async listRegistry(opts: { kind?: string; status?: string }): Promise<RegistryRow[]> {
    return registrySeedRows()
      .filter((entry) => (!opts.kind || entry.kind === opts.kind) && (!opts.status || entry.status === opts.status))
      .sort(
        (a, b) =>
          a.kind.localeCompare(b.kind) || a.refTable.localeCompare(b.refTable) || a.refId.localeCompare(b.refId),
      )
      .map((entry, index) => ({
        id: index + 1,
        kind: entry.kind,
        refTable: entry.refTable,
        refId: entry.refId,
        status: entry.status,
        sourceName: entry.sourceName,
        sourceRef: entry.sourceRef,
        license: entry.license,
        reviewedBy: null,
        reviewedAt: null,
        reviewNotes: null,
        createdAt: "",
        updatedAt: "",
      }));
  }
}

/* ------------------------------------------------------------------ */
/* Store selection (mirrors the sibling mihrab/kids stores)            */
/* ------------------------------------------------------------------ */

let jsonStore: JsonMihrabContentStore | null = null;

function jsonSingleton(): JsonMihrabContentStore {
  if (!jsonStore) jsonStore = new JsonMihrabContentStore();
  return jsonStore;
}

let injectedStore: MihrabContentStore | null = null;
let pgStorePromise: Promise<MihrabContentStore> | null = null;

async function resolveStore(): Promise<MihrabContentStore> {
  if (injectedStore) return injectedStore;
  if (getPersistenceMode() === "postgres") {
    if (!pgStorePromise) {
      pgStorePromise = import("./pg-mihrab-content.js").then((module) => new module.PgMihrabContentStore());
    }
    return pgStorePromise;
  }
  return jsonSingleton();
}

/** Test hook: point the routes at a custom store (or null to restore). */
export function setMihrabContentStore(store: MihrabContentStore | null): void {
  injectedStore = store;
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

const wrap = (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res).catch(next);
  };

export function registerMihrabContentRoutes(
  app: Express,
  authenticateToken: (req: Request, res: Response, next: NextFunction) => void,
): void {
  // Public governed reads (verified rows only — fixed in the stores).
  app.get(
    "/api/mihrab/adhkar",
    wrap(async (req, res) => {
      const store = await resolveStore();
      const category = typeof req.query.category === "string" ? req.query.category : undefined;
      const items = await store.listAdhkar(category);
      return res.json({ items });
    }),
  );

  app.get(
    "/api/mihrab/ruqyah",
    wrap(async (req, res) => {
      const store = await resolveStore();
      const intent = typeof req.query.intent === "string" ? req.query.intent : undefined;
      const items = await store.listRuqyah(intent);
      return res.json({ items });
    }),
  );

  // Registry is a governance view: signed-in only, status-filterable.
  app.get(
    "/api/mihrab/registry",
    authenticateToken,
    wrap(async (req, res) => {
      const store = await resolveStore();
      const kind = typeof req.query.kind === "string" ? req.query.kind : undefined;
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const entries = await store.listRegistry({ kind, status });
      return res.json({ entries });
    }),
  );
}
