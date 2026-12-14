export type HadithProviderIntegrationState =
  | "credential_blocked"
  | "external_reference_only";

export interface HadithProviderStatus {
  providerId: string;
  provider: string;
  integrationState: HadithProviderIntegrationState;
  rightsState: string;
  contentAvailability: string;
  credentialsRequired: boolean;
  credentialsConfigured: boolean;
  canonicalUrl: string;
  message: string;
}

export type HadithCorpusScope =
  /** Only the bundled development samples answer. */
  | "local_development_samples"
  /** A pinned public-domain corpus is mirrored in the database. */
  | "mirrored_corpus_plus_development_samples";

export interface HadithCorpusMirror {
  mirrored: boolean;
  /** How the server is storing content at all: a database, or none. */
  persistence: "postgres" | "memory";
  /** Recorded only when mirrored. */
  servedRecordCount?: number;
  bookCount?: number;
  /** Records whose edition publishes no grade - a real recorded value. */
  ungradedRecordCount?: number;
  dataset?: string;
  license?: string;
  sourceCommit?: string;
  /** Why the mirror is not answering, in plain terms. */
  reason?: string;
}

export interface HadithCorpusStatus {
  scope: HadithCorpusScope;
  collectionCount: number;
  localSampleCount: number;
  /**
   * A corpus is only "available" for the app once its editorial pass is done:
   * Arabic section names and grade reconciliation. Rights alone do not flip
   * this flag, so a mirrored corpus still reports false until that gate clears.
   */
  fullCorpusAvailable: false;
  fullCorpusBlocker: "editorial_review";
  mirror: HadithCorpusMirror;
  providers: HadithProviderStatus[];
}
