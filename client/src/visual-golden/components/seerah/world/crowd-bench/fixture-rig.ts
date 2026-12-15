/**
 * Procedural BENCHMARK-FIXTURE rigs (P05a, spec §40.3).
 *
 * These are licence-clean test rigs built entirely in code — a humanoid biped
 * and a quadruped — used only by the crowd-animation benchmark. They are
 * labelled `BENCHMARK-FIXTURE` and must never appear in a scene package (a
 * validator rejects that).
 *
 * The humanoid is a genuine `SkinnedMesh`: a single merged geometry whose
 * vertices are rigidly bound (weight 1) to named `Bone`s, animated by a
 * `THREE.AnimationClip` through `AnimationMixer`. It is deliberately not a
 * production asset: the silhouette is a blocky figure with a representative
 * bone count so technique cost is measurable and honest.
 */
import * as THREE from "three";

export const BENCHMARK_FIXTURE_LABEL = "BENCHMARK-FIXTURE" as const;

export type FixtureKind = "humanoid" | "quadruped";

export interface FixtureRig {
  root: THREE.Group;
  skinned: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  bones: THREE.Bone[];
  clip: THREE.AnimationClip;
  boneCount: number;
  vertexCount: number;
  dispose(): void;
}

interface SegmentSpec {
  bone: string;
  parent: string;
  /** Segment start (from parent joint) in local metres. */
  from: [number, number, number];
  to: [number, number, number];
  size: [number, number];
  color: number;
}

function buildHumanoidSegments(): SegmentSpec[] {
  // A compact biped: spine chain, head, two arms, two legs. Heights are in
  // metres so the fixture matches the world's 1-unit-=-1-m convention.
  return [
    { bone: "hips", parent: "root", from: [0, 0.9, 0], to: [0, 0.9, 0], size: [0.26, 0.22], color: 0x7a5c3a },
    { bone: "spine", parent: "hips", from: [0, 0.95, 0], to: [0, 1.35, 0], size: [0.28, 0.4], color: 0x8a6a45 },
    { bone: "chest", parent: "spine", from: [0, 1.35, 0], to: [0, 1.62, 0], size: [0.32, 0.3], color: 0x8a6a45 },
    { bone: "head", parent: "chest", from: [0, 1.62, 0], to: [0, 1.84, 0], size: [0.2, 0.22], color: 0xb0895f },
    { bone: "armL", parent: "chest", from: [0.2, 1.55, 0], to: [0.35, 1.1, 0], size: [0.12, 0.5], color: 0x76523a },
    { bone: "armR", parent: "chest", from: [-0.2, 1.55, 0], to: [-0.35, 1.1, 0], size: [0.12, 0.5], color: 0x76523a },
    { bone: "legL", parent: "hips", from: [0.11, 0.9, 0], to: [0.11, 0.02, 0], size: [0.14, 0.9], color: 0x5e4628 },
    { bone: "legR", parent: "hips", from: [-0.11, 0.9, 0], to: [-0.11, 0.02, 0], size: [0.14, 0.9], color: 0x5e4628 },
  ];
}

function buildQuadrupedSegments(): SegmentSpec[] {
  // A simplified quadruped: body, neck, head, four legs (single bone each).
  return [
    { bone: "body", parent: "root", from: [0, 1.05, 0], to: [0, 1.05, 0], size: [0.6, 0.42], color: 0x8a6a45 },
    { bone: "neck", parent: "body", from: [0, 1.2, 0.55], to: [0, 1.45, 0.85], size: [0.18, 0.4], color: 0x9a7a52 },
    { bone: "head", parent: "neck", from: [0, 1.45, 0.85], to: [0, 1.45, 1.15], size: [0.2, 0.26], color: 0x9a7a52 },
    { bone: "legFL", parent: "body", from: [0.22, 1.05, 0.42], to: [0.22, 0.05, 0.42], size: [0.12, 1.0], color: 0x6b5030 },
    { bone: "legFR", parent: "body", from: [-0.22, 1.05, 0.42], to: [-0.22, 0.05, 0.42], size: [0.12, 1.0], color: 0x6b5030 },
    { bone: "legBL", parent: "body", from: [0.22, 1.05, -0.42], to: [0.22, 0.05, -0.42], size: [0.12, 1.0], color: 0x6b5030 },
    { bone: "legBR", parent: "body", from: [-0.22, 1.05, -0.42], to: [-0.22, 0.05, -0.42], size: [0.12, 1.0], color: 0x6b5030 },
  ];
}

/**
 * Build a rigidly-skinned fixture. Each segment's box is fully weighted to its
 * bone, so rotating a bone articulates the figure through the real skinning
 * pipeline (bone matrices uploaded, GPU skinning) — which is exactly what the
 * benchmark needs to measure.
 */
