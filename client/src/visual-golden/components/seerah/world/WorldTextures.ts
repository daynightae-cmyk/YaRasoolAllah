/**
 * WorldTextures — procedural, dependency-free material maps for the world.
 *
 * Every texture is generated on a canvas at runtime: no external asset
 * downloads, no licensing questions, no network dependency. The generators
 * are deterministic (seeded PRNG) so a world looks identical on every load,
 * which keeps visual evidence comparable between runs.
 *
 * The helpers degrade gracefully when no DOM is available (Node test runs):
 * they return `null` and the caller simply keeps an untextured material.
 */

import * as THREE from "three";

export type ProceduralTextureKind =
  | "sand"
  | "gravel"
  | "mud-brick"
  | "plaster"
  | "wood"
  | "rock"
  | "stone"
  | "leather"
  | "weathered-wood"
  | "aged-plaster"
  | "palm-bark";

export interface ProceduralTextureOptions {
  /** Texture edge length in pixels (power of two keeps mipmaps cheap). */
  size?: number;
  /** Deterministic seed. */
  seed?: number;
  /** How many times the texture repeats across its target surface. */
  repeat?: number;
}

/** Deterministic PRNG (mulberry32). */
function mulberry(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Value noise on a wrapping lattice — cheap, tileable, deterministic. */
function makeValueNoise(seed: number): (x: number, y: number, period: number) => number {
  const random = mulberry(seed);
  const table = new Float32Array(256 * 256);
  for (let i = 0; i < table.length; i += 1) table[i] = random();

  const smooth = (t: number) => t * t * (3 - 2 * t);
  const at = (ix: number, iy: number, period: number) => {
    const px = ((ix % period) + period) % period;
    const py = ((iy % period) + period) % period;
    return table[(py & 255) * 256 + (px & 255)];
  };

  return (x: number, y: number, period: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = at(x0, y0, period);
    const b = at(x0 + 1, y0, period);
    const c = at(x0, y0 + 1, period);
    const d = at(x0 + 1, y0 + 1, period);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
}

/** Fractal sum of the value noise. */
function fbm(
  noise: (x: number, y: number, period: number) => number,
  x: number,
  y: number,
  octaves: number,
  basePeriod: number,
): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    const period = Math.max(2, Math.round(basePeriod * frequency));
    sum += noise(x * frequency, y * frequency, period) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return sum / norm;
}

/** Apply a weathering grain multiplier across every pixel. */
function weatherGrain(data: Uint8ClampedArray, size: number, noise: (x: number, y: number, period: number) => number, frequency = 8, octaves = 4, basePeriod = 8, contrast = 0.34): void {
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const grain = fbm(noise, (px / size) * frequency, (py / size) * frequency, octaves, basePeriod);
      const idx = (py * size + px) * 4;
      const factor = 0.82 + grain * contrast;
      data[idx] = Math.min(255, Math.max(0, data[idx] * factor));
      data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] * factor));
      data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] * factor));
    }
  }
}

/**
 * The alpha mask of a date-palm frond.
 *
 * A real frond is a rib (the rachis) carrying dozens of narrow leaflets that
 * step down both sides and shorten toward the tip. Painting the mask with
 * a solid inner blade plus tapered leaflets gives the palm a feathered
 * silhouette instead of a flat green paddle — and it is generated on a
 * canvas, never downloaded.
 */
