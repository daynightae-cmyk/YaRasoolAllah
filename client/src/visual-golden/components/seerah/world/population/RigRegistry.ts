/**
 * RigRegistry — honest rig / clip validation records for the Living Seerah World.
 *
 * No clip may drive an AnimationMixer unless its ClipValidationReport verdict is
 * PASS. The 54 incoming GLBs were audited in Phase 2 (docs/evidence/witness-eye-20261216/
 * asset-audit): only two carry animation data and neither yields a usable clip.
 */
import type { ClipValidationReport } from "./population-types";

export interface RigProfile {
  id: string;
  kind: "humanoid" | "quadruped-large" | "quadruped-small";
  motionMode: "procedural-rig" | "rigged-loop" | "rigged-fsm";
  requiredBones: string[];
  notes: string;
}

export const RIG_PROFILES: Record<string, RigProfile> = {
  "rig.humanoid.procedural": {
    id: "rig.humanoid.procedural",
    kind: "humanoid",
    motionMode: "procedural-rig",
    requiredBones: ["root", "hips", "spine", "neck", "head", "armL", "armR", "legL", "legR"],
    notes: "Code-generated articulated figure (RealisticFigures). Joint hierarchy + procedural gait; no skinned clip asset, no AnimationMixer. Labelled procedural-rig — never rigged-fsm.",
  },
  "rig.quadruped.procedural": {
    id: "rig.quadruped.procedural",
    kind: "quadruped-large",
    motionMode: "procedural-rig",
    requiredBones: ["root", "body", "neck", "head", "legFL", "legFR", "legBL", "legBR", "tail"],
    notes: "Code-generated articulated camel / horse figure used by the ambient crowd. No skinned clip asset; honest label procedural-rig.",
  },
  "rig.animal.static-glb": {
    id: "rig.animal.static-glb",
    kind: "quadruped-large",
    motionMode: "procedural-rig",
    requiredBones: [],
    notes: "The seven screened static GLBs carry 0 animations and 0 skins. They are rendered as static props and never receive an AnimationMixer.",
  },
};

/**
 * Clip validation reports — measured in Phase 2 with the real GLTFLoader +
 * AnimationMixer viewer (scripts/witness-eye/audit-assets.mjs).
 */
export const CLIP_VALIDATION_REPORTS: Record<string, ClipValidationReport[]> = {
  "horse_trot.glb": [
    {
      assetId: "GLB-028",
      clipName: "Object_0",
      hasSkin: false,
      boneCount: 0,
      tracks: 1,
      durationSec: 0.875,
      playsInViewer: false,
      playsInEngine: false,
      rootMotionHandling: "rejected",
      validatedAt: "2026-12-16T13:31:00+04:00",
      evidencePath: "docs/evidence/witness-eye-20261216/asset-audit/visual.json",
      verdict: "FAIL",
      notes: "Single NumberKeyframeTrack on a transform; 0 skins, 0 bones; max probed displacement 0.0000 m over 0.45 s. Not skeletal animation — classified static, never labelled animated.",
    },
  ],
  "ancient_caucasian_highlander_on_a_horse.glb": [
    {
      assetId: "GLB-008",
      clipName: "Skeleton|Walk",
      hasSkin: true,
      boneCount: 101,
      tracks: 289,
      durationSec: 1.042,
      playsInViewer: true,
      playsInEngine: false,
      rootMotionHandling: "rejected",
      validatedAt: "2026-12-16T13:31:00+04:00",
      evidencePath: "docs/evidence/witness-eye-20261216/asset-audit/visual.json",
      verdict: "FAIL",
      notes: "Skeletal clips play in the viewer (max bone displacement 5.78 m over the sample), but the asset depicts a human rider in a distinct ethnic costume. Rejected as a world asset; animal-only extraction was not performed (would need a new mesh separation + religious review).",
    },
  ],
};

export function canUseClip(report: ClipValidationReport | undefined): boolean {
  return Boolean(report && report.verdict === "PASS");
}

/** True when any asset in the audit can drive a rigged AnimationMixer. */
export function listUsableRiggedAssets(): string[] {
  return Object.values(CLIP_VALIDATION_REPORTS)
    .flat()
    .filter((r) => r.verdict === "PASS")
    .map((r) => r.assetId);
}