export function buildFixtureRig(kind: FixtureKind = "humanoid"): FixtureRig {
  const segments = kind === "humanoid" ? buildHumanoidSegments() : buildQuadrupedSegments();

  const bonesByName = new Map<string, THREE.Bone>();
  const rootBone = new THREE.Bone();
  rootBone.name = "root";
  bonesByName.set("root", rootBone);

  for (const segment of segments) {
    const bone = new THREE.Bone();
    bone.name = segment.bone;
    const parent = bonesByName.get(segment.parent);
    if (!parent) throw new Error(`fixture bone "${segment.bone}" references unknown parent "${segment.parent}"`);
    parent.add(bone);
    // Place the bone at the segment start relative to its parent joint.
    bone.position.set(segment.from[0], segment.from[1], segment.from[2]);
    bonesByName.set(segment.bone, bone);
  }

  // Build one merged geometry with a vertex group per segment.
  const positions: number[] = [];
  const normals: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];
  const boneIndex = new Map<string, number>([...bonesByName.keys()].map((name, index) => [name, index]));

  for (const segment of segments) {
    if (segment.from[0] === segment.to[0] && segment.from[1] === segment.to[1] && segment.from[2] === segment.to[2]) {
      // Point bone (hips/body): a small box at the joint.
      const [w, h] = segment.size;
      const box = new THREE.BoxGeometry(w, h, w);
      box.translate(segment.from[0], segment.from[1], segment.from[2]);
      appendGeometry(box, boneIndex.get(segment.bone)!, positions, normals, skinIndices, skinWeights, indices);
      box.dispose();
      continue;
    }
    const from = new THREE.Vector3(...segment.from);
    const to = new THREE.Vector3(...segment.to);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const length = from.distanceTo(to);
    const [w] = segment.size;
    const box = new THREE.BoxGeometry(w, length, w * 0.8);
    const direction = to.clone().sub(from).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    box.applyQuaternion(quaternion);
    box.translate(mid.x, mid.y, mid.z);
    appendGeometry(box, boneIndex.get(segment.bone)!, positions, normals, skinIndices, skinWeights, indices);
    box.dispose();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeights, 4));
  geometry.setIndex(indices);

  const material = new THREE.MeshStandardMaterial({ color: 0x9a7d5c, roughness: 0.9, metalness: 0 });
  const skeleton = new THREE.Skeleton([...bonesByName.values()]);
  const skinned = new THREE.SkinnedMesh(geometry, material);
  skinned.castShadow = true;
  skinned.bind(skeleton);
  skinned.name = `${BENCHMARK_FIXTURE_LABEL}:${kind}`;

  const root = new THREE.Group();
  root.name = `${BENCHMARK_FIXTURE_LABEL}:${kind}:root`;
  root.add(rootBone);
  root.add(skinned);

  const clip = kind === "humanoid" ? buildHumanoidWalk() : buildQuadrupedTrot();

  const bones = [...bonesByName.values()];
  return {
    root,
    skinned,
    skeleton,
    bones,
    clip,
    boneCount: bones.length,
    vertexCount: positions.length / 3,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

function appendGeometry(
  box: THREE.BoxGeometry,
  bone: number,
  positions: number[],
  normals: number[],
  skinIndices: number[],
  skinWeights: number[],
  indices: number[],
): void {
  const position = box.getAttribute("position");
  const normal = box.getAttribute("normal");
  const base = positions.length / 3;
  for (let i = 0; i < position.count; i += 1) {
    positions.push(position.getX(i), position.getY(i), position.getZ(i));
    normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    skinIndices.push(bone, 0, 0, 0);
    skinWeights.push(1, 0, 0, 0);
  }
  const index = box.getIndex();
  if (index) for (let i = 0; i < index.count; i += 1) indices.push(base + index.getX(i));
}

function track(name: string, axis: THREE.Vector3, amplitude: number, frames: number, fps: number, phase: number): THREE.QuaternionKeyframeTrack {
  const times: number[] = [];
  const values: number[] = [];
  const quaternion = new THREE.Quaternion();
  for (let frame = 0; frame <= frames; frame += 1) {
    times.push(frame / fps);
    const angle = Math.sin((frame / frames) * Math.PI * 2 + phase) * amplitude;
    quaternion.setFromAxisAngle(axis, angle);
    values.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
}

/** A deterministic walk cycle: constant frame-rate, loop-clean (spec §10.8). */
export function buildHumanoidWalk(frames = 24, fps = 24): THREE.AnimationClip {
  const X = new THREE.Vector3(1, 0, 0);
  const tracks = [
    track("armL", X, 0.6, frames, fps, 0),
    track("armR", X, 0.6, frames, fps, Math.PI),
    track("legL", X, 0.7, frames, fps, Math.PI),
    track("legR", X, 0.7, frames, fps, 0),
    track("spine", X, 0.06, frames, fps, Math.PI / 2),
  ];
  return new THREE.AnimationClip("walk", -1, tracks);
}

function buildQuadrupedTrot(frames = 24, fps = 24): THREE.AnimationClip {
  const X = new THREE.Vector3(1, 0, 0);
  const tracks = [
    track("legFL", X, 0.5, frames, fps, 0),
    track("legBR", X, 0.5, frames, fps, 0),
    track("legFR", X, 0.5, frames, fps, Math.PI),
    track("legBL", X, 0.5, frames, fps, Math.PI),
    track("neck", X, 0.08, frames, fps, Math.PI / 3),
  ];
  return new THREE.AnimationClip("walk", -1, tracks);
}