export function createFrondAlphaTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const width = 256;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";

  const random = mulberry(88123);
  const mid = width / 2;
  const top = 8;
  const span = height - 26;
  // Canvas textures are flipped vertically by Three.js, so the crown (t = 0)
  // is painted at the BOTTOM of the canvas and the tip (t = 1) at the top.
  const yAt = (t: number) => height - top - t * span;

  // ---- the solid inner blade (the leaf's own body, close to the rib) ----
  const steps = 24;
  const bladeHalf = (t: number) =>
    width * 0.5 * (0.085 + 0.115 * Math.sin(Math.min(1, t * 1.05) * Math.PI));
  ctx.beginPath();
  ctx.moveTo(mid, yAt(0));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    ctx.lineTo(mid + bladeHalf(t), yAt(t));
  }
  for (let i = steps; i >= 0; i -= 1) {
    const t = i / steps;
    ctx.lineTo(mid - bladeHalf(t), yAt(t));
  }
  ctx.closePath();
  ctx.fill();

  // ---- the rachis: a firm rib running the whole length ----
  ctx.fillRect(mid - 5, 0, 10, height);

  // ---- leaflets stepping down both sides ----
  // They stay almost horizontal and well separated, so the frond reads as a
  // feather of individual leaflets rather than as one solid leaf.
  const pairs = 32;
  for (let i = 0; i < pairs; i += 1) {
    const t = i / (pairs - 1);
    const y = yAt(t);
    // Longest in the middle third, short at the crown and at the tip.
    const reach = width * 0.47 * Math.sin(Math.min(1, t * 1.08) * Math.PI) + width * 0.05;
    const angle = 0.08 + t * 0.15;
    const drop = Math.tan(angle);
    ctx.strokeStyle = `rgba(255,255,255,${0.9 + random() * 0.1})`;
    ctx.lineWidth = 6 + random() * 4;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mid + side * width * 0.05, y);
      ctx.lineTo(mid + side * reach, y + drop * reach * 0.42);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generate a tiling procedural texture. Returns `null` when there is no DOM
 * (server-side rendering, Node tests) so callers can fall back to plain
 * vertex-coloured materials.
 */
/**
 * The height of the wind-rippled sand at a point of the tile.
 *
 * Every term is a sum of sines with whole-number frequencies in both axes,
 * so the field repeats exactly at the tile edge - the ground can repeat
 * across a hundred metres without ever showing a seam. The long crests
 * carry the wind's direction; the shorter ones break them up.
 */
function sandHeight(u: number, v: number): number {
  const tau = Math.PI * 2;
  const crestWarp = 0.18 * Math.sin(v * tau * 2 + 0.6);
  const primary = Math.sin((u * 3 + crestWarp) * tau);
  const secondary = Math.sin((u * 7 + 0.12 * Math.sin(v * tau * 3)) * tau + v * tau);
  const cross = Math.sin((v * 11 + 0.1 * Math.sin(u * tau * 2)) * tau + 1.1);
  const grain = Math.sin(u * tau * 23 + v * tau * 19) * 0.25 + Math.sin(u * tau * 41 - v * tau * 31) * 0.16;
  return primary * 0.62 + secondary * 0.22 + cross * 0.09 + grain * 0.07;
}

/**
 * A normal map for wind-rippled sand.
 *
 * Flat sand is a dead surface: the light slides over it without ever
 * catching. With the ripples as a normal map, the low sun draws every
 * crest - the ground gains a texture of light that moves with the day.
 */
