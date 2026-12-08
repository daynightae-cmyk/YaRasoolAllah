/**
 * WorldAtmosphere — Sky, fog, lighting, and environmental particles.
 *
 * Features:
 * - Procedural sky dome with gradient
 * - Volumetric fog with height falloff
 * - Dynamic sun with time-of-day support
 * - Wind-driven sand/dust particles (GPU-accelerated)
 * - Distant horizon mountains/mesas
 * - Graphics tier adaptation
 * - Reduced motion: static particles, no animation
 */

import * as THREE from "three";
import type { WorldSceneConfig, WorldGraphicsTier, WorldRuntimeContext } from "./world-types";

/** Particle system for wind-blown sand/dust. */
export class WorldParticleSystem {
  private readonly context: WorldRuntimeContext;
  private readonly config: {
    count: number;
    area: THREE.Box3;
    particleSize: number;
    color: THREE.Color | THREE.Color[];
    opacity: number;
    velocity: THREE.Vector3;
    turbulence: number;
    lifetime: number;
  };
  private points: THREE.Points | null = null;
  private geometry: THREE.BufferGeometry | null = null;
  private material: THREE.PointsMaterial | null = null;
  private positions: Float32Array | null = null;
  private velocities: Float32Array | null = null;
  private lifetimes: Float32Array | null = null;
  private ages: Float32Array | null = null;
  private time = 0;
  private reducedMotion = false;
  /** Shared wind vector (XZ) fed by the environment so the dust blows in the
   * same direction as the cloth, the sky haze and the ground detail. */
  private readonly sharedWind = new THREE.Vector2();
  private windStrength = 1;

  constructor(
    context: WorldRuntimeContext,
    config: WorldParticleSystemConfig,
    densityScale = 1,
  ) {
    this.context = context;
    this.config = {
      count: Math.max(
        8,
        Math.round(config.count * THREE.MathUtils.clamp(densityScale, 0.25, 1)),
      ),
      area: config.area,
      particleSize: config.particleSize,
      color: config.color,
      opacity: config.opacity,
      velocity: config.velocity,
      turbulence: config.turbulence,
      lifetime: config.lifetime,
    };
  }

