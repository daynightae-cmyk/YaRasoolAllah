import type { Express } from "express";
import {
  HADITH_COLLECTIONS,
  HADITH_DEVELOPMENT_SAMPLES,
} from "../client/src/data/hadithData.js";
import { readMirrorState } from "./content-mirror/mirror-store.js";
import { providerPolicyRegistry } from "../shared/knowledge-registry.js";
import { providerResourceRegistry } from "../shared/source-registry.js";
import type {
  HadithCorpusStatus,
  HadithProviderStatus,
} from "../shared/hadith.js";

export async function getHadithCorpusStatus(): Promise<HadithCorpusStatus> {
  const providers: HadithProviderStatus[] = providerPolicyRegistry
    .filter((policy) => policy.domain === "hadith")
    .map((policy) => {
      const resource = providerResourceRegistry.find(
        (candidate) => candidate.provider === policy.provider,
      );
      return {
        providerId: policy.providerId,
        provider: policy.provider,
        integrationState: policy.credentialsRequired
          ? "credential_blocked"
          : "external_reference_only",
        rightsState: policy.rightsState,
        contentAvailability: policy.contentAvailability,
        credentialsRequired: policy.credentialsRequired,
        credentialsConfigured: resource?.credentialsConfigured ?? false,
        canonicalUrl: policy.canonicalUrl,
        message: policy.productionUse,
      };
    });

  const mirror = await readMirrorState();
  const mirrored = mirror.mirrored === true && (mirror.counts?.corpusRecords ?? 0) > 0;

  return {
    scope: mirrored ? "mirrored_corpus_plus_development_samples" : "local_development_samples",
    collectionCount: HADITH_COLLECTIONS.length,
    localSampleCount: HADITH_DEVELOPMENT_SAMPLES.length,
    fullCorpusAvailable: false,
    fullCorpusBlocker: "editorial_review",
    mirror: {
      mirrored,
      persistence: mirror.persistence,
      ...(mirrored
        ? {
            servedRecordCount: mirror.counts?.corpusRecords ?? 0,
            bookCount: mirror.counts?.corpusBooks ?? 0,
            ungradedRecordCount:
              (mirror.counts?.corpusRecords ?? 0) - (mirror.counts?.gradedRecords ?? 0),
            dataset: mirror.edition?.dataset,
            license: mirror.edition?.license,
            sourceCommit: mirror.edition?.sourceCommit,
          }
        : { reason: mirror.reason }),
    },
    providers,
  };
}

export function registerHadithStatusRoutes(app: Express): void {
  app.get("/api/content/hadith/status", async (_req, res) => {
    res.json(await getHadithCorpusStatus());
  });
}