export function createSandNormalTexture(
  options: ProceduralTextureOptions = {},
): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") {
    return null;
  }
  const size = options.size ?? 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const image = ctx.createImageData(size, size);
  const data = image.data;
  const strength = 2.6;

  // The height field is sampled with wrap-around so the normals also tile.
  const heightAt = (px: number, py: number): number => {
    const x = ((px % size) + size) % size;
    const y = ((py % size) + size) % size;
    return sandHeight(x / size, y / size);
  };

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const dx = (heightAt(px + 1, py) - heightAt(px - 1, py)) * strength;
      const dy = (heightAt(px, py + 1) - heightAt(px, py - 1)) * strength;
      const length = Math.sqrt(dx * dx + dy * dy + 1);
      const nx = -dx / length;
      const ny = -dy / length;
      const nz = 1 / length;
      const idx = (py * size + px) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createProceduralTexture(
  kind: ProceduralTextureKind,
  options: ProceduralTextureOptions = {},
): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") {
    return null;
  }

  const size = options.size ?? 256;
  const seed = options.seed ?? 1337;
  const repeat = options.repeat ?? 1;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const random = mulberry(seed);
  const noise = makeValueNoise(seed + 17);

  if (kind === "mud-brick") {
    // Packed-earth courses: short sun-dried bricks in staggered beds with a
    // soft, dusty joint between courses. The joints stay faint - heavy dark
    // lines read as horizontal planks, not as earth. Each brick leans a
    // little from the base hue, so the wall reads as hand-laid mud, not a
    // printed grid. Sun-dried earth reads pale ochre in desert light; the
    // material tint multiplies it per building.
    ctx.fillStyle = "#b8986c";
    ctx.fillRect(0, 0, size, size);
    const rows = 14;
    const cols = 9;
    const rowH = size / rows;
    const colW = size / cols;
    for (let row = 0; row < rows; row += 1) {
      const y = row * rowH;
      const offset = (row % 2) * (colW / 2);
      for (let col = -1; col < cols + 1; col += 1) {
        const x = col * colW + offset;
        // A small jitter per brick: packed earth never lines up perfectly.
        const shade = 0.93 + random() * 0.14;
        const warm = (random() - 0.5) * 0.05;
        const r = Math.round(184 * shade + warm * 90);
        const g = Math.round(152 * shade + warm * 50);
        const b = Math.round(108 * shade - warm * 40);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        const inset = 1.5 + random() * 1.2;
        ctx.fillRect(x + inset, y + inset, colW - inset * 2, rowH - inset * 2);
      }
      // Mortar: a soft dusty seam, barely darker than the brick.
      ctx.fillStyle = "rgba(120, 98, 72, 0.16)";
      ctx.fillRect(0, y + rowH - 1.5, size, 1.5);
    }
    // Weathering wash: darker streaks where rain would run.
    const image = ctx.getImageData(0, 0, size, size);
    const data = image.data;
    weatherGrain(data, size, noise, 10, 5, 6, 0.4);
    ctx.putImageData(image, 0, 0);
  } else if (kind === "wood") {
    // Warm timber with visible grain lines, subtle knots and a soft edge
    // highlight so beams and doors read as carved wood.
    ctx.fillStyle = "#5b4330";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 220; i += 1) {
      const y = random() * size;
      const shade = 0.68 + random() * 0.5;
      ctx.strokeStyle = `rgba(${Math.round(104 * shade)}, ${Math.round(76 * shade)}, ${Math.round(52 * shade)}, 0.5)`;
      ctx.lineWidth = 0.5 + random() * 2.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 14) {
        ctx.lineTo(x, y + Math.sin(x * 0.06 + i) * 2 + (random() - 0.5) * 1.6);
      }
      ctx.stroke();
    }
    // A few darker knots so the wood reads as real timber.
    for (let i = 0; i < 14; i += 1) {
      const kx = random() * size;
      const ky = random() * size;
      const kr = 2 + random() * 5;
      const grad = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr);
      grad.addColorStop(0, "rgba(30, 20, 12, 0.45)");
      grad.addColorStop(1, "rgba(30, 20, 12, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "plaster") {
    // Lime plaster: warm off-white with fine mottling, subtle trowel marks
    // and a very slight yellow cast so it reads as hand-applied plaster.
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const n = fbm(noise, (px / size) * 7, (py / size) * 7, 5, 7);
        const mottle = fbm(noise, (px / size) * 24 + 44, (py / size) * 24 + 44, 3, 18);
        const v = 184 + n * 46 + (mottle - 0.5) * 24;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 16);
        data[idx + 1] = Math.min(255, v + 2);
        data[idx + 2] = Math.min(255, v - 26);
        data[idx + 3] = 255;
      }
    }
    // Faint trowel streaks.
    for (let i = 0; i < 40; i += 1) {
      const y = random() * size;
      ctx.strokeStyle = "rgba(200, 180, 150, 0.18)";
      ctx.lineWidth = 1 + random() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 20) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 1.2 + (random() - 0.5) * 0.8);
      }
      ctx.stroke();
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "rock") {
    // Sedimentary rock: horizontal strata with chert bands, grainy matrix and
    // subtle colour drift so cliff faces read as layered stone.
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const strata = Math.sin((py / size) * 20 + fbm(noise, px / 12, py / 12, 3, 8) * 4.5) * 0.5 + 0.5;
        const grain = fbm(noise, (px / size) * 16, (py / size) * 16, 4, 16);
        const base = 96 + strata * 42 + grain * 40;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, base + 14);
        data[idx + 1] = Math.min(255, base + 2);
        data[idx + 2] = Math.min(255, base - 12);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "stone") {
    // Cut ashlar stone blocks with visible strata, chisel variation and weathered
    // mortar joints — for mountain outcrops, trench walls and building plinths.
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const strata = Math.sin((py / size) * 13 + fbm(noise, px / 10, py / 10, 3, 8) * 3.5) * 0.5 + 0.5;
        const chisel = fbm(noise, (px / size) * 20 + 52, (py / size) * 20 + 52, 4, 12);
        const grain = fbm(noise, (px / size) * 28, (py / size) * 28, 3, 14);
        const base = 106 + strata * 38 + chisel * 22 + grain * 14;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, base + 10);
        data[idx + 1] = Math.min(255, base - 1);
        data[idx + 2] = Math.min(255, base - 12);
        data[idx + 3] = 255;
      }
    }
    // Crisp mortar joints between blocks.
    const block = size / 8;
    for (let by = 0; by < size; by += block) {
      for (let bx = 0; bx < size; bx += block) {
        const joint = fbm(noise, bx / 32, by / 32, 2, 8);
        ctx.fillStyle = `rgba(56, 48, 40, ${0.3 + joint * 0.18})`;
        ctx.fillRect(bx, by, block, 2.5);
        ctx.fillRect(bx, by, 2.5, block);
      }
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "leather") {
    // Leather grain for book bindings: pebbled surface with spine crease and
    // subtle tone variation — no fabricated lettering, just material.
    ctx.fillStyle = "#6b4a2e";
    ctx.fillRect(0, 0, size, size);
    const image = ctx.getImageData(0, 0, size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const grain = fbm(noise, (px / size) * 44, (py / size) * 44, 3, 12);
        const crease = Math.abs(Math.sin((px / size) * Math.PI * 5)) * 0.35;
        const v = 102 + grain * 38 - crease * 22;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 6);
        data[idx + 1] = Math.min(255, v - 4);
        data[idx + 2] = Math.min(255, v - 22);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    // Spine band and edge wear.
    ctx.strokeStyle = "rgba(36, 24, 16, 0.4)";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(size * 0.16, 0, size * 0.68, size);
  } else if (kind === "weathered-wood") {
    // Aged, sun-bleached timber: greyer than fresh wood, with crack lines and
    // worn grain — for doors, beams and awnings exposed to the elements.
    ctx.fillStyle = "#7a6a52";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i += 1) {
      const y = random() * size;
      const shade = 0.6 + random() * 0.45;
      ctx.strokeStyle = `rgba(${Math.round(120 * shade)}, ${Math.round(104 * shade)}, ${Math.round(82 * shade)}, 0.45)`;
      ctx.lineWidth = 0.4 + random() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 16) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 1.5 + (random() - 0.5) * 1.2);
      }
      ctx.stroke();
    }
    // Weather cracks.
    for (let i = 0; i < 10; i += 1) {
      const x = random() * size;
      ctx.strokeStyle = "rgba(44, 34, 22, 0.5)";
      ctx.lineWidth = 0.6 + random() * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= size; y += 12) {
        ctx.lineTo(x + Math.sin(y * 0.08 + i) * 2.5, y);
      }
      ctx.stroke();
    }
  } else if (kind === "aged-plaster") {
    // Old lime plaster with fine crazing cracks, slight discolouration and a
    // warmer tone than fresh plaster — for weathered building walls.
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const n = fbm(noise, (px / size) * 8, (py / size) * 8, 5, 8);
        const mottle = fbm(noise, (px / size) * 26 + 48, (py / size) * 26 + 48, 3, 20);
        const v = 176 + n * 42 + (mottle - 0.5) * 22;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 12);
        data[idx + 1] = Math.min(255, v - 1);
        data[idx + 2] = Math.min(255, v - 22);
        data[idx + 3] = 255;
      }
    }
    // Fine crazing crack network.
    for (let i = 0; i < 30; i += 1) {
      const x = random() * size;
      const y = random() * size;
      ctx.strokeStyle = "rgba(130, 112, 86, 0.35)";
      ctx.lineWidth = 0.4 + random() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let t = 0; t < 40; t += 1) {
        ctx.lineTo(
          x + Math.sin(t * 0.3 + i) * 6,
          y + Math.cos(t * 0.25 + i) * 6,
        );
      }
      ctx.stroke();
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "palm-bark") {
    // The diamond lattice of old frond bases is the one thing that makes a
    // date-palm trunk recognisable at arm's length. Each scar is a low
    // rhombus with a shadow along its upper edge and a catch-light along its
    // lower one, so the trunk has real relief instead of a painted pole.
    ctx.fillStyle = "#7c6951";
    ctx.fillRect(0, 0, size, size);
    const rows = 12;
    const cols = 6;
    const cellH = size / rows;
    const cellW = size / cols;
    for (let row = -1; row <= rows; row += 1) {
      const y = row * cellH;
      const offset = row % 2 === 0 ? 0 : cellW / 2;
      for (let col = -1; col <= cols; col += 1) {
        const cx = col * cellW + offset + cellW / 2;
        const cy = y + cellH / 2;
        const shade = 0.9 + random() * 0.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - cellH * 0.36);
        ctx.lineTo(cx + cellW * 0.42, cy);
        ctx.lineTo(cx, cy + cellH * 0.36);
        ctx.lineTo(cx - cellW * 0.42, cy);
        ctx.closePath();
        ctx.fillStyle = `rgb(${Math.round(126 * shade)}, ${Math.round(104 * shade)}, ${Math.round(78 * shade)})`;
        ctx.fill();
        // Shadowed upper edge.
        ctx.strokeStyle = "rgba(46, 34, 22, 0.42)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - cellW * 0.42, cy);
        ctx.lineTo(cx, cy - cellH * 0.36);
        ctx.lineTo(cx + cellW * 0.42, cy);
        ctx.stroke();
        // Fibrous catch-light below.
        ctx.strokeStyle = "rgba(214, 190, 152, 0.2)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - cellW * 0.42, cy);
        ctx.lineTo(cx, cy + cellH * 0.36);
        ctx.lineTo(cx + cellW * 0.42, cy);
        ctx.stroke();
      }
    }
    // Dust and vertical fibre over the lattice.
    const bark = ctx.getImageData(0, 0, size, size);
    weatherGrain(bark.data, size, noise, 14, 4, 8, 0.26);
    ctx.putImageData(bark, 0, 0);
  } else {
    // sand / gravel
    const gravel = kind === "gravel";
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const grain = fbm(noise, (px / size) * (gravel ? 28 : 11), (py / size) * (gravel ? 28 : 11), 4, gravel ? 26 : 11);
        let v = 170 + grain * 60;
        if (!gravel) {
          // Wind ripples and the broad, slow drift of the sand. The ripple
          // field is tileable, so the ground never shows a seam.
          const ripple = sandHeight(px / size, py / size);
          v += ripple * 13;
          // A slow drift of lighter and darker sand across the tile.
          const drift = Math.sin((px / size) * Math.PI * 2) * Math.cos((py / size) * Math.PI * 2 * 3);
          v += drift * 9;
        } else {
          const ripple = Math.sin((px / size) * 20 + fbm(noise, px / 22, py / 22, 2, 7) * 5.5) * 0.5 + 0.5;
          v += ripple * 12;
        }
        if (gravel) {
          // Darker pits between pebbles.
          const pit = fbm(noise, (px / size) * 42 + 12, (py / size) * 42 + 12, 2, 42);
          if (pit > 0.72) v -= 44 * (pit - 0.72) * 3;
        }
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 8);
        data[idx + 1] = Math.min(255, v - 2);
        data[idx + 2] = Math.min(255, v - 28);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    if (gravel) {
      // A sprinkle of light pebbles so the gravel reads as stones, not noise.
      for (let i = 0; i < size * 1.6; i += 1) {
        const x = random() * size;
        const y = random() * size;
        const r = 0.5 + random() * 2;
        const shade = 148 + random() * 72;
        ctx.fillStyle = `rgba(${Math.round(shade + 16)}, ${Math.round(shade)}, ${Math.round(shade - 24)}, 0.78)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
