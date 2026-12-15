/**
 * Crowd-animation candidate registry (P05a, spec §11.4, §40.2, §40.3).
 *
 * The five candidates T1–T5 are fixed by the authoritative specification. This
 * module registers them verbatim — techniques, real limitations and tier
 * applicability — with **stable identities**, versioned configurations and
 * explicit workload/reproducibility metadata. It deliberately does NOT pick a
 * winner: candidates carry an immutable identity and an implementation status,
 * and acceptance is a separate, evidence-gated act performed by the P05a
 * validator and the technique-decision record (`ADR-P05a-001`).
 *
 * Engine-neutral: no Three.js import, no filesystem. The config descriptor is
 * the canonical byte-source for the configuration hash computed by the
 * node-side harness (`scripts/crowd-bench/hashing.mjs`).
 */
import { z } from "zod";

export const CROWD_CANDIDATE_SCHEMA_VERSION = "1.0.0" as const;

/** Fixture marker every benchmark asset/scene must carry (spec §40.3). */
export const BENCHMARK_FIXTURE_LABEL = "BENCHMARK-FIXTURE" as const;

export const CROWD_TECHNIQUE_IDS = ["T1", "T2", "T3", "T4", "T5"] as const;
export type CrowdTechniqueId = (typeof CROWD_TECHNIQUE_IDS)[number];

export const CROWD_TIERS = ["R0", "R1", "R2", "R3"] as const;
export type CrowdTier = (typeof CROWD_TIERS)[number];

/**
 * Implementation status. Only `IMPLEMENTED` candidates can produce benchmark
 * evidence; `NOT_IMPLEMENTED` candidates are registered (so the campaign is
 * complete and the decision record can name them) but cannot be accepted.
 */
export const CANDIDATE_IMPLEMENTATION_STATUS = ["IMPLEMENTED", "NOT_IMPLEMENTED"] as const;
export type CandidateImplementationStatus = (typeof CANDIDATE_IMPLEMENTATION_STATUS)[number];

export const crowdCandidateSchema = z
  .object({
    /** Stable technique identifier, fixed by the specification. */
    id: z.enum(CROWD_TECHNIQUE_IDS),
    /** Stable machine technique key (never re-used for a different technique). */
    technique: z.enum([
      "skinned-mesh-per-entity",
      "vertex-animation-texture",
      "bone-matrix-texture",
      "webgpu-compute",
      "webgl2-transform-feedback",
    ]),
    name: z.string().min(1),
    /** Configuration version of this candidate's benchmark setup. */
    configVersion: z.string().min(1),
    /** The render tier(s) this candidate is a contender for. */
    tiers: z.array(z.enum(CROWD_TIERS)).min(1),
    implementationStatus: z.enum(CANDIDATE_IMPLEMENTATION_STATUS),
    /** Module id that implements the technique, or null when not implemented. */
    implementation: z.string().min(1).nullable(),
    /** Why a candidate is not implemented, when it is not. */
    implementationNote: z.string().min(1).nullable(),
    /** Runtime capability requirements, checked at benchmark time. */
    requires: z
      .object({
        webgl2: z.boolean(),
        webgpu: z.boolean(),
        floatTextures: z.boolean(),
        halfFloatTextures: z.boolean(),
      })
      .strict(),
    /** Default workload parameters for the campaign (overridable per run). */
    workload: z
      .object({
        /** Rows of entities to sweep for the capacity curve. */
        populationLadder: z.array(z.number().int().positive()).min(2),
        /** Clip set exercised. */
        clips: z.array(z.string().min(1)).min(1),
        /** Deterministic scene fixture within §40.3. */
        scene: z.enum([
          "dense-crowd-mid",
          "mixed-species-caravan",
          "close-up-lod-transition",
          "shadow-casting-crowd",
          "clip-transition-storm",
          "scene-enter-exit",
        ]),
      })
      .strict(),
    /** Real limitations to measure/verify (verbatim intent from §40.2). */
    limitations: z.array(z.string().min(1)).min(1),
    /** Reproducibility contract the harness enforces for this candidate. */
    reproducibility: z
      .object({
        sampling: z.literal("raf-wallclock"),
        warmupFrames: z.number().int().nonnegative(),
        sampleFrames: z.number().int().positive(),
        minRuns: z.number().int().min(5),
      })
      .strict(),
    fixture: z.literal(BENCHMARK_FIXTURE_LABEL),
  })
  .strict()
  .superRefine((candidate, ctx) => {
    if (candidate.implementationStatus === "IMPLEMENTED" && candidate.implementation === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["implementation"], message: "an IMPLEMENTED candidate must name its implementation module" });
    }
    if (candidate.implementationStatus === "NOT_IMPLEMENTED" && candidate.implementation !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["implementation"], message: "a NOT_IMPLEMENTED candidate must not name an implementation" });
    }
  });

