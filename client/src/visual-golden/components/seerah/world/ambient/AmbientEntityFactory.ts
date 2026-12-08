/**
 * Procedural figures for anonymous environmental entities.
 *
 * The living worlds used to show segmented primitives — a barrel with sticks
 * for legs and a blank ball for a head — which read as toys rather than as
 * people and animals. The production body rig now lives in
 * `RealisticFigures`: real skeletons, species-correct anatomy and a gait that
 * matches how each creature actually moves.
 *
 * What these figures are NOT:
 * - They never represent the Prophet ﷺ, a Companion, or any named person.
 *   Every human is an ordinary anonymous bystander with a non-identifying
 *   face, and no figure carries an emblem or a pose that could imply one.
 * - They are built from geometry primitives in code. Nothing is traced from a
 *   photograph or a scan of a real person.
 *
 * The `developmentFallback` flag stays honest: these are still procedurally
 * generated at runtime, not licensed production character art.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AmbientEntityDefinition, AmbientEntityKind } from "./AmbientTypes";
import {
  createRealisticFigure,
  HUMAN_SKIN_TONES,
  type RealisticFigure,
  type RealisticFigureState,
  type RealisticTack,
} from "./RealisticFigures";

export interface AmbientVisual {
  root: THREE.Group;
  detail: THREE.Group;
  mid: THREE.Group;
  limbs: THREE.Group[];
  wings: THREE.Group[];
  developmentFallback: boolean;
  /**
   * Optional per-entity gait driver. When a figure has a real rig, the crowd
   * manager calls this instead of the generic limb swing, so a camel paces
   * and a human walks with contralateral arms.
   */
  animate?: (phase: number, speed: number, state: RealisticFigureState) => void;
}

/**
 * Coat families. A herd where every camel is the same beige and every horse
 * the same brown reads as duplicated props; real caravans are piebald. The
 * palette is applied deterministically from the entity id, so the same world
 * always builds the same herd.
 */
const HORSE_COATS = [0x6b4a2f, 0x7a4528, 0x3a2f27, 0x8b8378, 0x9a7b55, 0x5b4436];
const CAMEL_COATS = [0x9a805c, 0x8b6f4e, 0xb09a72, 0x7d6448, 0xa88a60, 0x8f7350];
/** Ordinary cloth for anonymous bystanders. Nothing encodes a faction. */
const HUMAN_CLOTH = [0x76523a, 0x8a6a4b, 0x5e6255, 0x806047, 0x6a5144, 0x715f52];

/** Build a capsule that spans two points (caps included). */
function spanningCapsule(
  radius: number,
  from: [number, number, number],
  to: [number, number, number],
  radialSegments = 6,
): THREE.BufferGeometry {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const distance = direction.length();
  const geometry = new THREE.CapsuleGeometry(
    radius,
    Math.max(0.01, distance - radius * 2),
    3,
    radialSegments,
  );
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize(),
    ),
  );
  geometry.translate(
    (start.x + end.x) / 2,
    (start.y + end.y) / 2,
    (start.z + end.z) / 2,
  );
  return geometry;
}

/** A box with an authored size, position and optional Euler rotation. */
function placedBox(
  size: [number, number, number],
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(...size);
  geometry.rotateX(rotation[0]);
  geometry.rotateY(rotation[1]);
  geometry.rotateZ(rotation[2]);
  geometry.translate(...position);
  return geometry;
}

export class AmbientEntityFactory {
  private readonly geometries = new Map<string, THREE.BufferGeometry>();
  private readonly materials = new Map<string, THREE.MeshStandardMaterial>();
  private disposed = false;

