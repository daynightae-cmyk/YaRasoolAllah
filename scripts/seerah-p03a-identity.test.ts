/**
 * P03a — stable identities and historical bindings (spec §7.2, §22.2, §22.4, §22.5).
 *
 * Proves, against the real repository:
 * 1. stable IDs are permanent; the registry rejects recycling, removal and
 *    repurposing,
 * 2. the scene-owned subject index is derived deterministically from the
 *    manifest and matches the frozen `bindings/subjects.json` snapshot,
 * 3. claim records reference history subjects by stable ID and contain no
 *    render references,
 * 4. the binding table resolves every reviewed claim, or emits an explicit
 *    finding (unknown subject, unbound claim, unsupported reference),
 * 5. the history layer imports neither the scene nor the render layer
 *    (import-graph enforcement).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import {
  StableIdError,
  StableIdRegistry,
  isStableId,
  makeStableId,
  parseStableId,
  type RegisteredStableId,
} from "../shared/seerah/stable-id";
import {
  SceneSubjectIndex,
  sceneSubjectId,
  isSceneSubjectOf,
  type SceneSubjectDescriptor,
} from "../shared/seerah/subject-index";
import {
  claimStableId,
  findRenderReferences,
  historySubjectStableId,
  parseClaimRecord,
  parseClaimRecordFile,
} from "../shared/seerah/claim-record";
import {
  parseClaimBindingTable,
  resolveClaimBindings,
  type ClaimBindingTable,
} from "../shared/seerah/binding-table";
import {
  getSeerahEra,
  getSeerahEvent,
  getSeerahPerson,
  getSeerahPlace,
  getSeerahSource,
} from "../client/src/data/seerah";
import { sceneSubjectsFromManifest } from "../client/src/visual-golden/components/seerah/world/subject-index-adapter";
import { parseSceneManifest } from "../shared/seerah/scene-manifest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (relativePath: string): unknown =>
  JSON.parse(readFileSync(join(repoRoot, relativePath), "utf8"));

const manifestRaw = readJson("scene-packages/badr-valley/scene.manifest.json");
const manifest = parseSceneManifest(manifestRaw);
const subjectsRaw = readJson("scene-packages/badr-valley/bindings/subjects.json") as {
  sceneId: string;
  subjects: Array<{ id: string; category: string; sceneId: string; localId: string; label: string }>;
};
const historyRaw = readJson("scene-packages/badr-valley/history/record.json");
const bindingRaw = readJson("scene-packages/badr-valley/bindings/claims.json");

const derivedSubjects = sceneSubjectsFromManifest(manifest);
const subjectIndex = new SceneSubjectIndex(manifest.id, derivedSubjects);
const historyFile = parseClaimRecordFile(historyRaw);
const bindingTable = parseClaimBindingTable(bindingRaw);

/** Resolve a history subject stable ID against the governed seerah database. */
function resolveHistorySubject(stableId: string): boolean {
  const [kind, id] = stableId.split(":");
  switch (kind) {
    case "event":
      return getSeerahEvent(id) !== null;
    case "person":
      return getSeerahPerson(id) !== null;
    case "place":
      return getSeerahPlace(id) !== null;
    case "era":
      return getSeerahEra(id) !== null;
    case "source":
      return getSeerahSource(id) !== null;
    default:
      return false;
  }
}

