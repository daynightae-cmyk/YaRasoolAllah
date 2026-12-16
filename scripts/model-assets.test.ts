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
  assetId: "anonymous-civilian",
  file: "/visual-golden/models/fixture/anonymous-civilian.glb",
  sha256: "a".repeat(64),
  bytes: 1234,
  subjectClass: "human",
  clips: ["idle", "walk", "carry"],
  scaleMeters: 1.7,
  religiousSafety: "NO_PROPHET_DEPICTION",
  humanIdentity: "anonymous",
  humanProminence: "ordinary",
};

const VALID_PACK = {
  packId: "fixture-pack",
  source: "local://test-fixture",
  attribution: "Local test fixture",
  assets: [VALID_ASSET],
};

const VALID_MANIFEST = {
  schemaVersion: 1,
  generatedWith: "seerah-world-asset-pipeline",
  packs: [VALID_PACK],
};

test("the shipped manifest stays empty until a world explicitly opts in", () => {
  const raw = JSON.parse(read("client/public/visual-golden/models/manifest.json"));
  assert.equal(raw.schemaVersion, 1);
  assert.equal(raw.generatedWith, "seerah-world-asset-pipeline");
  assert.deepEqual(raw.packs, []);
  const validated = validateModelsManifest(raw);
  assert.ok(validated);
  assert.deepEqual(validated!.packs, []);
});

test("an empty manifest resolves nothing for every world and subject", () => {
  for (const scene of WORLD_SCENES) {
    for (const subject of MODEL_SUBJECT_CLASSES) {
      assert.equal(resolveAsset(scene.id, subject, EMPTY_MODELS_MANIFEST), null);
    }
  }
});

test("malformed manifests return null", () => {
  assert.equal(validateModelsManifest(null), null);
  assert.equal(validateModelsManifest("nope"), null);
  assert.equal(validateModelsManifest({ schemaVersion: 2, generatedWith: "x", packs: [] }), null);
  assert.equal(validateModelsManifest({ schemaVersion: 1, generatedWith: "x", packs: "no" }), null);
});

test("invalid entries are ignored by integrity and scene-safety validation", () => {
  const cases: Array<[string, unknown]> = [
    ["missing sha256", { ...VALID_ASSET, sha256: undefined }],
    ["short sha256", { ...VALID_ASSET, sha256: "abc" }],
    ["bad subject", { ...VALID_ASSET, subjectClass: "rider" }],
    ["missing file", { ...VALID_ASSET, file: "" }],
    ["invalid scale", { ...VALID_ASSET, scaleMeters: 0 }],
    ["missing clips", { ...VALID_ASSET, clips: "walk" }],
    ["unidentified human", { ...VALID_ASSET, humanIdentity: undefined }],
    ["prominent human", { ...VALID_ASSET, humanProminence: "prominent" }],
    ["prophet depiction", { ...VALID_ASSET, religiousSafety: "PROHIBITED_SACRED_DEPICTION" }],
    ["name/identity field", { ...VALID_ASSET, personName: "not-allowed" }],
  ];

  for (const [label, asset] of cases) {
    const manifest = validateModelsManifest({
      ...VALID_MANIFEST,
      packs: [{ ...VALID_PACK, assets: [asset] }],
    });
    assert.ok(manifest, label + ": manifest shape remains valid");
    for (const pack of manifest!.packs) assert.deepEqual(pack.assets, [], label + " must be ignored");
    assert.equal(
      resolveAsset("madinah-walk", "human", manifest, {
        "madinah-walk": { human: ["anonymous-civilian"] },
      }),
      null,
      label + " must not resolve",
    );
  }
});

test("anonymous ordinary people resolve only for a world that opts in", () => {
  const manifest = validateModelsManifest(VALID_MANIFEST);
  assert.ok(manifest);

  const optIn = { "madinah-walk": { human: ["anonymous-civilian"] as const } };
  const resolved = resolveAsset("madinah-walk", "human", manifest, optIn);

  assert.ok(resolved);
  assert.equal(resolved!.assetId, VALID_ASSET.assetId);
  assert.equal(resolved!.url, VALID_ASSET.file);
  assert.equal(resolved!.subjectClass, "human");
  assert.equal(resolved!.source, VALID_PACK.source);
  assert.equal(resolveAsset("badr-valley", "human", manifest, optIn), null);
  assert.equal(resolveAsset("madinah-walk", "animal", manifest, optIn), null);
  assert.equal(resolveAsset("madinah-walk", "human", manifest, WORLD_MODEL_ASSET_OPT_IN), null);
});

test("default opt-in stays empty and all 15 worlds remain unchanged", () => {
  assert.deepEqual(WORLD_MODEL_ASSET_OPT_IN, {});
  assert.equal(WORLD_SCENES.length, 15);

  const manifest = validateModelsManifest(VALID_MANIFEST);
  for (const scene of WORLD_SCENES) {
    for (const subject of MODEL_SUBJECT_CLASSES) {
      assert.equal(resolveAsset(scene.id, subject, manifest), null);
    }
  }
});

test("manifest loading validates and never throws", async () => {
  const empty = { schemaVersion: 1, generatedWith: "seerah-world-asset-pipeline", packs: [] };
  const okFetch = (async () => new Response(JSON.stringify(empty), { status: 200 })) as unknown as typeof fetch;

  const loaded = await loadModelsManifest(okFetch);
  assert.ok(loaded);
  assert.deepEqual(loaded!.packs, []);

  const notFound = (async () => new Response("nope", { status: 404 })) as unknown as typeof fetch;
  assert.equal(await loadModelsManifest(notFound), null);

  const throws = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
  assert.equal(await loadModelsManifest(throws), null);

  const badJson = (async () => new Response("{not json", { status: 200 })) as unknown as typeof fetch;
  assert.equal(await loadModelsManifest(badJson), null);
  assert.equal(resolveAsset("madinah-walk", "human"), null);
});

test("a valid model loads once and instances share geometry", async () => {
  let loadCalls = 0;
  const loader = {
    async load(): Promise<THREE.Object3D> {
      loadCalls += 1;
      return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    },
  };

  const asset = {
    assetId: "anonymous-civilian",
    url: VALID_ASSET.file,
    sha256: VALID_ASSET.sha256,
    bytes: VALID_ASSET.bytes,
    scaleMeters: 1.7,
    clips: ["idle"],
    subjectClass: "human" as const,
    packId: "fixture-pack",
    source: "local://test",
    attribution: "test",
  };

  const prototype = await loadAssetPrototype(asset, loader);
  assert.equal(loadCalls, 1);
  assert.equal(prototype.scale.x, 1.7);

  const instances = instancePrototype(prototype, 3);
  assert.equal(instances.length, 3);
  const geometry = (prototype as THREE.Mesh).geometry;
  for (const instance of instances) {
    assert.notEqual(instance, prototype);
    assert.equal((instance as THREE.Mesh).geometry, geometry);
  }
  assert.equal(loadCalls, 1);
});
