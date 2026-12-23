/**
 * «محراب النور» — المكتبة الصوتية (B11) — API contract.
 *
 * `GET /api/content/audio/library` returns ONLY sources whose permission is
 * `terms_allow` or `written_permission` (migrations/0019_mihrab_core.sql
 * forbids stream/embed/offline flags otherwise). Unapproved sources are
 * absent from the response — never "قريبًا" and never "تحت المراجعة".
 *
 * Field names are deliberately Arabic-only (reciterNameAr, nameAr): the
 * /mihrab/audio route declares `arabic_only` content and the content-language
 * scanner rejects *En/*Fr/*Ur fields anywhere in its import closure.
 *
 * Attribution is non-null for every approved source: the 0019 CHECK constraint
 * requires `permission_evidence`, `checked_on` and `attribution` whenever
 * permission is approved, and the endpoint projects it unchanged. No stream
 * URL is invented here — track URLs only ever come from `mh_recitation_tracks`
 * / the provider catalog, and the client may never autoplay.
 */

export type AudioPermission = "terms_allow" | "written_permission";

export interface ApprovedAudioRecitation {
  /** `mh_recitations.id` — stable, used as the player's recitation key. */
  id: number;
  /** Provider-side identifier (e.g. MP3Quran `81:81`). */
  externalId: string;
  reciterNameAr: string;
  /** حفص / ورش / قالون … */
  riwaya: string;
  /** murattal | muallim | mujawwad — null when the source does not say. */
  style: string | null;
  /** https-only provider base URL (mh_recitations CHECK). */
  serverUrl: string;
  /** Surah numbers the source advertises (int[] from 0019). */
  surahList: number[];
  /** Embed page URL, present only when the source allows embedding. */
  embedUrl: string | null;
  isDefault: boolean;
  /** Surah numbers with at least one verified track row. */
  availableSurahs: number[];
  /** Number of `mh_recitation_tracks` rows for this recitation. */
  trackCount: number;
}

export interface ApprovedAudioSource {
  /** Stable source key (e.g. `mp3quran`). */
  key: string;
  nameAr: string;
  homepageUrl: string;
  termsUrl: string | null;
  permission: AudioPermission;
  /** Rights re-check date (ISO yyyy-mm-dd), from 0019 `checked_on`. */
  checkedOn: string | null;
  /** Mandatory attribution line for player and embed surfaces. */
  attribution: string;
  streamAllowed: boolean;
  embedAllowed: boolean;
  offlineAllowed: boolean;
  recitations: ApprovedAudioRecitation[];
}

/** Full response payload of `GET /api/content/audio/library`. */
export type ApprovedAudioLibrary = ApprovedAudioSource[];