  private geometry(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let value = this.geometries.get(key);
    if (!value) { value = create(); this.geometries.set(key, value); }
    return value;
  }
  private material(
    key: string,
    color: number,
    roughness = 0.92,
    options?: { metalness?: number; side?: THREE.Side },
  ): THREE.MeshStandardMaterial {
    let value = this.materials.get(key);
    if (!value) {
      value = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: options?.metalness ?? 0,
        ...(options?.side !== undefined ? { side: options.side } : {}),
      });
      this.materials.set(key, value);
    }
    return value;
  }
  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = false; // ambient shadows are the first performance budget to shed
    mesh.receiveShadow = true;
    return mesh;
  }

  createFallback(definition: AmbientEntityDefinition): AmbientVisual {
    if (this.disposed) throw new Error("AmbientEntityFactory is disposed");
    const root = new THREE.Group();
    const detail = new THREE.Group();
    const mid = new THREE.Group();
    root.add(detail, mid);
    root.name = definition.id;
    root.userData = {
      anonymousEnvironmentalEntity: true,
      sacredPersonalityMapping: null,
      developmentFallback: true,
      role: definition.role,
      preset: definition.preset,
    };
    const limbs: THREE.Group[] = [];
    const wings: THREE.Group[] = [];
    let animate: AmbientVisual["animate"];

    if (definition.kind === "human" || definition.kind === "camel" || definition.kind === "horse") {
      // The production rig: real anatomy, real joints, a species-correct gait.
      const figure = this.createRealistic(definition);
      detail.add(figure.group);
      animate = figure.animate;
      // The generic limb list stays empty for rigged figures: their own gait
      // owns every joint, and a second rotation pass would fight it.
    } else if (definition.kind === "bird") this.buildBird(detail, wings);
    else this.buildSmallAnimal(definition, detail, limbs);

    const midMaterial =
      definition.kind === "horse" || definition.kind === "camel"
        ? this.largeCoatMaterial(definition)
        : this.farMaterial(definition.kind);
    const farMesh = this.mesh(this.getFarGeometry(definition.kind), midMaterial);
    if (definition.kind === "bird") farMesh.position.y = 0.2;
    mid.add(farMesh);
    root.scale.setScalar(definition.scale);
    detail.visible = false;
    mid.visible = false;
    return { root, detail, mid, limbs, wings, developmentFallback: true, animate };
  }

  /**
   * Build one realistic figure and dress it with the tack its role implies.
   * A riderless saddle, a pack load or a working tool — never a rider.
   */
  private createRealistic(definition: AmbientEntityDefinition): RealisticFigure {
    const camel = definition.kind === "camel";
    const infantry = definition.role === "infantry_unit";
    const cavalry = definition.role === "cavalry_unit";
    const coat = camel
      ? CAMEL_COATS[this.idHash(definition.id) % CAMEL_COATS.length]
      : definition.kind === "horse"
        ? HORSE_COATS[this.idHash(definition.id) % HORSE_COATS.length]
        : HUMAN_CLOTH[this.idHash(definition.id) % HUMAN_CLOTH.length];
    const accent = camel
      ? CAMEL_COATS[(this.idHash(definition.id) + 2) % CAMEL_COATS.length]
      : definition.kind === "horse"
        ? HORSE_COATS[(this.idHash(definition.id) + 3) % HORSE_COATS.length]
        : 0x2a2119;

    const tack: RealisticTack = camel
      ? "pack"
      : cavalry
        ? "saddle"
        : definition.kind === "horse"
          ? "pack"
          : "none";

    const figure = createRealisticFigure(
      {
        kind: definition.kind as "human" | "camel" | "horse",
        coat,
        accent,
        tack,
        variant: (this.idHash(definition.id) % 1000) / 1000,
      },
      (color, options) => this.material(`figure-${color}-${options?.roughness ?? 1}`, color, options?.roughness ?? 0.93, options),
    );

    if (definition.kind === "human") this.dressHuman(definition, figure);
    else this.dressAnimal(definition, figure, tack);
    return figure;
  }

  /** Tools, loads and kit for an ordinary anonymous person. */
  private dressHuman(definition: AmbientEntityDefinition, figure: RealisticFigure): void {
    const leather = this.material("figure-leather", 0x4a3826, 0.92);
    const cloth = this.material("figure-kit-cloth", 0x6b5b45, 0.95);

    if (definition.role === "porter" || definition.role === "caravan_worker") {
      const bundle = this.mesh(this.geometry("porter-bundle", () => new THREE.BoxGeometry(0.36, 0.4, 0.22)), cloth);
      bundle.position.set(0, 1.16, -0.24);
      bundle.rotation.z = 0.06;
      figure.attach.add(bundle);
    }
    if (definition.role === "water_carrier") {
      const jar = this.mesh(this.geometry("water-jar", () => new THREE.SphereGeometry(0.16, 8, 6)), this.material("figure-jar", 0x8a5937, 0.9));
      jar.scale.set(0.78, 1.25, 0.78);
      jar.position.set(0.3, 0.92, 0.06);
      figure.attach.add(jar);
    }
    if (definition.role === "shepherd") {
      const staff = this.mesh(this.geometry("shepherd-staff", () => new THREE.CylinderGeometry(0.018, 0.018, 1.5, 5)), leather);
      staff.position.set(0.26, 0.82, 0.06);
      staff.rotation.z = 0.05;
      figure.attach.add(staff);
    }
    if (definition.role === "craftsman") {
      const tool = this.mesh(this.geometry("craft-tool", () => new THREE.CylinderGeometry(0.022, 0.022, 0.48, 5)), leather);
      tool.position.set(0.26, 1.02, 0.18);
      tool.rotation.z = 0.5;
      figure.attach.add(tool);
    }
    if (definition.role === "infantry_unit") {
      // A spear and a plain round shield: the column reads as soldiers, yet
      // nothing carries an emblem, sigil or text that could name a faction.
      const spear = this.mesh(this.geometry("infantry-spear", () => {
        const shaft = new THREE.CylinderGeometry(0.015, 0.015, 2.05, 5);
        const tip = new THREE.ConeGeometry(0.032, 0.14, 5);
        tip.translate(0, 1.1, 0);
        return mergeGeometries([shaft, tip], false)!;
      }), leather);
      spear.position.set(0.29, 1.1, 0.12);
      spear.rotation.z = -0.05;
      figure.attach.add(spear);
      const shield = this.mesh(this.geometry("infantry-shield", () => new THREE.CylinderGeometry(0.19, 0.19, 0.035, 12)), this.material("figure-shield", 0x6b4f33, 0.9));
      shield.rotation.x = Math.PI / 2;
      shield.position.set(-0.28, 1.12, 0.15);
      figure.attach.add(shield);
    }
  }

  /** A saddle, a pack load or a rolled rug — never a rider. */
  private dressAnimal(
    definition: AmbientEntityDefinition,
    figure: RealisticFigure,
    tack: RealisticTack,
  ): void {
    const camel = definition.kind === "camel";
    const leather = this.material("figure-tack-leather", 0x5c432d, 0.94);
    const blanket = this.material(
      `figure-blanket-${this.idHash(definition.id) % 4}`,
      [0x6e5b3f, 0x7c4a3a, 0x56604d, 0x8a7350][this.idHash(definition.id) % 4],
      0.96,
    );

    if (tack === "saddle") {
      // The seat is built at the origin and then placed on the animal's own
      // back line, because the two species do not share a spine: a dromedary
      // carries a flat back at 1.69 m behind the hump, while a horse's back
      // dips to 1.41 m just behind the withers. A single baked height put
      // the camel's saddle deep inside its barrel.
      const saddle = this.mesh(this.geometry("figure-saddle", () => {
        const seat = new THREE.BoxGeometry(0.36, 0.09, 0.44);
        const pommel = new THREE.BoxGeometry(0.08, 0.08, 0.07);
        pommel.translate(0, 0.07, 0.19);
        const cantle = new THREE.BoxGeometry(0.14, 0.08, 0.06);
        cantle.translate(0, 0.08, -0.19);
        return mergeGeometries([seat, pommel, cantle], false)!;
      }), leather);
      saddle.position.set(0, camel ? 1.69 : 1.41, camel ? -0.58 : 0.02);
      figure.attach.add(saddle);
      const cloth = this.mesh(this.geometry("figure-saddle-cloth", () => new THREE.BoxGeometry(0.48, 0.04, 0.72)), blanket);
      cloth.position.set(0, camel ? 1.66 : 1.38, camel ? -0.58 : 0.02);
      figure.attach.add(cloth);
      return;
    }
    if (tack === "pack") {
      // The load hangs on the flanks, clear of the hump on a camel and clear
      // of the saddle line on a horse. The geometry is cached per species:
      // one shared cache handed every horse the camel's basket placement.
      const basketX = camel ? 0.34 : 0.31;
      const basketY = camel ? 1.4 : 1.32;
      const basketZ = camel ? 0.02 : 0.0;
      // A woven pannier: a tapered basket with a heavier rim. A plain box
      // read as a grey cube stuck to the animal's side.
      const panniers = this.mesh(this.geometry(`figure-panniers-${camel ? "camel" : "horse"}`, () => {
        const parts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
          const body = new THREE.CylinderGeometry(0.135, 0.1, 0.32, 9);
          body.rotateZ(Math.PI / 2);
          body.scale(1, 0.8, 1);
          body.translate(side * basketX, basketY, basketZ);
          parts.push(body);
          const rim = new THREE.CylinderGeometry(0.142, 0.142, 0.04, 9);
          rim.rotateZ(Math.PI / 2);
          rim.scale(1, 0.8, 1);
          rim.translate(side * basketX, basketY + 0.15, basketZ);
          parts.push(rim);
          const foot = new THREE.CylinderGeometry(0.104, 0.104, 0.03, 9);
          foot.rotateZ(Math.PI / 2);
          foot.scale(1, 0.8, 1);
          foot.translate(side * basketX, basketY - 0.155, basketZ);
          parts.push(foot);
        }
        return mergeGeometries(parts, false)!;
      }), blanket);
      figure.attach.add(panniers);
      // The lashings that hold the load to the animal.
      const lashings = this.mesh(this.geometry(`figure-lashings-${camel ? "camel" : "horse"}`, () => {
        const parts: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
          const strap = new THREE.BoxGeometry(0.035, 0.34, 0.44);
          strap.translate(side * basketX, basketY, basketZ);
          parts.push(strap);
          const top = new THREE.BoxGeometry(0.035, 0.04, 0.46);
          top.translate(side * basketX, basketY + 0.17, basketZ);
          parts.push(top);
        }
        return mergeGeometries(parts, false)!;
      }), leather);
      figure.attach.add(lashings);
      const roll = this.mesh(this.geometry(`figure-roll-${camel ? "camel" : "horse"}`, () => {
        const geometry = new THREE.CylinderGeometry(0.08, 0.08, camel ? 0.56 : 0.5, 6);
        geometry.rotateZ(Math.PI / 2);
        return geometry;
      }), blanket);
      // The roll rests on top of the back line rather than sinking into it.
      roll.position.set(0, camel ? 1.78 : 1.5, camel ? -0.64 : -0.34);
      figure.attach.add(roll);
    }
  }

  /**
   * A single batched silhouette used by the genuinely instanced far LOD.
   *
   * The proportions match the detailed rig (see `RealisticFigures`) so a
   * figure does not change shape when the LOD swaps. A distant animal still
   * has to read as horse or camel: barrel, a clear neck and head above it,
   * four legs, and for the camel the unmistakable hump.
   */
  getFarGeometry(kind: AmbientEntityKind): THREE.BufferGeometry {
    return this.geometry(`far-${kind}`, () => {
      const parts: THREE.BufferGeometry[] = [];
      if (kind === "human") {
        // Torso, shoulders, head and legs in one silhouette.
        const torso = new THREE.SphereGeometry(0.185, 7, 5);
        torso.scale(1.02, 1.42, 0.74);
        torso.translate(0, 1.2, 0);
        const hips = new THREE.SphereGeometry(0.16, 6, 4);
        hips.scale(1.06, 0.72, 0.86);
        hips.translate(0, 0.93, 0);
        const head = new THREE.SphereGeometry(0.112, 6, 5);
        head.scale(0.94, 1.12, 1.02);
        head.translate(0, 1.63, 0);
        const neck = new THREE.CylinderGeometry(0.05, 0.058, 0.14, 5);
        neck.translate(0, 1.5, 0);
        parts.push(torso, hips, head, neck);
        for (const x of [-0.09, 0.09]) {
          const leg = new THREE.CylinderGeometry(0.055, 0.035, 0.86, 4);
          leg.translate(x, 0.46, 0);
          parts.push(leg);
        }
        for (const x of [-0.175, 0.175]) {
          const arm = new THREE.CylinderGeometry(0.04, 0.03, 0.52, 4);
          arm.translate(x, 1.12, 0);
          parts.push(arm);
        }
      } else if (kind === "bird") {
        const wings = new THREE.PlaneGeometry(0.85, 0.25);
        wings.rotateX(-Math.PI / 2);
        parts.push(wings);
      } else if (kind === "horse" || kind === "camel") {
        const camel = kind === "camel";
        const bodyY = camel ? 1.46 : 1.16;
        // A single capsule barrel keeps the far silhouette as smooth as the
        // detailed rig, so the LOD swap does not change the animal's shape.
        const barrel = new THREE.CapsuleGeometry(camel ? 0.27 : 0.25, camel ? 0.96 : 0.94, 3, 9);
        barrel.rotateX(Math.PI / 2);
        barrel.scale(camel ? 0.82 : 0.8, 1, 1);
        barrel.translate(0, bodyY, -0.06);
        parts.push(barrel);
        const neckBase: [number, number, number] = [0, bodyY + (camel ? 0.14 : 0.14), camel ? 0.52 : 0.5];
        const poll: [number, number, number] = [
          0,
          bodyY + (camel ? 0.9 : 0.68),
          camel ? 0.78 : 0.72,
        ];
        parts.push(spanningCapsule(camel ? 0.14 : 0.16, neckBase, poll, 6));
        const head = new THREE.SphereGeometry(camel ? 0.085 : 0.095, 6, 5);
        head.scale(camel ? 0.86 : 0.82, 1, camel ? 1.12 : 1.05);
        head.translate(0, poll[1], poll[2]);
        const muzzle = new THREE.SphereGeometry(camel ? 0.05 : 0.055, 5, 4);
        muzzle.scale(0.86, 0.8, 1.05);
        muzzle.translate(0, poll[1] - (camel ? 0.1 : 0.16), poll[2] + (camel ? 0.24 : 0.2));
        parts.push(head, muzzle);
        if (camel) {
          const hump = new THREE.SphereGeometry(0.3, 7, 6);
          hump.scale(0.72, 0.95, 1.15);
          hump.translate(0, bodyY + 0.22, -0.2);
          parts.push(hump);
        } else {
          const withers = new THREE.SphereGeometry(0.13, 6, 5);
          withers.scale(0.62, 0.6, 1.5);
          withers.translate(0, bodyY + 0.24, 0.3);
          const tail = spanningCapsule(0.04, [0, bodyY + 0.08, -0.78], [0, bodyY - 0.4, -0.86], 4);
          const mane = spanningCapsule(0.045, [0, bodyY + 0.68, 0.62], [0, bodyY + 0.3, 0.5], 4);
          parts.push(withers, tail, mane);
        }
        const legX = camel ? 0.19 : 0.17;
        const legZ = camel ? [0.46, -0.58] : [0.5, -0.55];
        const legLength = camel ? 1.34 : 1.02;
        for (const x of [-legX, legX]) {
          for (const z of legZ) {
            const leg = new THREE.CylinderGeometry(camel ? 0.075 : 0.065, camel ? 0.036 : 0.03, legLength, 4);
            leg.translate(x, legLength / 2, z);
            parts.push(leg);
          }
        }
      } else {
        const body = new THREE.CapsuleGeometry(0.2, 0.55, 2, 5);
        body.rotateX(Math.PI / 2);
        body.translate(0, 0.48, 0);
        const head = new THREE.BoxGeometry(0.18, 0.2, 0.25);
        head.translate(0, 0.62, 0.52);
        parts.push(body, head);
        const leg = new THREE.CylinderGeometry(0.035, 0.03, 0.4, 4);
        for (const x of [-0.13, 0.13]) {
          for (const z of [-0.22, 0.22]) {
            const part = leg.clone();
            part.translate(x, 0.2, z);
            parts.push(part);
          }
        }
        leg.dispose();
      }
      const merged = mergeGeometries(parts, false)!;
      for (const part of parts) part.dispose();
      return merged;
    });
  }

  farMaterial(kind: AmbientEntityKind): THREE.MeshStandardMaterial {
    const colors: Record<AmbientEntityKind, number> = {
      human: 0x6f5138,
      horse: 0x554236,
      camel: 0x8b7355,
      sheep: 0xc0b7a1,
      goat: 0x756b5b,
      bird: 0x39352f,
    };
    const material = this.material(`far-${kind}`, colors[kind]);
    if (kind === "bird") material.side = THREE.DoubleSide;
    return material;
  }

  /** Deterministic coat variant for a horse or camel, cached by palette slot. */
  private largeCoatMaterial(definition: AmbientEntityDefinition): THREE.MeshStandardMaterial {
    const camel = definition.kind === "camel";
    const palette = camel ? CAMEL_COATS : HORSE_COATS;
    const slot = this.idHash(definition.id) % palette.length;
    return this.material(`${camel ? "camel" : "horse"}-coat-${slot}`, palette[slot], 0.95);
  }

  /**
   * A stable, tiny integer hash of an id. Used to spread a deterministic
   * subset of the column across visual variants (a banner bearer, a darker
   * cloak) without any per-entity randomness that could change between runs.
   */
  private idHash(id: string): number {
    let h = 2166136261;
    for (let i = 0; i < id.length; i += 1) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  private buildSmallAnimal(definition: AmbientEntityDefinition, group: THREE.Group, limbs: THREE.Group[]): void {
    const goat = definition.kind === "goat";
    const coat = this.material(goat ? "goat-coat" : "sheep-coat", goat ? 0x776c5b : 0xc2b9a4);
    const body = this.mesh(this.geometry("small-animal-body", () => new THREE.CapsuleGeometry(0.23, 0.52, 3, 6)), coat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.48;
    group.add(body);
    const head = this.mesh(this.geometry("small-animal-head", () => new THREE.BoxGeometry(0.22, 0.24, 0.3)), coat);
    head.position.set(0, 0.58, 0.52);
    group.add(head);
    for (const x of [-0.14, 0.14]) for (const z of [-0.2, 0.2]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.36, z);
      const leg = this.mesh(this.geometry("small-animal-leg", () => new THREE.CylinderGeometry(0.035, 0.028, 0.38, 5)), this.material("animal-dark", 0x382d25));
      leg.position.y = -0.19;
      pivot.add(leg);
      group.add(pivot);
      limbs.push(pivot);
    }
  }

  private buildBird(group: THREE.Group, wings: THREE.Group[]): void {
    const mat = this.material("bird", 0x3e3931);
    mat.side = THREE.DoubleSide;
    const body = this.mesh(this.geometry("bird-body", () => new THREE.CapsuleGeometry(0.06, 0.18, 2, 5)), mat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      const wing = this.mesh(this.geometry("bird-wing", () => new THREE.PlaneGeometry(0.42, 0.18)), mat);
      wing.position.x = side * 0.22;
      wing.rotation.x = -Math.PI / 2;
      pivot.add(wing);
      group.add(pivot);
      wings.push(pivot);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const geometry of this.geometries.values()) geometry.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.geometries.clear();
    this.materials.clear();
  }
}