describe("P03a stable ID grammar and registry", () => {
  it("composes and parses category-scoped IDs", () => {
    const id = makeStableId("anchor", "badr-valley", "lm-badr-marker");
    assert.equal(id, "anchor:badr-valley:lm-badr-marker");
    assert.ok(isStableId(id));
    assert.deepEqual(parseStableId(id), { category: "anchor", segments: ["badr-valley", "lm-badr-marker"], slug: "badr-valley:lm-badr-marker" });
    assert.equal(isStableId("badr-valley"), false, "a bare slug is not a stable ID");
    assert.equal(isStableId("anchor:Badr"), false, "uppercase slugs are rejected");
    assert.throws(() => parseStableId("nope:x"), StableIdError);
    assert.throws(() => makeStableId("anchor", ""), StableIdError);
  });

  it("is idempotent for identical registrations and rejects recycling", () => {
    const registry = new StableIdRegistry();
    const first = registry.register("prop:badr-valley:prop-fire-badr", { label: "prop: campfire", sceneId: "badr-valley" });
    assert.equal(first.deprecated, false);
    const again = registry.register("prop:badr-valley:prop-fire-badr", { label: "prop: campfire", sceneId: "badr-valley" });
    assert.equal(again.id, first.id);
    assert.equal(registry.size(), 1);

    assert.throws(
      () => registry.register("prop:badr-valley:prop-fire-badr", { label: "reused for an oasis", sceneId: "badr-valley" }),
      /never be recycled/,
    );
  });

  it("keeps a deprecated ID permanently reserved and never reused", () => {
    const registry = new StableIdRegistry();
    registry.register("anchor:badr-valley:old-station", { label: "legacy station", sceneId: "badr-valley" });
    registry.deprecate("anchor:badr-valley:old-station");
    assert.equal(registry.get("anchor:badr-valley:old-station")?.deprecated, true);
    assert.throws(
      () => registry.register("anchor:badr-valley:old-station", { label: "new purpose", sceneId: "badr-valley" }),
      /never be recycled/,
    );
  });

  it("rejects removal and repurposing against a frozen baseline", () => {
    const baseline: RegisteredStableId[] = [
      { id: "anchor:badr-valley:lm-badr-marker", category: "anchor", sceneId: "badr-valley", label: "landmark", deprecated: false },
    ];
    const current = new StableIdRegistry();
    current.register("anchor:badr-valley:lm-badr-marker", { label: "landmark", sceneId: "badr-valley" });
    assert.doesNotThrow(() => current.assertPermitsBaseline(baseline));

    const missing = new StableIdRegistry();
    assert.throws(() => missing.assertPermitsBaseline(baseline), /was removed/);

    // A legacy record that classified the same ID under a different category
    // must fail rather than silently repurpose it.
    const repurposed = new StableIdRegistry();
    repurposed.register("anchor:badr-valley:lm-badr-marker", { label: "landmark", sceneId: "badr-valley" });
    const legacyBaseline: RegisteredStableId[] = [{ ...baseline[0], category: "prop" }];
    assert.throws(() => repurposed.assertPermitsBaseline(legacyBaseline), /never be repurposed/);
  });
});

