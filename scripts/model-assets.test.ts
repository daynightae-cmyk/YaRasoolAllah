import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  EMPTY_MODELS_MANIFEST,
  MODEL_SUBJECT_CLASSES,
  WORLD_MODEL_ASSET_OPT_IN,
  instancePrototype,
  loadAssetPrototype,
  loadModelsManifest,
  resolveAsset,
  validateModelsManifest,
} from "../client/src/visual-golden/services/model-assets";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const VALID_ASSET = {
  assetId: "horse-arabian",
  file: "/visual-golden/models/fixture/horse_arabian.glb",
  sha256: "a".repeat(64),
  bytes: 1234,
  subjectClass: "animal",
  clips: ["idle", "walk", "trot", "graze"],
  scaleMeters: 1.55,
  depiction: "no_people",
  rightsState: "licensed_for_in_app_display",
};

const VALID_PACK = {
  packId: "fixture-pack",
  license: "CC0-1.0",
  licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  attribution: "Test fixture — not a shipped or licensed asset",
  source: "local://test-fixture",
  assets: [VALID_ASSET],
};

const VALID_MANIFEST = {
  schemaVersion: 1,
  generatedWith: "licensed pack ingestion",
  packs: [VALID_PACK],
};

test("the shipped manifest is the empty governed manifest", () => {
  const raw = JSON.parse(read("client/public/visual-golden/models/manifest.json"));
  assert.equal(raw.schemaVersion, 1);
  assert.equal(raw.generatedWith, "licensed pack ingestion");
  assert.deepEqual(raw.packs, []);
  const validated = validateModelsManifest(raw);
  assert.ok(validated);
  assert.deepEqual(validated!.packs, []);
});

test("an empty manifest resolves nothing, for every world and subject", () => {
  assert.equal(resolveAsset("desert-camp", "animal", EMPTY_MODELS_MANIFEST), null);
  for (const scene of WORLD_SCENES) {
    for (const subjectClass of MODEL_SUBJECT_CLASSES) {
      assert.equal(
        resolveAsset(scene.id, subjectClass, EMPTY_MODELS_MANIFEST),
        null,
        `${scene.id}/${subjectClass} must not resolve on an empty manifest`,
      );
    }
  }
});

test("a malformed manifest validates to null (fail-closed)", () => {
  assert.equal(validateModelsManifest(null), null);
  assert.equal(validateModelsManifest("nope"), null);
  assert.equal(validateModelsManifest({ schemaVersion: 2, generatedWith: "x", packs: [] }), null);
  assert.equal(validateModelsManifest({ schemaVersion: 1, generatedWith: "x", packs: "no" }), null);
});

test("invalid entries are ignored, never fail-open", () => {
  const cases: Array<[string, unknown]> = [
    ["missing sha256", { ...VALID_ASSET, sha256: undefined }],
    ["short sha256", { ...VALID_ASSET, sha256: "abc" }],
    ["wrong rights state", { ...VALID_ASSET, rightsState: "unreviewed" }],
    ["unshippable subject (rider)", { ...VALID_ASSET, subjectClass: "rider" }],
    ["depiction is not no_people", { ...VALID_ASSET, depiction: "people" }],
    ["missing file", { ...VALID_ASSET, file: "" }],
    ["scale not positive", { ...VALID_ASSET, scaleMeters: 0 }],
    ["clips not a list", { ...VALID_ASSET, clips: "idle" }],
  ];
  for (const [label, asset] of cases) {
    const manifest = validateModelsManifest({ ...VALID_MANIFEST, packs: [{ ...VALID_PACK, assets: [asset] }] });
    assert.ok(manifest, `${label}: manifest shape stays valid`);
    for (const pack of manifest!.packs) assert.deepEqual(pack.assets, [], `${label} must be dropped`);
    assert.equal(
      resolveAsset("desert-camp", "animal", manifest, { "desert-camp": { animal: ["horse-arabian"] } }),
      null,
      `${label} must not resolve`,
    );
  }
  // A pack without license metadata is dropped entirely.
  const noLicense = validateModelsManifest({ ...VALID_MANIFEST, packs: [{ ...VALID_PACK, license: "" }] });
  assert.ok(noLicense);
  assert.deepEqual(noLicense!.packs, []);
});

