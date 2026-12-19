/**
 * Scene Manifest schema (P03).
 *
 * Source of truth for the product-level scene package fields described in the
 * master spec §15, plus a transitional `runtime.three` block that carries the
 * authored values the existing Three.js world already renders. The runtime block
 * is deliberately namespaced: governance fields stay engine-agnostic, and the
 * renderer can be replaced (P05a) without rewriting history or claims.
 *
 * P03 migrates `badr-valley` only. Other scenes remain in
 * `WorldSceneRegistry.ts` until their packages are authored and reviewed.
 */
import { z } from "zod";

export const SCENE_MANIFEST_SCHEMA_VERSION = "1.0.0" as const;

const idSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "expected a lowercase kebab-case stable ID");

const vec3Schema = z.tuple([z.number(), z.number(), z.number()]);

const confidenceSchema = z.enum(["high", "medium", "low", "unknown"]);
const reviewStatusSchema = z.enum(["pending", "approved", "flagged"]);

const geoPointSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    elevM: z.number().nullable(),
    confidenceM: z.number().nonnegative().nullable(),
  })
  .strict();

const documentedCountSchema = z
  .object({
    value: z.number().int().nonnegative().nullable(),
    range: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]).nullable(),
    sourceIds: z.array(idSchema),
    confidence: confidenceSchema,
  })
  .strict();

const populationGroupSchema = z
  .object({
    id: idSchema,
    kind: z.enum(["human", "animal"]),
    blueprint: z.string().min(1),
    documentedCount: documentedCountSchema,
    visualCountPolicy: z.enum(["representative", "full"]),
    formation: z.string().nullable(),
    activityScripts: z.array(idSchema),
    spawnRegion: z
      .object({
        type: z.enum(["polygon", "circle", "spline"]),
        geometryRef: z.string().min(1),
      })
      .strict(),
  })
  .strict();

const propPlacementRefSchema = z
  .object({
    id: idSchema,
    type: z.string().min(1),
    assetId: z.string().min(1).nullable(),
    position: vec3Schema,
  })
  .strict();

const environmentSchema = z
  .object({
    windProfile: z.string().min(1),
    skyProfile: z.string().min(1),
    timeOfDayRange: z.tuple([z.number().min(0).max(24), z.number().min(0).max(24)]).nullable(),
    weatherDocumented: z.boolean(),
  })
  .strict();

const cameraPresetSchema = z
  .object({
    id: idSchema,
    mode: z.enum(["aerial", "cinematic", "ground", "inspect", "overview"]),
    position: vec3Schema.nullable(),
    yaw: z.number().nullable(),
    pitch: z.number().nullable(),
  })
  .strict();

const audioZoneReferenceSchema = z
  .object({
    id: idSchema,
    ambienceId: idSchema,
    priority: z.number().int(),
  })
  .strict();

const streamingSchema = z
  .object({
    criticalAssets: z.array(z.string().min(1)),
    deferredAssets: z.array(z.string().min(1)),
    neighbors: z.array(idSchema),
  })
  .strict();

const reviewsSchema = z
  .object({
    historical: reviewStatusSchema,
    visual: reviewStatusSchema,
  })
  .strict();

/* ------------------------------------------------------------------ *
 * Transitional runtime block (Three.js world config, P03 migration)
 * ------------------------------------------------------------------ */

const worldInteractionSchema = z
  .object({
    id: idSchema,
    position: vec3Schema,
    radius: z.number().positive(),
    kind: z.enum(["info", "transition", "ambience", "narrative"]),
    labelAr: z.string().min(1),
    descriptionAr: z.string().min(1),
    targetRef: z
      .discriminatedUnion("type", [
        z.object({ type: z.literal("scene"), id: idSchema }).strict(),
        z.object({ type: z.literal("chapter"), id: idSchema }).strict(),
        z.object({ type: z.literal("event"), id: idSchema }).strict(),
        z.object({ type: z.literal("database"), id: idSchema }).strict(),
        z.object({ type: z.literal("atlas"), id: idSchema }).strict(),
      ])
      .optional(),
  })
  .strict();

const audioZoneSchema = z
  .object({
    id: idSchema,
    ambienceId: idSchema,
    fadeDistance: z.number().nonnegative(),
    priority: z.number().int(),
    bounds: z.object({ min: vec3Schema, max: vec3Schema }).strict(),
  })
  .strict();

