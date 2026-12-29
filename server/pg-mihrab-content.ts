/**
 * Mihrab governed content — PostgreSQL repository (production backend).
 *
 * Serves the 0019 content tables seeded from the single-source catalogs in
 * `shared/mihrab-content.ts` (upserted idempotently on first use, the same
 * pattern as the kids badge catalog): mh_adhkar_items, mh_ruqyah_evidence
 * and mh_content_registry. Verse TEXT is never stored — rows carry
 * surah/ayah references and the client fetches text from the governed
 * corpus, exactly as the pages always have.
 *
 * Fail-closed: query errors propagate to the route (5xx).
 */
import type { PoolClient } from "pg";
import { getDbPool } from "./db.js";
import {
  MIHRAB_CONTENT_SOURCE,
  MIHRAB_REGISTRY_SEED,
  RUQYAH_INTENTS,
  RUQYAH_VERSES_CATALOG,
  SHIELD_DHIKR_CATALOG,
  type RegistrySeedEntry,
} from "../shared/mihrab-content.js";
import type {
  AdhkarRow,
  MihrabContentStore,
  RegistryRow,
  RuqyahRow,
} from "./mihrab-content.js";

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

interface AdhkarDbRow {
  key: string;
  category: string;
  title_ar: string;
  body_ar: string | null;
  surah_number: number | null;
  ayah_from: number | null;
  ayah_to: number | null;
  repeat_count: number;
  gate: string | null;
  source_name: string;
  source_ref: string | null;
  grading: string | null;
  status: string;
  sort_order: number;
}

interface RuqyahDbRow {
  item_key: string;
  title_ar: string;
  intent: string;
  body_ar: string | null;
  quran_ref: string | null;
  evidence_kind: string;
  source_name: string;
  source_ref: string | null;
  grading: string | null;
  status: string;
  sort_order: number;
}

interface RegistryDbRow {
  id: number;
  kind: string;
  ref_table: string;
  ref_id: string;
  status: string;
  source_name: string | null;
  source_ref: string | null;
  license: string | null;
  reviewed_by: number | null;
  reviewed_at: unknown;
  review_notes: string | null;
  created_at: unknown;
  updated_at: unknown;
}

const toAdhkar = (row: AdhkarDbRow): AdhkarRow => ({
  key: row.key,
  category: row.category,
  titleAr: row.title_ar,
  bodyAr: row.body_ar,
  surahNumber: row.surah_number,
  ayahFrom: row.ayah_from,
  ayahTo: row.ayah_to,
  repeatCount: row.repeat_count,
  gate: row.gate,
  sourceName: row.source_name,
  sourceRef: row.source_ref,
  grading: row.grading,
  status: row.status,
  sortOrder: row.sort_order,
});

const toRuqyah = (row: RuqyahDbRow): RuqyahRow => ({
  itemKey: row.item_key,
  titleAr: row.title_ar,
  intent: row.intent,
  bodyAr: row.body_ar,
  quranRef: row.quran_ref,
  evidenceKind: row.evidence_kind,
  sourceName: row.source_name,
  sourceRef: row.source_ref,
  grading: row.grading,
  status: row.status,
  sortOrder: row.sort_order,
});

const toRegistry = (row: RegistryDbRow): RegistryRow => ({
  id: row.id,
  kind: row.kind,
  refTable: row.ref_table,
  refId: row.ref_id,
  status: row.status,
  sourceName: row.source_name,
  sourceRef: row.source_ref,
  license: row.license,
  reviewedBy: row.reviewed_by,
  reviewedAt: iso(row.reviewed_at),
  reviewNotes: row.review_notes,
  createdAt: iso(row.created_at) ?? "",
  updatedAt: iso(row.updated_at) ?? iso(row.created_at) ?? "",
});