test("a valid entry resolves only for a world that opts in", () => {
  const manifest = validateModelsManifest(VALID_MANIFEST);
  assert.ok(manifest);
  const optIn = { "desert-camp": { animal: ["horse-arabian"] as const } };

  const resolved = resolveAsset("desert-camp", "animal", manifest, optIn);
  assert.ok(resolved);
  assert.equal(resolved!.assetId, "horse-arabian");
  assert.equal(resolved!.url, VALID_ASSET.file);
  assert.equal(resolved!.license, "CC0-1.0");
  assert.equal(resolved!.subjectClass, "animal");

  // A world that does not opt in resolves nothing.
  assert.equal(resolveAsset("badr-valley", "animal", manifest, optIn), null);
  // A subject class the world did not accept resolves nothing.
  assert.equal(resolveAsset("desert-camp", "cloth", manifest, optIn), null);
  // No opt-in at all (the shipped default) resolves nothing, even with a valid manifest.
  assert.equal(resolveAsset("desert-camp", "animal", manifest, WORLD_MODEL_ASSET_OPT_IN), null);
});

test("the default opt-in registry is empty (world output stays procedural)", () => {
  assert.deepEqual(WORLD_MODEL_ASSET_OPT_IN, {});
  assert.equal(WORLD_SCENES.length, 15, "world count is unchanged by ingestion plumbing");
  for (const scene of WORLD_SCENES) {
    for (const subjectClass of MODEL_SUBJECT_CLASSES) {
      assert.equal(resolveAsset(scene.id, subjectClass, validateModelsManifest(VALID_MANIFEST)), null);
    }
  }
});

test("loadModelsManifest reads + validates, and never throws", async () => {
  const emptyBody = { schemaVersion: 1, generatedWith: "licensed pack ingestion", packs: [] };
  const okFetch = (async () => new Response(JSON.stringify(emptyBody), { status: 200 })) as unknown as typeof fetch;
  const manifest = await loadModelsManifest(okFetch);
  assert.ok(manifest);
  assert.deepEqual(manifest!.packs, []);
  assert.equal(resolveAsset("desert-camp", "animal"), null);

  const notFound = (async () => new Response("nope", { status: 404 })) as unknown as typeof fetch;
  assert.equal(await loadModelsManifest(notFound), null);

  const throws = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
  assert.equal(await loadModelsManifest(throws), null);

  const badJson = (async () => new Response("{not json", { status: 200 })) as unknown as typeof fetch;
  assert.equal(await loadModelsManifest(badJson), null);
  // A failed load resets the resolved state to fail-closed.
  assert.equal(resolveAsset("desert-camp", "animal"), null);
});

test("a valid asset is loaded once and instanced with shared geometry", async () => {
  let loadCalls = 0;
  const loader = {
    async load(): Promise<THREE.Object3D> {
      loadCalls += 1;
      // A tiny locally-authored fixture mesh — test data only, never a shipped asset.
      return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    },
  };
  const asset = {
    assetId: "horse-arabian",
    url: VALID_ASSET.file,
    sha256: VALID_ASSET.sha256,
    scaleMeters: 1.55,
    clips: ["idle"],
    subjectClass: "animal" as const,
    packId: "fixture-pack",
    license: "CC0-1.0",
    licenseUrl: "https://example.org",
    attribution: "test",
    source: "local://test",
  };
  const prototype = await loadAssetPrototype(asset, loader);
  assert.equal(loadCalls, 1, "the asset URL must be fetched exactly once");
  assert.equal(prototype.scale.x, 1.55);

  const instances = instancePrototype(prototype, 3);
  assert.equal(instances.length, 3);
  const geometry = (prototype as THREE.Mesh).geometry;
  for (const instance of instances) {
    assert.notEqual(instance, prototype, "instances are clones, not the prototype itself");
    assert.equal((instance as THREE.Mesh).geometry, geometry, "clones share the prototype geometry");
  }
  assert.equal(loadCalls, 1, "instancing must not re-fetch the asset");
});