export type CrowdCandidate = z.infer<typeof crowdCandidateSchema>;

/**
 * The five specification candidates. T1 and T2 are implemented (WebGL2);
 * T3/T4/T5 are registered but not implemented in this infrastructure patch —
 * their shaders/backends are honest remaining work, not fake-passed.
 */
export const CROWD_CANDIDATES: readonly CrowdCandidate[] = [
  crowdCandidateSchema.parse({
    id: "T1",
    technique: "skinned-mesh-per-entity",
    name: "One SkinnedMesh per entity (shared geometry, own AnimationMixer)",
    configVersion: "1.0.0",
    tiers: ["R0", "R1"],
    implementationStatus: "IMPLEMENTED",
    implementation: "crowd-bench/techniques/t1-skinned-mixer",
    implementationNote: null,
    requires: { webgl2: true, webgpu: false, floatTextures: false, halfFloatTextures: false },
    workload: {
      populationLadder: [1, 8, 24, 48, 96],
      clips: ["walk", "idle"],
      scene: "dense-crowd-mid",
    },
    limitations: [
      "Per-entity CPU cost (mixer update + bone matrix upload) scales linearly.",
      "Draw calls scale linearly (one draw-call group per entity).",
      "Bone-texture size limits constrain very large skeletons.",
      "Unsuitable for large far crowds.",
    ],
    reproducibility: { sampling: "raf-wallclock", warmupFrames: 30, sampleFrames: 120, minRuns: 5 },
    fixture: BENCHMARK_FIXTURE_LABEL,
  }),
  crowdCandidateSchema.parse({
    id: "T2",
    technique: "vertex-animation-texture",
    name: "Vertex Animation Textures on InstancedMesh (per-instance clip/time attributes)",
    configVersion: "1.0.0",
    tiers: ["R2", "R3"],
    implementationStatus: "NOT_IMPLEMENTED",
    implementation: null,
    implementationNote:
      "Registered per §40.2; the VAT bake + onBeforeCompile shader injection is remaining work. No evidence may be recorded for T2 until implemented in the bench page.",
    requires: { webgl2: true, webgpu: false, floatTextures: true, halfFloatTextures: false },
    workload: {
      populationLadder: [16, 64, 256, 512, 1024, 2048],
      clips: ["walk", "idle"],
      scene: "dense-crowd-mid",
    },
    limitations: [
      "Baked clips only; no runtime IK or layering unless pre-baked.",
      "Memory = vertices x frames x clips x bytes; texture-dimension limits apply.",
      "Clip blending requires sampling two clips in-shader.",
      "Normals must be baked; appearance variants multiply bakes.",
      "Requires custom shader injection (onBeforeCompile) into the PBR material.",
    ],
    reproducibility: { sampling: "raf-wallclock", warmupFrames: 30, sampleFrames: 120, minRuns: 5 },
    fixture: BENCHMARK_FIXTURE_LABEL,
  }),
  crowdCandidateSchema.parse({
    id: "T3",
    technique: "bone-matrix-texture",
    name: "Bone-matrix-texture skinning in shader (per-instance clip + two-clip blend)",
    configVersion: "1.0.0",
    tiers: ["R1", "R2"],
    implementationStatus: "NOT_IMPLEMENTED",
    implementation: null,
    implementationNote:
      "Registered per §40.2; the custom skinning shader chunk (with shadow/depth material variants) is remaining work. No evidence may be recorded for T3 until implemented.",
    requires: { webgl2: true, webgpu: false, floatTextures: true, halfFloatTextures: true },
    workload: {
      populationLadder: [16, 64, 256, 512, 1024],
      clips: ["walk", "idle"],
      scene: "dense-crowd-mid",
    },
    limitations: [
      "Needs a custom skinning shader chunk.",
      "Max 4 weights per vertex (typical).",
      "Float/half-float texture support and filtering differ by device.",
      "Shadow/depth-material variants need the same shader modifications.",
    ],
    reproducibility: { sampling: "raf-wallclock", warmupFrames: 30, sampleFrames: 120, minRuns: 5 },
    fixture: BENCHMARK_FIXTURE_LABEL,
  }),
  crowdCandidateSchema.parse({
    id: "T4",
    technique: "webgpu-compute",
    name: "GPU compute skinning (WebGPU compute / storage buffers)",
    configVersion: "1.0.0",
    tiers: ["R2", "R3"],
    implementationStatus: "NOT_IMPLEMENTED",
    implementation: null,
    implementationNote:
      "Registered per §40.2; requires a real WebGPU path and maturity testing of the installed Three.js WebGPURenderer. No WebGL2 fallback. No evidence may be recorded until implemented and capability-detected.",
    requires: { webgl2: false, webgpu: true, floatTextures: true, halfFloatTextures: true },
    workload: {
      populationLadder: [256, 1024, 4096, 8192],
      clips: ["walk", "idle"],
      scene: "dense-crowd-mid",
    },
    limitations: [
      "Requires WebGPU (availability varies by browser/OS/version).",
      "Installed WebGPURenderer feature maturity must be tested at benchmark time.",
      "No WebGL2 fallback; higher implementation risk.",
    ],
    reproducibility: { sampling: "raf-wallclock", warmupFrames: 30, sampleFrames: 120, minRuns: 5 },
    fixture: BENCHMARK_FIXTURE_LABEL,
  }),
  crowdCandidateSchema.parse({
    id: "T5",
    technique: "webgl2-transform-feedback",
    name: "WebGL2 transform-feedback skinning",
    configVersion: "1.0.0",
    tiers: ["R2"],
    implementationStatus: "NOT_IMPLEMENTED",
    implementation: null,
    implementationNote:
      "Registered per §40.2; requires custom rendering outside standard Three.js materials. High maintenance risk. No evidence may be recorded until implemented.",
    requires: { webgl2: true, webgpu: false, floatTextures: true, halfFloatTextures: false },
    workload: {
      populationLadder: [256, 1024, 4096],
      clips: ["walk", "idle"],
      scene: "dense-crowd-mid",
    },
    limitations: [
      "Custom rendering outside standard Three.js materials.",
      "Complexity and maintenance risk.",
    ],
    reproducibility: { sampling: "raf-wallclock", warmupFrames: 30, sampleFrames: 120, minRuns: 5 },
    fixture: BENCHMARK_FIXTURE_LABEL,
  }),
] as const;

