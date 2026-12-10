import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  KIDS_VIDEO_CATALOG,
  KIDS_YOUTUBE_CHANNEL_VIDEOS,
} from "../client/src/visual-golden/services/kids-media/catalog";
import {
  KIDS_VIDEO_CATALOG as DERIVED_CATALOG,
  KIDS_YOUTUBE_CHANNEL_VIDEOS as DERIVED_CHANNEL_VIDEOS,
} from "../client/src/visual-golden/services/kids-media/catalog-derive";
import { KIDS_VIDEO_COUNT } from "../client/src/visual-golden/services/kids-media/catalog-count.generated";

describe("kids video catalog generation", () => {
  it("ships data identical to the governed derivation", () => {
    assert.equal(KIDS_VIDEO_CATALOG.length, DERIVED_CATALOG.length);
    assert.equal(
      JSON.stringify(KIDS_VIDEO_CATALOG),
      JSON.stringify(DERIVED_CATALOG),
      "catalog-data.generated.ts is stale; run npx tsx scripts/build-kids-video-catalog.ts",
    );
    assert.equal(
      JSON.stringify(KIDS_YOUTUBE_CHANNEL_VIDEOS),
      JSON.stringify(DERIVED_CHANNEL_VIDEOS),
      "channel videos are stale; run npx tsx scripts/build-kids-video-catalog.ts",
    );
  });

  it("keeps the public count equal to the catalogue length", () => {
    assert.equal(KIDS_VIDEO_COUNT, KIDS_VIDEO_CATALOG.length);
  });

  it("keeps the 13MB discovery ledger out of the runtime catalog module", () => {
    const source = readFileSync(
      "client/src/visual-golden/services/kids-media/catalog.ts",
      "utf8",
    );
    assert.doesNotMatch(source, /media-discovery\.generated/);
    assert.match(source, /catalog-data\.generated/);
    assert.match(source, /catalog-count\.generated/);
  });
});