const landmarkSchema = z
  .object({
    id: idSchema,
    kind: z.enum([
      "mosque-arcade",
      "market-stalls",
      "library-portico",
      "cave-entrance",
      "waypoint-cairn",
      "palm-grove",
      "oasis-pool",
      "mud-wall",
      "stone-fortress",
      "rock-outcrop",
      "street-props",
    ]),
    position: vec3Schema,
    radius: z.number().positive().optional(),
    count: z.number().int().positive().optional(),
    yaw: z.number().optional(),
    /**
     * Arabic display name for the landmark (HUD card + landmark ledger).
     * A descriptive label for an artistic reconstruction.
     */
    nameAr: z.string().min(1).optional(),
  })
  .strict();

const pathSchema = z.union([
  // Compact shorthand is a complete path (two or more [x, z] waypoints),
  // not a single waypoint. This mirrors WorldPathWaypoint[] at runtime.
  z.array(z.tuple([z.number(), z.number()])).min(2),
  z
    .object({
      points: z.array(z.tuple([z.number(), z.number()])).min(2),
      width: z.number().positive().optional(),
      shoulder: z.number().nonnegative().optional(),
      kind: z.enum(["road", "footpath"]).optional(),
    })
    .strict(),
]);

const authoredMountainSchema = z
  .object({
    x: z.number(),
    z: z.number(),
    height: z.number().positive(),
    width: z.number().positive(),
    falloff: z.number().positive().optional(),
    ridgeAngle: z.number().optional(),
    ridgeStretch: z.number().positive().optional(),
  })
  .strict();

const lifeEntitySchema = z
  .object({
    id: idSchema,
    animationType: z.enum(["idle", "walk", "graze", "sway", "flutter", "custom"]),
    animationSpeed: z.number().nonnegative(),
    cullDistance: z.number().positive(),
    position: vec3Schema,
  })
  .strict();

const staticPropSchema = z
  .object({
    id: idSchema,
    type: z.enum(["well", "campfire"]),
    position: vec3Schema,
  })
  .strict();

const importedPropSchema = z
  .object({
    id: idSchema,
    kind: z.enum(["atlas-table", "oasis-palace"]),
    position: vec3Schema,
    yaw: z.number().optional(),
  })
  .strict();

const livingPropSchema = z
  .object({
    id: idSchema,
    kind: z.enum([
      "date-palm",
      "camel-dromedary",
      "arabian-horse",
      "horse-foal",
      "sheep",
      "goat",
      "donkey",
      "bedouin-tent",
      "camel-dromedary-lowpoly",
      "black-horse",
      "oasis-trading-post",
      "market-stall-carved",
      "arabian-market",
      "desert-rock-formation",
      "market-stall-striped",
      // W8 badr-valley settlement/livestock props (manifest-declared inventory
      // assets; the Badr manifest wires them to real placements).
      "camel-single",
      "horse-brown-standing",
      "horse-chestnut",
      "horse-piebald",
      "horse-rearing",
    ]),
    position: vec3Schema,
    yaw: z.number().optional(),
  })
  .strict();

const particleSystemSchema = z
  .object({
    id: idSchema,
    count: z.number().int().positive(),
    area: z.object({ min: vec3Schema, max: vec3Schema }).strict(),
    particleSize: z.number().positive(),
    color: z.union([z.string(), z.array(z.string()).min(1)]),
    opacity: z.number().min(0).max(1),
    velocity: vec3Schema,
    turbulence: z.number().nonnegative(),
    lifetime: z.number().positive(),
    spawnRate: z.number().positive(),
  })
  .strict();