  /** Build the particle system. */
  build(): THREE.Points {
    const count = this.config.count;
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    this.lifetimes = new Float32Array(count);
    this.ages = new Float32Array(count);

    const { area } = this.config;
    const size = new THREE.Vector3().subVectors(area.max, area.min);
    const center = new THREE.Vector3().addVectors(area.max, area.min).multiplyScalar(0.5);

    for (let i = 0; i < count; i++) {
      this.resetParticle(i, center, size);
      this.ages[i] = Math.random() * this.lifetimes[i]; // Stagger
    }

    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("aLifetime", new THREE.BufferAttribute(this.lifetimes, 1));
    this.geometry.setAttribute("aAge", new THREE.BufferAttribute(this.ages, 1));

    // Custom shader for particle animation
    const colorArray = Array.isArray(this.config.color) ? this.config.color : [this.config.color];
    const colorUniforms = colorArray.map((c, i) => ({ value: c }));

    this.material = new THREE.PointsMaterial({
      size: this.config.particleSize,
      color: colorArray[0],
      transparent: true,
      opacity: this.config.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false; // Particles cover large area

    this.context.registerDisposable(() => this.dispose());
    return this.points;
  }

  /** Reset a single particle. */
  private resetParticle(index: number, center: THREE.Vector3, size: THREE.Vector3): void {
    if (!this.positions || !this.velocities || !this.lifetimes) return;

    // Spawn within area, biased toward upwind edge
    const upwindBias = 0.3;
    const x = center.x + (Math.random() - 0.5 + upwindBias) * size.x;
    const z = center.z + (Math.random() - 0.5) * size.z;
    const y = center.y + Math.random() * size.y * 0.5 + size.y * 0.1;

    this.positions[index * 3] = x;
    this.positions[index * 3 + 1] = y;
    this.positions[index * 3 + 2] = z;

    // Base velocity + turbulence
    const turb = this.config.turbulence;
    this.velocities[index * 3] = this.config.velocity.x + (Math.random() - 0.5) * turb;
    this.velocities[index * 3 + 1] = this.config.velocity.y + Math.random() * turb * 0.2;
    this.velocities[index * 3 + 2] = this.config.velocity.z + (Math.random() - 0.5) * turb;

    this.lifetimes[index] = this.config.lifetime * (0.7 + Math.random() * 0.6);
  }

  /** Feed the shared wind field (XZ, world metres/second) so the dust blows
   * in the same direction as the cloth, the sky haze and the ground detail.
   * The particles add a light time-based gust on top, but the direction now
   * comes from the real environment, not a private sine wave. */
  setWind(x: number, z: number, strength = 1): void {
    this.sharedWind.set(x, z);
    this.windStrength = THREE.MathUtils.clamp(strength, 0, 3);
  }

  /** Update particles each frame. */
  update(deltaTime: number, elapsedTime: number, playerPosition: THREE.Vector3): void {
    if (!this.points || !this.geometry || !this.positions || !this.velocities || !this.lifetimes || !this.ages) return;
    if (this.reducedMotion) return;

    this.time += deltaTime;
    const { area } = this.config;
    const size = new THREE.Vector3().subVectors(area.max, area.min);
    const center = new THREE.Vector3().addVectors(area.max, area.min).multiplyScalar(0.5);

    // The dominant drift is the shared wind; a small time-based gust keeps the
    // field from reading as a rigid, unlit sheet. The shared vector is already
    // wind-speed-scaled (m/s), so we take its DIRECTION and scale it with a
    // modest gust so the dust reads a coherent breeze, not a gale.
    const gustX = Math.sin(elapsedTime * 0.3) * 0.18 + Math.sin(elapsedTime * 0.7) * 0.12;
    const gustZ = Math.cos(elapsedTime * 0.25) * 0.16 + Math.cos(elapsedTime * 0.6) * 0.1;
    const swx = this.sharedWind.x, swz = this.sharedWind.y;
    const sMag = Math.hypot(swx, swz);
    const dirX = sMag > 1e-4 ? swx / sMag : 0;
    const dirZ = sMag > 1e-4 ? swz / sMag : 0;
    const gustScale = 0.55 * this.windStrength;
    const windX = dirX * gustScale + gustX;
    const windZ = dirZ * gustScale + gustZ;

    for (let i = 0; i < this.config.count; i++) {
      this.ages[i] += deltaTime;

      if (this.ages[i] >= this.lifetimes[i]) {
        this.resetParticle(i, center, size);
        this.ages[i] = 0;
        continue;
      }

      // Update position
      const vx = this.velocities[i * 3] + windX * this.config.turbulence * 0.5;
      const vy = this.velocities[i * 3 + 1];
      const vz = this.velocities[i * 3 + 2] + windZ * this.config.turbulence * 0.5;

      this.positions[i * 3] += vx * deltaTime;
      this.positions[i * 3 + 1] += vy * deltaTime;
      this.positions[i * 3 + 2] += vz * deltaTime;

      // Wrap around area (infinite scrolling)
      if (this.positions[i * 3] > area.max.x) this.positions[i * 3] = area.min.x;
      if (this.positions[i * 3] < area.min.x) this.positions[i * 3] = area.max.x;
      if (this.positions[i * 3 + 2] > area.max.z) this.positions[i * 3 + 2] = area.min.z;
      if (this.positions[i * 3 + 2] < area.min.z) this.positions[i * 3 + 2] = area.max.z;
      if (this.positions[i * 3 + 1] > area.max.y) this.positions[i * 3 + 1] = area.min.y;
      if (this.positions[i * 3 + 1] < area.min.y) this.positions[i * 3 + 1] = area.max.y;

      // Fade by age
      const ageRatio = this.ages[i] / this.lifetimes[i];
      // Could modulate alpha in shader, but PointsMaterial doesn't support per-particle alpha easily
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aAge.needsUpdate = true;
  }

  /** Set reduced motion mode. */
  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  /** Dispose resources. */
  dispose(): void {
    this.geometry?.dispose();
    this.material?.dispose();
    this.points = null;
    this.geometry = null;
    this.material = null;
    this.positions = null;
    this.velocities = null;
    this.lifetimes = null;
    this.ages = null;
  }
}

/**
 * The uniforms the living sky is painted with. The environment owns them and
 * repaints them as the sun travels, so the sky, the fog and the light always
 * agree about the hour of the day.
 */
export interface WorldSkyUniforms {
  uHorizon: { value: THREE.Color };
  uZenith: { value: THREE.Color };
  uSunDirection: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  /** 0 at night, 1 in full daylight - drives the disc, the halo and the warmth. */
  uSunIntensity: { value: number };
  /** Seconds - the cirrus drifts with it. */
  uTime: { value: number };
  /** 0..1 - how much dust the air carries. */
  uHaze: { value: number };
  /** 0..1 - how much high cloud the sky carries. */
  uCirrus: { value: number };
}

/**
 * The sky dome.
 *
 * A painted dome is a wall of flat colour: the gradient bands, the sun is a
 * sticker and the horizon is a hard line. This dome is lit per pixel instead.
 * The colour is composed in the fragment shader - a horizon-to-zenith ramp,
 * the warm band of light that gathers around the sun's azimuth, a Mie halo,
 * the sun's own disc, and thin high cirrus that drifts with the wind - and it
 * is written into the standard material pipeline, so it takes the same ACES
 * tone mapping and the same output colour space as the rest of the world.
 *
 * The environment repaints `uHorizon` / `uZenith` as the day turns, and
 * `uSunDirection` follows the solar arc, so dawn, noon, dusk and night are
 * one continuous sky rather than four different skies.
 */
export function createSkyDome(config: WorldSceneConfig, graphicsTier: WorldGraphicsTier): THREE.Mesh {
  const radius = Math.max(config.bounds.width, config.bounds.depth) * 1.2;
  // The shading is per pixel, so the dome itself can stay cheap.
  const segments = graphicsTier === "low" ? 20 : 32;
  const rings = graphicsTier === "low" ? 12 : 20;

  const geometry = new THREE.SphereGeometry(radius, segments, rings);

  const skyColor = new THREE.Color(config.skyColor);
  const sunColor = new THREE.Color(config.sunColor);
  const horizonColor = new THREE.Color(config.fogColor).lerp(sunColor, 0.3);
  const zenithColor = skyColor.clone().multiplyScalar(0.6);

  // The vertex colours stay as a fallback palette: if the injected shader is
  // ever unavailable, the dome still shows a believable gradient.
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const normalizedY = THREE.MathUtils.clamp(y / radius, 0, 1);
    const color = horizonColor
      .clone()
      .lerp(skyColor, Math.pow(normalizedY, 0.42))
      .lerp(zenithColor, Math.pow(normalizedY, 1.8) * 0.55);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const uniforms: WorldSkyUniforms = {
    uHorizon: { value: horizonColor.clone() },
    uZenith: { value: zenithColor.clone() },
    uSunDirection: { value: config.sunPosition.clone().normalize() },
    uSunColor: { value: sunColor.clone() },
    uSunIntensity: { value: 1 },
    uTime: { value: 0 },
    uHaze: { value: 0.3 },
    uCirrus: { value: graphicsTier === "low" ? 0.4 : 0.7 },
  };

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  // The sky is written into the built-in pipeline instead of a raw shader so
  // it keeps the renderer's tone mapping, output colour space and dithering.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHorizon = uniforms.uHorizon;
    shader.uniforms.uZenith = uniforms.uZenith;
    shader.uniforms.uSunDirection = uniforms.uSunDirection;
    shader.uniforms.uSunColor = uniforms.uSunColor;
    shader.uniforms.uSunIntensity = uniforms.uSunIntensity;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uHaze = uniforms.uHaze;
    shader.uniforms.uCirrus = uniforms.uCirrus;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vSkyDirection;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vSkyDirection = normalize( position );`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vSkyDirection;
         uniform vec3 uHorizon;
         uniform vec3 uZenith;
         uniform vec3 uSunDirection;
         uniform vec3 uSunColor;
         uniform float uSunIntensity;
         uniform float uTime;
         uniform float uHaze;
         uniform float uCirrus;

         float skyHash( vec2 p ) {
           return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453123 );
         }

         // Smooth value noise: the cirrus must never read as a grid of cells.
         float skyNoise( vec2 p ) {
           vec2 cell = floor( p );
           vec2 local = fract( p );
           local = local * local * ( 3.0 - 2.0 * local );
           float a = skyHash( cell );
           float b = skyHash( cell + vec2( 1.0, 0.0 ) );
           float c = skyHash( cell + vec2( 0.0, 1.0 ) );
           float d = skyHash( cell + vec2( 1.0, 1.0 ) );
           return mix( mix( a, b, local.x ), mix( c, d, local.x ), local.y );
         }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
         vec3 skyDir = normalize( vSkyDirection );
         float skyHeight = clamp( skyDir.y, -1.0, 1.0 );
         vec3 skySun = normalize( uSunDirection );
         float sunFacing = max( dot( skyDir, skySun ), 0.0 );

         // The vertical ramp: warm haze at the horizon, deep colour overhead.
         float ramp = pow( clamp( skyHeight, 0.0, 1.0 ), 0.42 );
         vec3 skyColor = mix( uHorizon, uZenith, ramp );

         // Below the skyline the dome sinks into the dust of the ground.
         skyColor = mix( skyColor * 0.66, skyColor, smoothstep( -0.16, 0.03, skyHeight ) );

         // Aerial perspective: the light that gathers around the sun's bearing.
         // The band is strongest exactly where the air is thickest - the
         // low horizon - and fades to nothing overhead, so the sky keeps a
         // warm shoulder against the pale crown instead of one flat tint.
         vec3 skyFlat = normalize( vec3( skyDir.x, 0.0, skyDir.z ) );
         vec3 sunFlat = normalize( vec3( skySun.x, 0.0, skySun.z ) );
         float bearing = max( dot( skyFlat, sunFlat ), 0.0 );
         float lowBand = pow( 1.0 - clamp( abs( skyHeight ) * 2.6, 0.0, 1.0 ), 2.2 );
         skyColor += uSunColor * lowBand * pow( bearing, 2.6 ) * ( 0.34 + uHaze * 0.4 ) * uSunIntensity;

         // The halo of dust and vapour around the sun, then the disc itself.
         float halo = pow( sunFacing, 7.0 ) * 0.34 + pow( sunFacing, 48.0 ) * 0.6;
         skyColor += uSunColor * halo * ( 0.38 + uHaze * 0.55 ) * uSunIntensity;
         float disc = smoothstep( 0.99965, 0.99992, sunFacing );
         skyColor += uSunColor * disc * 2.2 * uSunIntensity;

         // High cirrus: thin, stretched and slow. Only above the skyline.
         float cirrusMask = smoothstep( 0.03, 0.34, skyHeight ) * ( 1.0 - smoothstep( 0.52, 0.98, skyHeight ) );
         if ( cirrusMask > 0.001 ) {
           vec2 cirrusUv = vec2( atan( skyDir.z, skyDir.x ) * 1.6, skyHeight * 4.4 );
           float drift = uTime * 0.009;
           // Two stretched sheets of noise, pulled into bands by the wind.
           float sheet = skyNoise( cirrusUv * vec2( 1.4, 3.2 ) + vec2( drift, 0.0 ) );
           sheet = sheet * 0.68 + skyNoise( cirrusUv * vec2( 3.1, 6.4 ) + vec2( drift * 1.7, 0.4 ) ) * 0.32;
           float streak = smoothstep( 0.46, 0.88, sheet + sin( cirrusUv.x * 2.0 + drift * 2.0 ) * 0.12 );
           vec3 lit = mix( skyColor, uSunColor, 0.34 ) + 0.045;
           skyColor = mix( skyColor, lit, streak * cirrusMask * uCirrus * 0.6 );
         }

         gl_FragColor = vec4( skyColor, 1.0 );
        `,
      );
  };
  // Force a unique program so the injected sky never shares a cache entry.
  material.customProgramCacheKey = () => "world-sky-dome-v1";

  const dome = new THREE.Mesh(geometry, material);
  dome.userData.skyUniforms = uniforms;
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

/** Distant horizon geometry (mountains, mesas). */
export function createHorizonMeshes(
  config: WorldSceneConfig,
  graphicsTier: WorldGraphicsTier,
  shadowsEnabled: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const random = mulberry(config.seed + 500);
  const playableHalfSize = Math.max(config.bounds.width, config.bounds.depth) / 2;
  const rockColor = new THREE.Color(config.rockColor || "#5a4a3a");
  const fogColor = new THREE.Color(config.fogColor);
  const skyColor = new THREE.Color(config.skyColor);

  // ---- LAYERED RIDGE BANDS -----------------------------------------------
  // Three receding curtains of rock, each one tinted further towards the
  // haze. That is what gives the horizon real depth: near ridges keep their
  // contrast, far ridges dissolve into the sky.
  const bandCount = graphicsTier === "low" ? 2 : 3;
  const bandSegments = graphicsTier === "low" ? 48 : graphicsTier === "high" ? 120 : 84;

  for (let layer = 0; layer < bandCount; layer += 1) {
    const t = layer / (bandCount - 1);
    const radius = playableHalfSize + 34 + layer * (78 + layer * 46);
    const minHeight = 8 + layer * 13;
    const maxHeight = 22 + layer * 24;
    const tint = 0.38 + t * 0.44;
    const color = rockColor.clone().lerp(fogColor, tint).lerp(skyColor, t * 0.22);
    const band = createRidgeBand(
      radius,
      minHeight,
      maxHeight,
      bandSegments,
      color,
      config.seed + 500 + layer * 37,
    );
    band.renderOrder = -2;
    group.add(band);
  }

  // ---- NEAR MESAS -------------------------------------------------------
  // A handful of buttes close to the play area give the middle distance a
  // readable silhouette instead of one flat wall of rock.
  const mesaCount = graphicsTier === "low" ? 3 : graphicsTier === "high" ? 9 : 6;
  const mesaMat = new THREE.MeshStandardMaterial({
    // Nearly the rock's own colour. The ridge bands behind are already hazed
    // towards the sky; a butte that is pre-faded as well dissolves into a
    // pale slab the moment the fog reaches it. Distance does the fading.
    color: rockColor.clone().lerp(fogColor, 0.05),
    roughness: 0.96,
    metalness: 0,
    // The lithology comes from the geometry's own bedding colours.
    vertexColors: true,
    // Faceted rock, not a smooth extrusion. The whole world is low-poly;
    // the buttes have to belong to it.
    flatShading: true,
  });

  for (let i = 0; i < mesaCount; i++) {
    const angle = (i / mesaCount) * Math.PI * 2 + random() * 0.5;
    const height = 10 + random() * 16;
    const radius = 7 + random() * 11;
    // Keep the whole volume beyond the collision boundary so a distant
    // silhouette can never engulf the camera at the edge of the world. The
    // margin is measured from the butte's real footprint, not its nominal
    // radius: the talus apron reaches ~1.8x the scale radius once the
    // profile (1.42) and the angular wobble are applied, and the horizon
    // contract requires every vertex to stay at least 12 m outside the
    // playable half-size. Close enough that the fog has not yet flattened
    // the bedding into a slab.
    const distance = playableHalfSize + radius * 1.9 + 14 + random() * 18;
    // A butte, not a barrel: a talus apron, a weathered face and a broken
    // rim. The old flat-topped cylinder read as a cardboard box on the
    // horizon from every viewpoint.
    const mesh = new THREE.Mesh(createButteGeometry(config.seed + i * 19.7), mesaMat);
    mesh.scale.set(radius, height, radius);
    mesh.position.set(Math.cos(angle) * distance, height * 0.5 - 2, Math.sin(angle) * distance);
    mesh.rotation.y = random() * Math.PI;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  }

  return group;
}

/**
 * One eroded butte, turned on a lathe and then weathered by angle.
 *
 * The profile carries the silhouette — apron, steep face, ledge, broken
 * cap — and the radial harmonics keep every side of the rock different.
 * The top ring is carved by the same angular phase, so the skyline is a
 * series of steps rather than the flat disc of a cylinder cap.
 */
function createButteGeometry(seed: number): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [1.42, 0],
    [1.26, 0.07],
    [1.08, 0.18],
    [1, 0.34],
    [0.96, 0.52],
    [0.9, 0.68],
    [0.92, 0.78],
    [0.85, 0.9],
    [0.8, 1],
    [0, 1.04],
  ];
  // Subdivide the profile so the bedding colours have enough rings to
  // graduate across. Ten rings aliased into hard steps; nineteen read as
  // stacked beds.
  const subdivided: Array<[number, number]> = [];
  for (let p = 0; p + 1 < profile.length; p += 1) {
    subdivided.push(profile[p]);
    const [r0, y0] = profile[p];
    const [r1, y1] = profile[p + 1];
    subdivided.push([(r0 + r1) / 2, (y0 + y1) / 2]);
  }
  subdivided.push(profile[profile.length - 1]);
  const geometry = new THREE.LatheGeometry(
    subdivided.map(([r, y]) => new THREE.Vector2(r, y)),
    11,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  for (let v = 0; v < position.count; v += 1) {
    const x = position.getX(v);
    const z = position.getZ(v);
    const r = Math.hypot(x, z);
    if (r < 1e-5) {
      position.setY(v, 1.04);
      colors.push(0.98, 0.96, 0.92);
      continue;
    }
    const theta = Math.atan2(z, x);
    const wobble =
      1 +
      0.12 * Math.sin(theta * 3 + seed) +
      0.07 * Math.sin(theta * 5 - seed * 1.7) +
      0.045 * Math.sin(theta * 8 + seed * 2.3);
    // A shallow shelf line cuts around the face where a softer bed eroded.
    const shelf = 1 + 0.03 * Math.sin(theta * 9 + seed * 3.1);
    let y = position.getY(v);
    // Break the rim: a butte cap is a weathered pavement, not a tabletop.
    if (y > 0.94) {
      y -= 0.05 * (1 + Math.sin(theta * 2 + seed)) * (0.55 + 0.45 * Math.sin(theta * 6 - seed));
    }
    position.setXYZ(v, x * wobble * shelf, y, z * wobble * shelf);

    // Sedimentary bedding. A butte is stacked beds of different hardness,
    // not one poured slab: the horizontal bands are what tells the eye it is
    // rock, and they break up the flat beige mass that used to read as a
    // sand-coloured box floating on the horizon. The contrast is deliberately
    // strong — at a hundred-plus metres the fog takes a third of it back.
    const bed = 0.5 + 0.5 * Math.sin(y * 21 + Math.sin(theta * 0.9 + seed) * 1.6);
    const face = 0.5 + 0.5 * Math.sin(theta * 4 + seed * 1.3);
    // A darker apron of talus at the foot, and a faintly sunlit cap.
    const apron = 1 - Math.min(1, y / 0.32);
    const rawShade = 0.74 + bed * 0.24 + face * 0.13 - apron * 0.2 + (y > 0.94 ? 0.04 : 0);
    const shade = Math.min(1.08, Math.max(0.52, rawShade));
    colors.push(shade, shade * 0.985, shade * 0.955);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * One receding ridge curtain: a jagged skyline ring built from layered
 * sine harmonics, with a skirt that drops below the horizon so no gap can
 * ever show through between the ridges and the sky.
 */
function createRidgeBand(
  radius: number,
  minHeight: number,
  maxHeight: number,
  segments: number,
  color: THREE.Color,
  seed: number,
): THREE.Mesh {
  const random = mulberry(seed);
  const phases = [
    random() * Math.PI * 2,
    random() * Math.PI * 2,
    random() * Math.PI * 2,
    random() * Math.PI * 2,
  ];
  const positions: number[] = [];
  const indices: number[] = [];

  const profile = (angle: number): number => {
    const v =
      Math.sin(angle * 3 + phases[0]) * 0.46 +
      Math.sin(angle * 7 + phases[1]) * 0.24 +
      Math.sin(angle * 13 + phases[2]) * 0.14 +
      Math.sin(angle * 23 + phases[3]) * 0.08;
    return THREE.MathUtils.clamp((v + 0.92) / 1.84, 0, 1);
  };

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const angle = t * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const h = minHeight + (maxHeight - minHeight) * profile(angle);
    positions.push(x, -40, z);
    positions.push(x, h, z);
  }

  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
    // The tint is authored per layer, so scene fog must not wash it out.
    fog: false,
  });