const BY_ID = new Map(CROWD_CANDIDATES.map((candidate) => [candidate.id, candidate]));

export function listCrowdCandidates(): CrowdCandidate[] {
  return CROWD_CANDIDATES.map((candidate) => ({ ...candidate }));
}

export function getCrowdCandidate(id: string): CrowdCandidate | null {
  return BY_ID.get(id as CrowdTechniqueId) ?? null;
}

/** Candidates that can currently produce benchmark evidence. */
export function implementedCrowdCandidates(): CrowdCandidate[] {
  return listCrowdCandidates().filter((candidate) => candidate.implementationStatus === "IMPLEMENTED");
}

/**
 * Canonical, deterministic configuration descriptor for a candidate. The
 * harness hashes exactly these bytes (RFC-8785-style sorted keys) so a
 * configuration hash is reproducible across machines.
 */
export function candidateConfigDescriptor(candidate: CrowdCandidate): Record<string, unknown> {
  return {
    id: candidate.id,
    technique: candidate.technique,
    configVersion: candidate.configVersion,
    tiers: [...candidate.tiers].sort(),
    workload: {
      populationLadder: [...candidate.workload.populationLadder],
      clips: [...candidate.workload.clips].sort(),
      scene: candidate.workload.scene,
    },
    reproducibility: { ...candidate.reproducibility },
    requires: { ...candidate.requires },
    fixture: candidate.fixture,
  };
}

/** Deterministic JSON with sorted keys — the byte-source for the config hash. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, nested]) => `${JSON.stringify(key)}:${canonicalJson(nested)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