describe("P03a scene subject index", () => {
  it("derives canonical stable IDs from the governed Badr manifest", () => {
    assert.equal(subjectIndex.sceneId, "badr-valley");
    assert.ok(subjectIndex.size >= 20);
    assert.ok(subjectIndex.has("anchor:badr-valley:info-badr-wells"));
    assert.ok(subjectIndex.has("prop:badr-valley:prop-fire-badr"));
    assert.equal(subjectIndex.byCategory("group").length, 0, "Badr has no populations yet");
    assert.equal(subjectIndex.byCategory("camera").length, 0, "Badr has no camera presets yet");
    assert.ok(isSceneSubjectOf("anchor:badr-valley:info-badr-hill", "badr-valley"));
    assert.equal(isSceneSubjectOf("anchor:other-scene:x", "badr-valley"), false);
  });

  it("rejects duplicate subjects and cross-scene descriptors", () => {
    const descriptor: SceneSubjectDescriptor = { category: "anchor", sceneId: "badr-valley", localId: "dup", label: "dup" };
    assert.throws(() => new SceneSubjectIndex("badr-valley", [descriptor, descriptor]), /duplicate scene subject/);
    assert.throws(
      () => new SceneSubjectIndex("badr-valley", [{ category: "anchor", sceneId: "uhud", localId: "x", label: "x" }]),
      /belongs to index/,
    );
  });

  it("matches the frozen subjects.json snapshot exactly (IDs are permanent)", () => {
    assert.equal(subjectsRaw.sceneId, "badr-valley");
    const frozen = [...subjectsRaw.subjects].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const current = derivedSubjects
      .map((s) => ({ id: s.id, category: s.category, sceneId: s.sceneId, localId: s.localId, label: s.label }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    assert.deepEqual(
      current,
      frozen,
      "scene subjects drifted from the frozen snapshot; run scripts/generate-scene-subjects.ts and review the permanent-ID change",
    );
    const registry = new StableIdRegistry();
    subjectIndex.registerInto(registry);
    assert.equal(registry.size(), subjectIndex.size);
  });
});

describe("P03a claim records", () => {
  it("parses the governed Badr history record and resolves every subject reference", () => {
    assert.equal(historyFile.sceneHistoryRecordId, manifest.historyRecordId);
    assert.ok(historyFile.claims.length >= 1);
    for (const claim of historyFile.claims) {
      assert.ok(isStableId(claimStableId(claim.claimId)));
      for (const ref of claim.subjectRefs) {
        const stableId = historySubjectStableId(ref);
        assert.ok(isStableId(stableId));
        assert.ok(resolveHistorySubject(stableId), `claim ${claim.claimId} references unresolved subject ${stableId}`);
      }
    }
  });

  it("rejects render references, empty subject lists and unknown kinds", () => {
    const valid = {
      claimId: "claim-x",
      kind: "established",
      text: { ar: "ن", en: "t" },
      subjectRefs: [{ kind: "event", id: "badr" }],
      sourceIds: ["ibn-hisham"],
      confidence: "high",
      disputes: [],
      review: "pending",
    };
    assert.doesNotThrow(() => parseClaimRecord(valid));

    assert.throws(() => parseClaimRecord({ ...valid, position: [0, 0, 0] }), /render references/);
    assert.throws(() => parseClaimRecord({ ...valid, renderBindings: [] }), /render references/);
    assert.throws(() => parseClaimRecord({ ...valid, subjectRefs: [] }), /Invalid claim record/);
    assert.throws(() => parseClaimRecord({ ...valid, kind: "invented" }), /Invalid claim record/);
  });

  it("detects render-reference keys anywhere in the tree", () => {
    assert.deepEqual(findRenderReferences({ a: { b: [{ mesh: 1 }] } }), ["$.a.b[0].mesh"]);
    assert.deepEqual(findRenderReferences(historyRaw), []);
    assert.deepEqual(findRenderReferences(bindingRaw), []);
  });

  it("rejects a history record with duplicate claim ids", () => {
    const claim = historyFile.claims[0];
    assert.throws(
      () => parseClaimRecordFile({ ...historyRaw as object, claims: [claim, claim] }),
      /Duplicate claim id/,
    );
  });
});

describe("P03a claim binding table", () => {
  it("resolves every governed claim to real scene subjects with no findings", () => {
    const resolution = resolveClaimBindings({
      sceneId: manifest.id,
      claims: historyFile.claims,
      subjects: derivedSubjects,
      table: bindingTable,
      resolveHistorySubject,
    });
    assert.equal(resolution.ok, true, `unexpected findings: ${JSON.stringify(resolution.findings)}`);
    assert.equal(resolution.findings.length, 0);
    assert.equal(resolution.bindings.length, historyFile.claims.length);
    for (const binding of resolution.bindings) {
      assert.equal(binding.resolved, true);
      assert.ok(binding.subjectIds.length > 0);
    }
    // Unbound subjects are informational only; they are auto-labelled by §22.5.
    assert.ok(resolution.unboundSubjects.length > 0);
    assert.ok(resolution.informational.every((finding) => finding.code === "unbound-subject"));
    for (const subjectId of resolution.unboundSubjects) assert.ok(subjectIndex.has(subjectId));
  });

  it("emits an explicit finding for an unknown subject, unbound claim and unsupported reference", () => {
    const table = structuredClone(bindingRaw) as ClaimBindingTable;
    table.bindings["claim-badr-rain-night"] = ["anchor:badr-valley:no-such-station"];
    delete table.bindings["claim-badr-approaches"];
    table.bindings["claim-ghost"] = ["anchor:badr-valley:info-badr-valley"];

    const resolution = resolveClaimBindings({
      sceneId: manifest.id,
      claims: historyFile.claims,
      subjects: derivedSubjects,
      table,
      resolveHistorySubject: (stableId) => stableId !== "place:badr",
    });
    assert.equal(resolution.ok, false);
    const codes = new Set(resolution.findings.map((finding) => finding.code));
    assert.ok(codes.has("unknown-subject"));
    assert.ok(codes.has("claim-without-binding"));
    assert.ok(codes.has("binding-for-unknown-claim"));
    assert.ok(codes.has("unsupported-reference"), `expected unsupported-reference in ${[...codes].join(",")}`);
  });

  it("rejects a binding to another scene's subject and an empty binding", () => {
    const wrongScene = structuredClone(bindingRaw) as ClaimBindingTable;
    wrongScene.bindings["claim-badr-battle"] = ["anchor:uhud-mountain:summit"];
    const wrongSceneResolution = resolveClaimBindings({
      sceneId: manifest.id,
      claims: historyFile.claims,
      subjects: derivedSubjects,
      table: wrongScene,
    });
    assert.ok(wrongSceneResolution.findings.some((finding) => finding.code === "subject-wrong-scene"));

    const empty = structuredClone(bindingRaw) as ClaimBindingTable;
    empty.bindings["claim-badr-battle"] = [];
    const emptyResolution = resolveClaimBindings({
      sceneId: manifest.id,
      claims: historyFile.claims,
      subjects: derivedSubjects,
      table: empty,
    });
    assert.ok(emptyResolution.findings.some((finding) => finding.code === "empty-binding"));
  });

  it("fails closed on a malformed binding table or scene mismatch", () => {
    assert.throws(() => parseClaimBindingTable({ sceneId: "badr-valley", schemaVersion: "1.0.0", bindings: { c: [1] } }), /Invalid claim binding table/);
    assert.throws(
      () => resolveClaimBindings({ sceneId: "uhud-mountain", claims: historyFile.claims, subjects: derivedSubjects, table: bindingTable }),
      /does not match requested scene/,
    );
  });
});

/* ------------------------------------------------------------------ *
 * Import-graph enforcement (acceptance: history imports neither scene
 * nor render).
 * ------------------------------------------------------------------ */

const IMPORT_RE = /(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|require\s*\(\s*["']([^"']+)["']\s*\)|import\s*["']([^"']+)["']/g;

function extractSpecifiers(source: string): string[] {
  const specifiers: string[] = [];
  for (const match of source.matchAll(IMPORT_RE)) {
    const specifier = match[1] ?? match[2] ?? match[3] ?? match[4];
    if (specifier) specifiers.push(specifier);
  }
  return specifiers;
}

const CANDIDATE_EXTENSIONS = ["", ".ts", ".tsx", ".js", ".mjs", ".json", "/index.ts", "/index.tsx"];

function resolveFile(base: string): string | null {
  for (const extension of CANDIDATE_EXTENSIONS) {
    // NodeNext/TS convention: an explicit .js specifier resolves to the
    // .ts source (esbuild bundles it the same way).
    let candidate = `${base}${extension}`;
    if (!existsSync(candidate) && candidate.endsWith(".js")) candidate = candidate.slice(0, -3) + ".ts";
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

type ResolvedImport =
  | { kind: "internal"; path: string }
  | { kind: "external"; id: string }
  | { kind: "unresolved"; id: string };

function resolveSpecifier(specifier: string, importer: string): ResolvedImport {
  if (specifier.startsWith(".")) {
    const resolved = resolveFile(resolve(dirname(importer), specifier));
    return resolved ? { kind: "internal", path: resolved } : { kind: "unresolved", id: specifier };
  }
  if (specifier.startsWith("@/")) {
    const resolved = resolveFile(resolve(repoRoot, "client/src", specifier.slice("@/".length)));
    return resolved ? { kind: "internal", path: resolved } : { kind: "unresolved", id: specifier };
  }
  if (specifier.startsWith("@shared/")) {
    const resolved = resolveFile(resolve(repoRoot, "shared", specifier.slice("@shared/".length)));
    return resolved ? { kind: "internal", path: resolved } : { kind: "unresolved", id: specifier };
  }
  return { kind: "external", id: specifier.replace(/^node:/, "") };
}

function walkImports(roots: string[]): { internal: Set<string>; external: Set<string>; unresolved: Set<string> } {
  const internal = new Set<string>();
  const external = new Set<string>();
  const unresolved = new Set<string>();
  const queue = [...roots];
  while (queue.length > 0) {
    const file = queue.shift()!;
    if (internal.has(file)) continue;
    internal.add(file);
    const source = readFileSync(file, "utf8");
    for (const specifier of extractSpecifiers(source)) {
      const resolved = resolveSpecifier(specifier, file);
      if (resolved.kind === "internal") queue.push(resolved.path);
      else if (resolved.kind === "external") external.add(resolved.id);
      else unresolved.add(resolved.id);
    }
  }
  return { internal, external, unresolved };
}

describe("P03a history/scene/render decoupling", () => {
  const historyRoots = [
    "client/src/data/seerah/index.ts",
    "shared/seerah/stable-id.ts",
    "shared/seerah/claim-record.ts",
    "shared/seerah/subject-index.ts",
    "shared/seerah/binding-table.ts",
  ].map((relativePath) => join(repoRoot, relativePath));

  const FORBIDDEN_INTERNAL_SUBSTRINGS = [
    `${sep}visual-golden${sep}`,
    `${sep}components${sep}`,
    `${sep}scene-packages${sep}`,
  ];

  it("reaches the expected history modules and no scene/render module", () => {
    const { internal, external, unresolved } = walkImports(historyRoots);
    assert.equal(unresolved.size, 0, `unresolved imports: ${[...unresolved].join(", ")}`);
    assert.ok(internal.size >= historyRoots.length);

    const offenders = [...internal].filter((file) => {
      const normalised = file.split("/").join(sep);
      if (FORBIDDEN_INTERNAL_SUBSTRINGS.some((fragment) => normalised.includes(fragment))) return true;
      return normalised.endsWith(`${sep}shared${sep}seerah${sep}scene-manifest.ts`);
    });
    assert.deepEqual(offenders, [], `history layer imports scene/render modules: ${offenders.join(", ")}`);

    assert.ok(internal.has(join(repoRoot, "client/src/data/seerah/events-madinah.ts")), "walk must reach the history data");
    assert.ok(!external.has("three"), "history layer must not import the Three.js renderer");
  });

  it("keeps the frozen binding artefacts free of render references", () => {
    assert.deepEqual(findRenderReferences(subjectsRaw), []);
    assert.deepEqual(findRenderReferences(historyRaw), []);
    assert.deepEqual(findRenderReferences(bindingRaw), []);
  });
});

describe("P03a subject id helper", () => {
  it("scopes ids by category and scene", () => {
    assert.equal(sceneSubjectId("prop", "badr-valley", "prop-fire-badr"), "prop:badr-valley:prop-fire-badr");
    assert.equal(
      historySubjectStableId({ kind: "event", id: "badr" }),
      "event:badr",
    );
  });
});