  return new THREE.Mesh(geometry, material);
}

/**
 * Fog configuration.
 *
 * The scenes author their own near/far haze distances, so the depth cue is
 * tuned per world (a night trench hides far more than a noon valley) instead
 * of one exponential constant applied everywhere.
 */
export function setupFog(scene: THREE.Scene, config: WorldSceneConfig): void {
  const color = new THREE.Color(config.fogColor);
  const near = Math.max(1, config.fogNear);
  const far = Math.max(near + 5, config.fogFar);
  scene.fog = new THREE.Fog(color, near, far);
  scene.background = new THREE.Color(config.skyColor);
}

/** Sun light setup with cinematic intensity. */
export function createSunLight(
  config: WorldSceneConfig,
  shadowsEnabled: boolean,
  shadowMapSize = 2048,
): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(new THREE.Color(config.sunColor), config.sunIntensity);
  // Push the light far along its direction so the shadow camera's near plane
  // sits BEHIND the whole world. At the raw config distance (~78u) the near
  // plane cut through the terrain and painted everything in front of it with
  // a hard black shadow wall.
  const lightDistance = Math.max(config.bounds.width, config.bounds.depth) * 1.6;
  sun.position.copy(config.sunPosition.clone().normalize().multiplyScalar(lightDistance));
  sun.castShadow = shadowsEnabled;

  if (shadowsEnabled) {
    const frustumSize = Math.max(config.bounds.width, config.bounds.depth) * 0.65;
    sun.shadow.camera.left = -frustumSize;
    sun.shadow.camera.right = frustumSize;
    sun.shadow.camera.top = frustumSize;
    sun.shadow.camera.bottom = -frustumSize;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = frustumSize * 2.5;
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
  }

  return sun;
}