const runtimeThreeSchema = z
  .object({
    engine: z.literal("three"),
    seed: z.number().int(),
    biome: z.enum(["dunes", "rocky-plain", "wadi", "oasis", "settlement", "mountain-pass"]),
    bounds: z
      .object({ width: z.number().positive(), depth: z.number().positive(), height: z.number().positive() })
      .strict(),
    environment: z
      .object({
        startHour: z.number().min(0).max(24).optional(),
        cycleMinutes: z.number().nonnegative().optional(),
        climate: z.enum(["arid", "dusty", "clear"]).optional(),
        weather: z.enum(["clear", "haze", "sandstorm", "auto"]).optional(),
        frozen: z.boolean().optional(),
        seed: z.number().int().optional(),
      })
      .strict(),
    skyColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    fogColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    fogNear: z.number().nonnegative(),
    fogFar: z.number().positive(),
    sunPosition: vec3Schema,
    sunColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    sunIntensity: z.number().positive(),
    groundColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    groundRoughness: z.number().min(0).max(1),
    groundMetalness: z.number().min(0).max(1),
    rockColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    entryPosition: vec3Schema,
    entryYaw: z.number(),
    wadiProfile: z
      .object({
        halfWidth: z.number().positive(),
        wallWidth: z.number().nonnegative(),
        wallSlope: z.number().nonnegative(),
        depth: z.number().nonnegative(),
      })
      .strict(),
    authoredMountains: z.array(authoredMountainSchema),
    paths: z.array(pathSchema),
    landmarks: z.array(landmarkSchema),
    exits: z.array(worldInteractionSchema),
    interactions: z.array(worldInteractionSchema),
    audioZones: z.array(audioZoneSchema),
    lifeEntities: z.array(lifeEntitySchema),
    props: z.array(staticPropSchema),
    importedProps: z.array(importedPropSchema),
    livingProps: z.array(livingPropSchema),
    particles: z.array(particleSystemSchema),
    canonicalRef: z
      .object({
        chapterId: idSchema.optional(),
        eventId: idSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const sceneManifestSchema = z
  .object({
    id: idSchema,
    schemaVersion: z.literal(SCENE_MANIFEST_SCHEMA_VERSION),
    status: z.enum(["draft", "candidate", "accepted"]),
    names: z.object({ ar: z.string().min(1), en: z.string().min(1) }).strict(),
    /**
     * Player-facing Arabic copy (P03 extension). Kept separate from `names` so
     * the long description and the reconstruction disclosure remain verbatim
     * when the renderer changes; they are not engine data.
     */
    copy: z
      .object({
        descriptionAr: z.string().min(10),
        disclosureAr: z.string().min(20),
      })
      .strict(),
    historyRecordId: z.string().min(1),
    region: z.string().min(1),
    origin: geoPointSchema.nullable(),
    period: z
      .object({
        hijri: z.string().min(1).optional(),
        gregorian: z.string().min(1).optional(),
        uncertainty: z.string().min(1),
      })
      .strict(),
    terrain: z
      .object({
        tiles: z.string().min(1),
        reconstructionNotes: z.string().min(1),
      })
      .strict(),
    populations: z.array(populationGroupSchema),
    props: z.array(propPlacementRefSchema),
    environment: environmentSchema,
    cameraPresets: z.array(cameraPresetSchema),
    audioZones: z.array(audioZoneReferenceSchema),
    streaming: streamingSchema,
    reconstructionFlags: z.array(z.string().min(1)),
    reviews: reviewsSchema,
    runtime: z.object({ three: runtimeThreeSchema }).strict(),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    // Spec §15: a null origin is permitted only while the manifest is a draft.
    if (manifest.status !== "draft" && manifest.origin === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["origin"],
        message: "origin may be null only while status is draft",
      });
    }
    if (manifest.status !== "draft" && manifest.environment.timeOfDayRange === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["environment", "timeOfDayRange"],
        message: "timeOfDayRange may be null only while status is draft",
      });
    }
    for (const [index, group] of manifest.populations.entries()) {
      if (group.documentedCount.value === null && group.documentedCount.range === null && group.documentedCount.confidence !== "unknown") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["populations", index, "documentedCount", "confidence"],
          message: "confidence must be unknown when value and range are both null",
        });
      }
      if (
        group.documentedCount.range !== null &&
        group.documentedCount.range[0] > group.documentedCount.range[1]
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["populations", index, "documentedCount", "range"],
          message: "range lower bound must not exceed upper bound",
        });
      }
    }
    // Governance audio references must match the authored runtime zones 1:1.
    const declared = [...manifest.audioZones].map((zone) => zone.id).sort();
    const authored = [...manifest.runtime.three.audioZones].map((zone) => zone.id).sort();
    if (declared.join("|") !== authored.join("|")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["audioZones"],
        message: `audioZones must match runtime.three.audioZones (${declared.join(",")} vs ${authored.join(",")})`,
      });
    }
    // A migrated package must not drift from its canonical identity.
    if (manifest.id !== manifest.runtime.three.canonicalRef?.eventId && manifest.historyRecordId !== manifest.runtime.three.canonicalRef?.eventId) {
      if (!manifest.historyRecordId.startsWith("seerah:")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["historyRecordId"],
          message: "historyRecordId must either match the canonical event ID or use the seerah: namespace",
        });
      }
    }
  });

export type SceneManifest = z.infer<typeof sceneManifestSchema>;
export type SceneManifestStatus = SceneManifest["status"];
export type SceneManifestRuntimeThree = SceneManifest["runtime"]["three"];

/** Parse and validate one manifest. Throws a compact, path-aware error. */
export function parseSceneManifest(raw: unknown): SceneManifest {
  const result = sceneManifestSchema.safeParse(raw);
  if (result.success) return result.data;
  const details = result.error.issues
    .slice(0, 12)
    .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
    .join(" | ");
  throw new Error(`Invalid scene manifest: ${details}`);
}