function registrySeedRows(): RegistrySeedEntry[] {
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

export class PgMihrabContentStore implements MihrabContentStore {
  private catalogReady: Promise<void> | null = null;

  private async withClient<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getDbPool().connect();
    try {
      return await run(client);
    } finally {
      client.release();
    }
  }

  private async upsertCatalogs(client: PoolClient): Promise<void> {
    for (const [index, item] of SHIELD_DHIKR_CATALOG.entries()) {
      await client.query(
        `INSERT INTO mh_adhkar_items
           (key, category, title_ar, body_ar, surah_number, ayah_from, ayah_to,
            repeat_count, gate, source_name, source_ref, grading, status, sort_order)
         VALUES ($1, $2, $3, NULL, $4, $5, $5, 1, NULL, $6, $7, NULL, 'verified', $8)
         ON CONFLICT (key) DO UPDATE SET
           category = EXCLUDED.category, title_ar = EXCLUDED.title_ar,
           surah_number = EXCLUDED.surah_number, ayah_from = EXCLUDED.ayah_from,
           ayah_to = EXCLUDED.ayah_to, source_name = EXCLUDED.source_name,
           source_ref = EXCLUDED.source_ref, status = EXCLUDED.status,
           sort_order = EXCLUDED.sort_order`,
        [
          item.id,
          item.category,
          item.titleAr,
          item.surah,
          item.ayah,
          MIHRAB_CONTENT_SOURCE,
          `${item.surah}:${item.ayah}`,
          index,
        ],
      );
    }
    for (const [index, verse] of RUQYAH_VERSES_CATALOG.entries()) {
      const intents = RUQYAH_INTENTS[verse.id] ?? [];
      for (const intent of intents) {
        await client.query(
          `INSERT INTO mh_ruqyah_evidence
             (item_key, title_ar, intent, body_ar, quran_ref, evidence_kind,
              source_name, source_ref, status, sort_order)
           VALUES ($1, $2, $3, NULL, $4, 'quran', $5, $4, 'verified', $6)
           ON CONFLICT (item_key, intent) DO UPDATE SET
             title_ar = EXCLUDED.title_ar, quran_ref = EXCLUDED.quran_ref,
             evidence_kind = EXCLUDED.evidence_kind, source_name = EXCLUDED.source_name,
             source_ref = EXCLUDED.source_ref, status = EXCLUDED.status,
             sort_order = EXCLUDED.sort_order`,
          [verse.id, verse.label, intent, `${verse.surah}:${verse.ayah}`, MIHRAB_CONTENT_SOURCE, index],
        );
      }
    }
    for (const entry of registrySeedRows()) {
      await client.query(
        `INSERT INTO mh_content_registry (kind, ref_table, ref_id, status, source_name, source_ref, license)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (ref_table, ref_id) DO UPDATE SET
           kind = EXCLUDED.kind, status = EXCLUDED.status,
           source_name = EXCLUDED.source_name, source_ref = EXCLUDED.source_ref,
           license = EXCLUDED.license`,
        [entry.kind, entry.refTable, entry.refId, entry.status, entry.sourceName, entry.sourceRef, entry.license],
      );
    }
  }

  private catalog(client: PoolClient): Promise<void> {
    if (!this.catalogReady) {
      this.catalogReady = this.upsertCatalogs(client).catch((error: unknown) => {
        this.catalogReady = null;
        throw error;
      });
    }
    return this.catalogReady;
  }

  async listAdhkar(category?: string): Promise<AdhkarRow[]> {
    return this.withClient(async (client) => {
      await this.catalog(client);
      const { rows } = await client.query<AdhkarDbRow>(
        `SELECT key, category, title_ar, body_ar, surah_number, ayah_from, ayah_to,
                repeat_count, gate, source_name, source_ref, grading, status, sort_order
           FROM mh_adhkar_items
          WHERE status = 'verified' AND ($1::text IS NULL OR category = $1)
          ORDER BY sort_order ASC, key ASC`,
        [category ?? null],
      );
      return rows.map(toAdhkar);
    });
  }

  async listRuqyah(intent?: string): Promise<RuqyahRow[]> {
    return this.withClient(async (client) => {
      await this.catalog(client);
      const { rows } = await client.query<RuqyahDbRow>(
        `SELECT item_key, title_ar, intent, body_ar, quran_ref, evidence_kind,
                source_name, source_ref, grading, status, sort_order
           FROM mh_ruqyah_evidence
          WHERE status = 'verified' AND ($1::text IS NULL OR intent = $1)
          ORDER BY sort_order ASC, item_key ASC, intent ASC`,
        [intent ?? null],
      );
      return rows.map(toRuqyah);
    });
  }

  async listRegistry(opts: { kind?: string; status?: string }): Promise<RegistryRow[]> {
    return this.withClient(async (client) => {
      await this.catalog(client);
      const { rows } = await client.query<RegistryDbRow>(
        `SELECT id, kind, ref_table, ref_id, status, source_name, source_ref, license,
                reviewed_by, reviewed_at, review_notes, created_at, updated_at
           FROM mh_content_registry
          WHERE ($1::text IS NULL OR kind = $1) AND ($2::text IS NULL OR status = $2)
          ORDER BY kind ASC, ref_table ASC, ref_id ASC`,
        [opts.kind ?? null, opts.status ?? null],
      );
      return rows.map(toRegistry);
    });
  }
}