/** Glowing sun disk + halo. Camera-facing sprites with a generated radial
 *  gradient — soft round glow from every viewing angle, no hard polygon
 *  edges, no external textures. Additive blending, depth-tested so terrain
 *  and tents occlude the sun naturally. */
export function createSunGlow(config: WorldSceneConfig): THREE.Group {
  const group = new THREE.Group();
  // Push the glow far along the sun direction so it sits behind the horizon
  // meshes and never z-fights the sky dome.
  const dir = config.sunPosition.clone().normalize();
  group.position.copy(dir.multiplyScalar(260));

  const sunColor = new THREE.Color(config.sunColor);
  const texture = makeGlowTexture(sunColor);

  const addSprite = (scale: number, opacity: number, tag: string) => {
    const material = new THREE.SpriteMaterial({
      map: texture,
      color: sunColor,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.setScalar(scale);
    sprite.userData = { glowType: tag };
    group.add(sprite);
  };

  addSprite(26, 0.95, "sun-core");   // bright disk
  addSprite(64, 0.32, "sun-ring");   // inner glow
  addSprite(150, 0.14, "sun-halo");  // wide atmospheric halo

  // The shared texture is disposed once, with the group, by the caller's
  // traverse (materials dispose their maps via material.dispose + map).
  group.userData.glowTexture = texture;
  return group;
}

/** Soft radial-gradient glow texture generated on a canvas — no assets. */
function makeGlowTexture(color: THREE.Color): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgba(255,255,255,1)`);
  gradient.addColorStop(0.18, `rgba(${r},${g},${b},0.9)`);
  gradient.addColorStop(0.45, `rgba(${r},${g},${b},0.32)`);
  gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Dust motes floating in sunbeams. A tiny shader points system: per-point
 *  size/opacity/phase attributes actually drive the rendering, motion is
 *  computed on the GPU from uTime (zero per-frame CPU work), and each mote
 *  oscillates around a fixed anchor so nothing ever drifts away. */
export function createDustMotes(
  config: WorldSceneConfig,
  graphicsTier: WorldGraphicsTier,
  densityScale = 1,
): THREE.Points {
  const baseCount = graphicsTier === "low" ? 40 : graphicsTier === "high" ? 180 : 100;
  const count = Math.max(
    12,
    Math.round(baseCount * THREE.MathUtils.clamp(densityScale, 0.25, 1)),
  );
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const opacities = new Float32Array(count);
  const phases = new Float32Array(count);

  const halfW = config.bounds.width / 2;
  const halfD = config.bounds.depth / 2;
  const baseY = config.bounds.height * 0.2;
  const rangeY = config.bounds.height * 1.2;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 2 * halfW;
    positions[i * 3 + 1] = baseY + Math.random() * rangeY;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 2 * halfD;
    sizes[i] = 0.05 + Math.random() * 0.11;
    opacities[i] = 0.10 + Math.random() * 0.25;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aOpacity", new THREE.BufferAttribute(opacities, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(config.sunColor) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uWind: { value: new THREE.Vector3(1, 0, 0) },
      uWindStrength: { value: 0.2 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aOpacity;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform vec3 uWind;
      uniform float uWindStrength;
      varying float vOpacity;
      void main() {
        // Bounded wind drift around the anchor — the air moves across the
        // landscape in soft gusts without letting particles escape the field.
        vec3 p = position;
        float t = uTime * 0.55 + aPhase;
        float gust = sin(uTime * 0.18 + aPhase * 0.12);
        p.x += sin(t * 0.7) * 0.45 + gust * 0.7;
        p.y += sin(t) * 0.36 + sin(uTime * 0.11 + aPhase) * 0.09;
        p.z += cos(t * 0.9) * 0.45 + gust * 0.3;
        // The live wind field carries the motes downwind.
        p += uWind * uWindStrength * (0.35 + 0.65 * sin(t * 0.8));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * 220.0 / max(1.0, -mv.z);
        // Gentle twinkle; fade out very near/far motes.
        float twinkle = 0.65 + 0.35 * sin(t * 1.7);
        float distFade = smoothstep(1.0, 3.0, -mv.z) * (1.0 - smoothstep(40.0, 70.0, -mv.z));
        vOpacity = aOpacity * twinkle * distFade;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vOpacity;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float alpha = smoothstep(0.5, 0.05, d) * vOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.userData = { motesMaterial: material };
  return points;
}

/** Advance mote time on the GPU — one uniform write, no buffer churn. */
export function updateDustMotes(points: THREE.Points, _deltaTime: number, elapsedTime: number): void {
  const material = (points.userData as { motesMaterial?: THREE.ShaderMaterial }).motesMaterial;
  if (material) material.uniforms.uTime.value = elapsedTime;
}

/** Freeze motes at a calm instant for reduced-motion rendering. */
export function settleDustMotes(points: THREE.Points): void {
  const material = (points.userData as { motesMaterial?: THREE.ShaderMaterial }).motesMaterial;
  if (material) material.uniforms.uTime.value = 0;
}

/** Hemisphere light for ambient fill. The sky term is lifted toward the sun
 *  colour so shadowed faces keep a warm golden bounce instead of going black
 *  under the dark zenith palette. */
export function createHemisphereLight(config: WorldSceneConfig): THREE.HemisphereLight {
  const skyFill = new THREE.Color(config.skyColor)
    .lerp(new THREE.Color(config.sunColor), 0.45);
  return new THREE.HemisphereLight(skyFill, new THREE.Color(config.groundColor), 0.9);
}

/**
 * Star field for night scenes. The stars sit on a dome just inside the sky
 * shell and twinkle on the GPU (per-star phase + size), so a moonless
 * desert sky reads as a real sky instead of a flat black gradient.
 */
export function createNightStars(
  config: WorldSceneConfig,
  graphicsTier: WorldGraphicsTier,
  densityScale = 1,
): THREE.Points {
  const baseCount = graphicsTier === "low" ? 220 : graphicsTier === "high" ? 900 : 520;
  const count = Math.max(
    90,
    Math.round(baseCount * THREE.MathUtils.clamp(densityScale, 0.25, 1)),
  );
  const radius = Math.max(config.bounds.width, config.bounds.depth) * 0.95;

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const opacities = new Float32Array(count);
  const phases = new Float32Array(count);
  const tints = new Float32Array(count * 3);

  // Deterministic PRNG so the sky is identical on every visit.
  const random = mulberry(config.seed + 97);
  const warm = new THREE.Color("#fff4d6");
  const cool = new THREE.Color("#cfe0ff");

  for (let i = 0; i < count; i++) {
    // Uniform-ish distribution on the upper hemisphere.
    const u = random();
    const v = random() * 0.86 + 0.14; // keep the horizon mostly clear
    const theta = u * Math.PI * 2;
    const phi = Math.acos(1 - 2 * v * 0.5);
    const r = radius * (0.92 + random() * 0.08);
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.abs(Math.cos(phi)) * r * 0.9 + r * 0.06;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;

    // A few bright anchors, many faint ones — a believable magnitude mix.
    const bright = random() < 0.08;
    sizes[i] = bright ? 0.16 + random() * 0.12 : 0.05 + random() * 0.07;
    opacities[i] = bright ? 0.7 + random() * 0.3 : 0.18 + random() * 0.4;

    const phase = random() * Math.PI * 2;
    phases[i] = phase;

    const tint = warm.clone().lerp(cool, random());
    tints[i * 3] = tint.r;
    tints[i * 3 + 1] = tint.g;
    tints[i * 3 + 2] = tint.b;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aOpacity", new THREE.BufferAttribute(opacities, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aTint", new THREE.BufferAttribute(tints, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uDim: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aOpacity;
      attribute float aPhase;
      attribute vec3 aTint;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uDim;
      varying float vOpacity;
      varying vec3 vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * 300.0 / max(1.0, -mv.z);
        float twinkle = 0.72 + 0.28 * sin(uTime * 1.1 + aPhase * 3.0);
        vOpacity = aOpacity * twinkle * uDim;
        vTint = aTint;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vOpacity;
      varying vec3 vTint;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float core = smoothstep(0.5, 0.05, d);
        float halo = smoothstep(0.5, 0.22, d) * 0.35;
        float alpha = (core + halo) * vOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(vTint, alpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.userData = { starsMaterial: material };
  return points;
}

/** Advance the star twinkle clock. */
export function updateNightStars(points: THREE.Points, elapsedTime: number): void {
  const material = (points.userData as { starsMaterial?: THREE.ShaderMaterial }).starsMaterial;
  if (material) material.uniforms.uTime.value = elapsedTime;
}

/**
 * Footstep dust — small puffs kicked up where the traveller's feet land.
 *
 * A fixed pool of soft sprites is recycled: each puff grows, drifts back
 * and fades, then dies. No allocation happens during the walk, and the
 * whole system is inert under reduced motion.
 */
export class FootstepDust {
  private readonly pool: Array<{
    sprite: THREE.Sprite;
    material: THREE.SpriteMaterial;
    life: number;
    maxLife: number;
    active: boolean;
    drift: THREE.Vector3;
  }> = [];
  private readonly texture: THREE.CanvasTexture;
  private cursor = 0;
  private reducedMotion = false;

  constructor(
    private readonly context: WorldRuntimeContext,
    graphicsTier: WorldGraphicsTier,
    densityScale = 1,
  ) {
    const baseCount = graphicsTier === "low" ? 8 : graphicsTier === "high" ? 28 : 16;
    const count = Math.max(
      4,
      Math.round(baseCount * THREE.MathUtils.clamp(densityScale, 0.25, 1)),
    );
    this.texture = makeSoftPuffTexture();

    for (let i = 0; i < count; i++) {
      const material = new THREE.SpriteMaterial({
        map: this.texture,
        color: new THREE.Color("#d8c3a0"),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 2;
      this.context.scene.add(sprite);
      this.pool.push({
        sprite,
        material,
        life: 0,
        maxLife: 1,
        active: false,
        drift: new THREE.Vector3(),
      });
    }

    this.context.registerDisposable(() => this.dispose());
  }

  /** Kick a puff of dust at the given ground position. */
  emit(position: THREE.Vector3, intensity = 1): void {
    if (this.reducedMotion) return;
    const slot = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    const amount = Math.max(0.25, Math.min(1.6, intensity));

    slot.sprite.position.set(
      position.x + (Math.random() - 0.5) * 0.35,
      position.y + 0.08 + Math.random() * 0.1,
      position.z + (Math.random() - 0.5) * 0.35,
    );
    slot.sprite.visible = true;
    slot.material.opacity = 0.22 * amount;
    slot.life = 0;
    slot.maxLife = 0.75 + Math.random() * 0.5;
    slot.active = true;
    slot.drift.set(
      (Math.random() - 0.5) * 0.35,
      0.22 + Math.random() * 0.25,
      (Math.random() - 0.5) * 0.35,
    );
    slot.sprite.scale.setScalar(0.25 * amount);
  }

  /** Advance the puffs. */
  update(deltaTime: number): void {
    if (this.reducedMotion) return;
    for (const slot of this.pool) {
      if (!slot.active) continue;
      slot.life += deltaTime;
      const t = slot.life / slot.maxLife;
      if (t >= 1) {
        slot.active = false;
        slot.sprite.visible = false;
        slot.material.opacity = 0;
        continue;
      }
      slot.sprite.position.addScaledVector(slot.drift, deltaTime);
      slot.drift.multiplyScalar(1 - Math.min(1, deltaTime * 1.4));
      slot.sprite.scale.setScalar(0.25 + t * 0.85);
      slot.material.opacity = 0.22 * (1 - t) * (1 - t);
    }
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (!reduced) return;
    for (const slot of this.pool) {
      slot.active = false;
      slot.sprite.visible = false;
      slot.material.opacity = 0;
    }
  }

  dispose(): void {
    for (const slot of this.pool) {
      this.context.scene.remove(slot.sprite);
      slot.material.dispose();
    }
    this.pool.length = 0;
    this.texture.dispose();
  }
}

/** Soft round puff texture generated on a canvas — no external assets. */
function makeSoftPuffTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.42)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Mulberry32 PRNG. */
function mulberry(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Particle system config type (imported from world-types). */
import type { WorldParticleSystemConfig } from "./world-types";
