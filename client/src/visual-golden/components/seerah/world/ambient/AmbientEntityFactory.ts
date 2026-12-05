/**
 * Procedural DEVELOPMENT FALLBACKS for anonymous environmental entities.
 * These segmented meshes are functional navigation/LOD/animation stand-ins,
 * not a claim of final historical realism or licensed character art.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AmbientEntityDefinition, AmbientEntityKind } from "./AmbientTypes";

export interface AmbientVisual {
  root: THREE.Group;
  detail: THREE.Group;
  mid: THREE.Group;
  limbs: THREE.Group[];
  wings: THREE.Group[];
  developmentFallback: boolean;
}

/**
 * Coat families. A herd where every camel is the same beige and every horse
 * the same brown reads as duplicated props; real caravans are piebald. The
 * palette is applied deterministically from the entity id, so the same world
 * always builds the same herd.
 */
const HORSE_COATS = [0x6b4a2f, 0x7a4528, 0x3a2f27, 0x8b8378, 0x9a7b55, 0x5b4436];
const CAMEL_COATS = [0x9a805c, 0x8b6f4e, 0xb09a72, 0x7d6448, 0xa88a60, 0x8f7350];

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
  private material(key: string, color: number, roughness = 0.92): THREE.MeshStandardMaterial {
    let value = this.materials.get(key);
    if (!value) {
      value = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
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
    if (definition.kind === "human") this.buildHuman(definition, detail, limbs);
    else if (definition.kind === "camel" || definition.kind === "horse") this.buildLargeAnimal(definition, detail, limbs);
    else if (definition.kind === "bird") this.buildBird(detail, wings);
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
    return { root, detail, mid, limbs, wings, developmentFallback: true };
  }

  /** A single batched silhouette used by the genuinely instanced far LOD. */
  getFarGeometry(kind: AmbientEntityKind): THREE.BufferGeometry {
    return this.geometry(`far-${kind}`, () => {
      const parts: THREE.BufferGeometry[] = [];
      if (kind === "human") {
        const robe = new THREE.CylinderGeometry(0.2, 0.32, 1.15, 6);
        robe.translate(0, 0.62, 0);
        const head = new THREE.SphereGeometry(0.14, 6, 4);
        head.translate(0, 1.46, 0);
        parts.push(robe, head);
      } else if (kind === "bird") {
        const wings = new THREE.PlaneGeometry(0.85, 0.25);
        wings.rotateX(-Math.PI / 2);
        parts.push(wings);
      } else if (kind === "horse" || kind === "camel") {
        const camel = kind === "camel";
        // A distant animal still has to read as horse or camel: barrel, a
        // clear neck and head above it, four legs, and for the camel the
        // unmistakable hump. One merged silhouette, one draw call.
        const barrel = spanningCapsule(
          camel ? 0.34 : 0.31,
          [0, camel ? 1.28 : 1.16, -0.58],
          [0, camel ? 1.3 : 1.18, 0.58],
          6,
        );
        const neck = spanningCapsule(
          camel ? 0.13 : 0.15,
          [0, camel ? 1.38 : 1.3, camel ? 0.5 : 0.48],
          [0, camel ? 1.92 : 1.78, camel ? 1.02 : 0.92],
          5,
        );
        const head = placedBox(
          camel ? [0.24, 0.28, 0.48] : [0.27, 0.3, 0.5],
          [0, camel ? 2.0 : 1.86, camel ? 1.18 : 1.12],
          camel ? [0.3, 0, 0] : [0.18, 0, 0],
        );
        const muzzle = placedBox(
          [camel ? 0.17 : 0.2, camel ? 0.17 : 0.2, 0.26],
          [0, camel ? 1.94 : 1.8, camel ? 1.43 : 1.4],
        );
        parts.push(barrel, neck, head, muzzle);
        if (camel) {
          const hump = new THREE.SphereGeometry(0.38, 6, 5);
          hump.scale(0.92, 1.1, 1.15);
          hump.translate(0, 1.78, -0.12);
          parts.push(hump);
        } else {
          const tail = spanningCapsule(0.045, [0, 1.36, -0.72], [0, 0.96, -0.94], 4);
          const mane = spanningCapsule(0.05, [0, 1.84, 0.86], [0, 1.55, 0.6], 4);
          parts.push(tail, mane);
        }
        for (const x of camel ? [-0.24, 0.24] : [-0.2, 0.2]) {
          for (const z of camel ? [-0.5, 0.5] : [-0.44, 0.44]) {
            const leg = new THREE.CylinderGeometry(
              camel ? 0.06 : 0.05,
              camel ? 0.05 : 0.042,
              camel ? 0.98 : 0.86,
              4,
            );
            leg.translate(x, camel ? 0.55 : 0.49, z);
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

  private largeDarkMaterial(camel: boolean): THREE.MeshStandardMaterial {
    return this.material(camel ? "camel-dark" : "horse-dark", camel ? 0x6b5540 : 0x3b2e24, 0.97);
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

  private buildHuman(definition: AmbientEntityDefinition, group: THREE.Group, limbs: THREE.Group[]): void {
    const infantry = definition.role === "infantry_unit";
    // Soldiers read a shade duller and stiffer than the marketplace crowd.
    const palettes = infantry
      ? [0x6e6152, 0x75695a, 0x5f5a4e, 0x6b5d4b]
      : [0x76523a, 0x8a6a4b, 0x5e6255, 0x806047, 0x6a5144];
    const slot = this.idHash(definition.id) % palettes.length;
    const cloth = this.material(`human-cloth-${definition.role}-${definition.id.length % 3}`, palettes[slot]);
    const veil = this.material(`human-veil-${definition.role}`, palettes[(slot + 2) % palettes.length]);
    const dark = this.material("human-dark", 0x352b24);
    const leather = this.material("human-leather", 0x4a3826);

    // A long robe from the shoulders to the ankles, slightly flared at the hem.
    const robe = this.mesh(this.geometry("human-robe", () => new THREE.CylinderGeometry(0.2, 0.36, 1.16, 8)), cloth);
    robe.position.y = 0.61;
    group.add(robe);
    // A fuller chest mass under the cloth so the shoulders read, not a tube.
    const torso = this.mesh(this.geometry("human-torso", () => new THREE.CapsuleGeometry(0.21, 0.3, 3, 7)), cloth);
    torso.position.y = 1.22;
    group.add(torso);
    // A woven sash at the waist - a working figure always carries a belt.
    const sash = this.mesh(this.geometry("human-sash", () => new THREE.TorusGeometry(0.215, 0.032, 5, 10)), leather);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.97;
    group.add(sash);

    // The head is fully covered: a veil-toned skull with NO skin and NO face,
    // under a turban, so every figure is faceless by construction. This is the
    // one line the project never crosses.
    const head = this.mesh(this.geometry("human-head", () => new THREE.SphereGeometry(0.15, 9, 7)), veil);
    head.position.y = 1.62;
    head.userData.noFacialIdentity = true;
    group.add(head);
    const turban = this.mesh(this.geometry("human-turban", () => new THREE.CylinderGeometry(0.156, 0.148, 0.1, 9)), veil);
    turban.position.y = 1.7;
    group.add(turban);

    // Cloth sleeves on shoulder pivots (animated by the crowd manager); short
    // leg stubs under the robe so the stride still reads.
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.26, 1.4, 0);
      const arm = this.mesh(this.geometry("human-arm", () => new THREE.CapsuleGeometry(0.05, 0.42, 2, 5)), cloth);
      arm.position.y = -0.24;
      armPivot.add(arm);
      group.add(armPivot);
      limbs.push(armPivot);
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.11, 0.42, 0);
      const leg = this.mesh(this.geometry("human-leg", () => new THREE.CapsuleGeometry(0.06, 0.4, 2, 5)), dark);
      leg.position.y = -0.24;
      legPivot.add(leg);
      group.add(legPivot);
      limbs.push(legPivot);
    }

    if (infantry) {
      // A long spear held upright in the right hand and a round shield on the
      // left arm: the column reads as soldiers, yet the spear is bare and the
      // shield is blank - no emblem, banner-sigil or text names a faction.
      const spear = this.mesh(this.geometry("infantry-spear", () => {
        const shaft = new THREE.CylinderGeometry(0.017, 0.017, 2.1, 5);
        const tip = new THREE.ConeGeometry(0.034, 0.15, 5);
        tip.translate(0, 1.12, 0);
        return mergeGeometries([shaft, tip], false)!;
      }), leather);
      spear.position.set(0.3, 1.12, 0.14);
      spear.rotation.z = -0.06;
      group.add(spear);
      const shield = this.mesh(this.geometry("infantry-shield", () => new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10)), this.material("infantry-shield", 0x6b4f33));
      shield.rotation.x = Math.PI / 2;
      shield.position.set(-0.3, 1.1, 0.16);
      group.add(shield);
      // A small, stable subset of the column carries a unit banner: a tall
      // pole and a BLANK cloth field. Deterministic by id, unassigned, no text.
      if (this.idHash(definition.id) % 6 === 0) {
        const pole = this.mesh(this.geometry("banner-pole", () => new THREE.CylinderGeometry(0.02, 0.02, 2.7, 5)), this.material("banner-pole", 0x4a3a2a));
        pole.position.set(0.34, 1.35, -0.02);
        group.add(pole);
        const fieldMat = this.material("banner-field", 0x7d6a4a);
        fieldMat.side = THREE.DoubleSide;
        const field = this.mesh(this.geometry("banner-field", () => new THREE.PlaneGeometry(0.5, 0.42)), fieldMat);
        field.position.set(0.58, 2.3, -0.02);
        group.add(field);
      }
    }
    if (definition.role === "shepherd") {
      const staff = this.mesh(this.geometry("shepherd-staff", () => new THREE.CylinderGeometry(0.02, 0.02, 1.5, 5)), leather);
      staff.position.set(0.28, 0.82, 0.05);
      staff.rotation.z = 0.05;
      group.add(staff);
    }
    if (definition.role === "porter" || definition.role === "caravan_worker") {
      const bundle = this.mesh(this.geometry("porter-bundle", () => new THREE.BoxGeometry(0.4, 0.44, 0.24)), this.material("bundle", 0x756044));
      bundle.position.set(0, 1.2, -0.26);
      bundle.rotation.z = 0.08;
      group.add(bundle);
    }
    if (definition.role === "water_carrier") {
      const jar = this.mesh(this.geometry("water-jar", () => new THREE.SphereGeometry(0.17, 7, 5)), this.material("jar", 0x8a5937));
      jar.scale.set(0.8, 1.25, 0.8);
      jar.position.set(0.34, 0.9, 0.05);
      group.add(jar);
    }
    if (definition.role === "craftsman") {
      const tool = this.mesh(this.geometry("craft-tool", () => new THREE.CylinderGeometry(0.025, 0.025, 0.5, 5)), dark);
      tool.position.set(0.27, 1.0, 0.2);
      tool.rotation.z = 0.5;
      group.add(tool);
    }
  }

  private buildLargeAnimal(definition: AmbientEntityDefinition, group: THREE.Group, limbs: THREE.Group[]): void {
    const camel = definition.kind === "camel";
    const coat = this.largeCoatMaterial(definition);
    const dark = this.largeDarkMaterial(camel);
    const leather = this.material("animal-leather", 0x5c432d, 0.94);
    const blanketPalette = [0x6e5b3f, 0x7c4a3a, 0x56604d, 0x8a7350];
    const blanket = this.material(
      `animal-blanket-${this.idHash(definition.id) % blanketPalette.length}`,
      blanketPalette[this.idHash(definition.id) % blanketPalette.length],
      0.96,
    );

    // ---- BODY: one merged coat mesh -------------------------------------
    // Barrel, chest, croup, hump, neck, head and muzzle are welded into a
    // single geometry. The silhouette is a real animal from every angle while
    // the whole body costs one draw call; only the legs animate separately.
    const bodyPlate = this.mesh(
      this.geometry(camel ? "camel-body-plate" : "horse-body-plate", () => {
        const parts: THREE.BufferGeometry[] = [];
        if (camel) {
          // A dromedary is tall and narrow, not a barrel: the torso is an
          // ellipsoid squashed on X so a front view reads as a chest and legs.
          const barrel = new THREE.SphereGeometry(1, 10, 7);
          barrel.scale(0.27, 0.34, 0.66);
          barrel.translate(0, 1.36, 0);
          const chest = new THREE.SphereGeometry(0.36, 8, 6);
          chest.scale(0.82, 1.06, 0.88);
          chest.translate(0, 1.34, 0.57);
          const croup = new THREE.SphereGeometry(0.33, 8, 6);
          croup.scale(0.92, 0.96, 1.08);
          croup.translate(0, 1.38, -0.57);
          const hump = new THREE.SphereGeometry(0.38, 9, 7);
          hump.scale(0.78, 1.06, 1.12);
          hump.translate(0, 1.8, -0.12);
          parts.push(barrel, chest, croup, hump);
          // The long dromedary neck rises in two shallow segments instead of
          // one leaning tube, so the head sits forward of the hump correctly.
          parts.push(spanningCapsule(0.135, [0, 1.5, 0.5], [0, 1.88, 0.92], 7));
          parts.push(spanningCapsule(0.105, [0, 1.88, 0.92], [0, 2.04, 1.1], 7));
          // Head and muzzle are tapered capsules, so the profile is an animal
          // head rather than a box sitting on a neck.
          parts.push(spanningCapsule(0.105, [0, 2.06, 1.08], [0, 1.99, 1.3], 6));
          parts.push(spanningCapsule(0.072, [0, 1.99, 1.28], [0, 1.93, 1.46], 6));
          parts.push(spanningCapsule(0.032, [0, 1.44, -0.72], [0, 1.02, -0.94], 4));
        } else {
          const barrel = new THREE.SphereGeometry(1, 10, 7);
          barrel.scale(0.25, 0.3, 0.65);
          barrel.translate(0, 1.27, 0);
          const chest = new THREE.SphereGeometry(0.33, 8, 6);
          chest.scale(0.84, 1.04, 0.88);
          chest.translate(0, 1.23, 0.58);
          const croup = new THREE.SphereGeometry(0.32, 8, 6);
          croup.scale(0.94, 0.98, 1.06);
          croup.translate(0, 1.3, -0.58);
          const withers = new THREE.SphereGeometry(0.22, 7, 5);
          withers.scale(0.85, 0.72, 1.35);
          withers.translate(0, 1.5, 0.34);
          parts.push(barrel, chest, croup, withers);
          parts.push(spanningCapsule(0.145, [0, 1.46, 0.52], [0, 1.86, 0.9], 7));
          // A horse's head hangs forward and down from the poll.
          parts.push(spanningCapsule(0.1, [0, 1.9, 0.88], [0, 1.78, 1.2], 6));
          parts.push(spanningCapsule(0.075, [0, 1.78, 1.18], [0, 1.72, 1.32], 6));
        }
        const merged = mergeGeometries(parts, false)!;
        for (const part of parts) part.dispose();
        return merged;
      }),
      coat,
    );
    group.add(bodyPlate);

    // ---- EARS, MANE, TAIL: one merged dark mesh --------------------------
    const darkParts = this.mesh(
      this.geometry(camel ? "camel-dark-parts" : "horse-dark-parts", () => {
        const parts: THREE.BufferGeometry[] = [];
        if (camel) {
          for (const side of [-1, 1]) {
            const ear = new THREE.ConeGeometry(0.04, 0.11, 4);
            ear.rotateZ(-side * 0.25);
            ear.translate(side * 0.068, 2.12, 1.07);
            parts.push(ear);
          }
          const tuft = new THREE.SphereGeometry(0.065, 6, 4);
          tuft.scale(1, 1.3, 1);
          tuft.translate(0, 0.98, -0.95);
          parts.push(tuft);
        } else {
          for (const side of [-1, 1]) {
            const ear = new THREE.ConeGeometry(0.048, 0.14, 4);
            ear.rotateZ(-side * 0.22);
            ear.translate(side * 0.078, 1.99, 0.9);
            parts.push(ear);
          }
          // Mane follows the crest of the neck rather than standing as a fin.
          parts.push(spanningCapsule(0.05, [0, 1.93, 0.85], [0, 1.58, 0.58], 4));
          const forelock = new THREE.SphereGeometry(0.055, 5, 4);
          forelock.scale(1, 1.4, 0.8);
          forelock.translate(0, 2.0, 0.97);
          parts.push(forelock);
          parts.push(spanningCapsule(0.045, [0, 1.5, -0.74], [0, 1.02, -0.98], 5));
          const tuft = new THREE.SphereGeometry(0.075, 6, 4);
          tuft.scale(1, 1.35, 1);
          tuft.translate(0, 0.98, -1.0);
          parts.push(tuft);
        }
        const merged = mergeGeometries(parts, false)!;
        for (const part of parts) part.dispose();
        return merged;
      }),
      dark,
    );
    group.add(darkParts);

    // ---- LEGS: four animated pivots, each one merged leg + hoof ----------
    // Each leg has a real thigh, cannon and hoof, so it does not read as a
    // stick under the barrel. The whole leg is still one merged geometry.
    const legGeometry = this.geometry(camel ? "camel-leg-merged" : "horse-leg-merged", () => {
      const parts: THREE.BufferGeometry[] = [
        spanningCapsule(camel ? 0.085 : 0.072, [0, 0.03, 0], [0, -0.36, 0.01], 5),
        spanningCapsule(camel ? 0.05 : 0.042, [0, -0.33, 0.01], [0, -1.0, 0], 5),
      ];
      const knee = new THREE.SphereGeometry(camel ? 0.062 : 0.055, 6, 5);
      knee.translate(0, -0.42, 0.012);
      parts.push(knee);
      parts.push(placedBox(
        [camel ? 0.105 : 0.09, camel ? 0.065 : 0.07, camel ? 0.15 : 0.12],
        [0, -1.03, 0.03],
      ));
      const merged = mergeGeometries(parts, false)!;
      for (const part of parts) part.dispose();
      return merged;
    });
    for (const x of [-0.24, 0.24]) {
      for (const z of camel ? [-0.46, 0.48] : [-0.44, 0.46]) {
        const pivot = new THREE.Group();
        pivot.position.set(x, camel ? 1.06 : 1.02, z);
        pivot.add(this.mesh(legGeometry, dark));
        group.add(pivot);
        limbs.push(pivot);
      }
    }

    // ---- TACK: a riderless saddle or a real pack load --------------------
    // Blankets vary by animal; the saddle is neutral, and no rider is ever
    // modelled. Cavalry horses carry a saddle and folded blanket; pack horses
    // and camels carry side baskets and a rolled rug.
    const isCavalry = !camel && definition.role === "cavalry_unit";
    if (isCavalry) {
      const saddle = this.mesh(
        this.geometry("horse-saddle-merged", () => {
          const parts = [
            placedBox([0.4, 0.1, 0.5], [0, 1.6, 0]),
            placedBox([0.09, 0.09, 0.075], [0, 1.68, 0.23]),
            placedBox([0.15, 0.09, 0.065], [0, 1.69, -0.22]),
            spanningCapsule(0.02, [-0.21, 1.54, 0.02], [-0.21, 1.2, 0.02], 4),
            spanningCapsule(0.02, [0.21, 1.54, 0.02], [0.21, 1.2, 0.02], 4),
          ];
          const merged = mergeGeometries(parts, false)!;
          for (const part of parts) part.dispose();
          return merged;
        }),
        leather,
      );
      group.add(saddle);
      const cloth = this.mesh(this.geometry("horse-blanket", () => new THREE.BoxGeometry(0.52, 0.05, 0.82)), blanket);
      cloth.position.set(0, 1.54, 0);
      group.add(cloth);
    } else if (camel) {
      const girth = this.mesh(
        this.geometry("camel-girth", () => {
          const ring = new THREE.TorusGeometry(0.34, 0.024, 5, 12);
          ring.scale(1.04, 1.08, 1);
          ring.translate(0, 1.36, 0.04);
          return ring;
        }),
        leather,
      );
      group.add(girth);
      const baskets = this.mesh(
        this.geometry("camel-baskets", () => {
          const parts: THREE.BufferGeometry[] = [];
          for (const side of [-1, 1]) {
            parts.push(placedBox([0.15, 0.34, 0.44], [side * 0.36, 1.3, 0.1], [0, 0, side * 0.06]));
            parts.push(placedBox([0.19, 0.055, 0.48], [side * 0.36, 1.47, 0.1]));
          }
          const merged = mergeGeometries(parts, false)!;
          for (const part of parts) part.dispose();
          return merged;
        }),
        leather,
      );
      group.add(baskets);
      const roll = this.mesh(
        this.geometry("camel-roll", () => {
          const geometry = new THREE.CylinderGeometry(0.09, 0.09, 0.62, 6);
          geometry.rotateZ(Math.PI / 2);
          geometry.translate(0, 1.66, -0.62);
          return geometry;
        }),
        blanket,
      );
      group.add(roll);
      // A draped saddle cloth over the hump, tinted per animal.
      const pad = this.mesh(this.geometry("camel-pad", () => new THREE.BoxGeometry(0.5, 0.04, 0.56)), blanket);
      pad.position.set(0, 2.15, -0.08);
      group.add(pad);
    } else {
      const girth = this.mesh(
        this.geometry("horse-girth", () => {
          const ring = new THREE.TorusGeometry(0.31, 0.022, 5, 12);
          ring.scale(1.02, 1.08, 1);
          ring.translate(0, 1.26, 0.02);
          return ring;
        }),
        leather,
      );
      group.add(girth);
      const bags = this.mesh(
        this.geometry("horse-pack-bags", () => {
          const parts: THREE.BufferGeometry[] = [];
          for (const side of [-1, 1]) {
            parts.push(placedBox([0.15, 0.3, 0.4], [side * 0.34, 1.32, 0.02], [0, 0, side * 0.05]));
            parts.push(placedBox([0.19, 0.05, 0.44], [side * 0.34, 1.47, 0.02]));
          }
          const merged = mergeGeometries(parts, false)!;
          for (const part of parts) part.dispose();
          return merged;
        }),
        leather,
      );
      group.add(bags);
      const roll = this.mesh(
        this.geometry("horse-pack-roll", () => {
          const geometry = new THREE.CylinderGeometry(0.08, 0.08, 0.54, 6);
          geometry.rotateZ(Math.PI / 2);
          geometry.translate(0, 1.63, -0.34);
          return geometry;
        }),
        blanket,
      );
      group.add(roll);
      const cloth = this.mesh(this.geometry("horse-pack-blanket", () => new THREE.BoxGeometry(0.56, 0.04, 0.78)), blanket);
      cloth.position.set(0, 1.54, 0.02);
      group.add(cloth);
    }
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
