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
  | "leather";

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

/**
 * Generate a tiling procedural texture. Returns `null` when there is no DOM
 * (server-side rendering, Node tests) so callers can fall back to plain
 * vertex-coloured materials.
 */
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
    // Packed earth courses: horizontal beds with staggered vertical joints.
    ctx.fillStyle = "#9c7d58";
    ctx.fillRect(0, 0, size, size);
    const rows = 10;
    const rowH = size / rows;
    for (let row = 0; row < rows; row += 1) {
      const y = row * rowH;
      const offset = (row % 2) * (size / 12);
      for (let col = -1; col < 7; col += 1) {
        const x = col * (size / 6) + offset;
        const shade = 0.86 + random() * 0.22;
        const r = Math.round(156 * shade);
        const g = Math.round(125 * shade);
        const b = Math.round(88 * shade);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x + 1, y + 1, size / 6 - 2, rowH - 2);
      }
    }
    // Weathering wash.
    const image = ctx.getImageData(0, 0, size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const grain = fbm(noise, (px / size) * 8, (py / size) * 8, 4, 8);
        const idx = (py * size + px) * 4;
        const factor = 0.82 + grain * 0.34;
        data[idx] = Math.min(255, data[idx] * factor);
        data[idx + 1] = Math.min(255, data[idx + 1] * factor);
        data[idx + 2] = Math.min(255, data[idx + 2] * factor);
      }
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "wood") {
    ctx.fillStyle = "#5b4330";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i += 1) {
      const y = random() * size;
      const shade = 0.72 + random() * 0.5;
      ctx.strokeStyle = `rgba(${Math.round(104 * shade)}, ${Math.round(76 * shade)}, ${Math.round(52 * shade)}, 0.55)`;
      ctx.lineWidth = 0.6 + random() * 2.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 16) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 1.8 + (random() - 0.5) * 1.4);
      }
      ctx.stroke();
    }
  } else if (kind === "plaster") {
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const n = fbm(noise, (px / size) * 6, (py / size) * 6, 5, 6);
        const mottle = fbm(noise, (px / size) * 22 + 40, (py / size) * 22 + 40, 3, 16);
        const v = 176 + n * 52 + (mottle - 0.5) * 26;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 14);
        data[idx + 1] = Math.min(255, v - 2);
        data[idx + 2] = Math.min(255, v - 30);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "rock") {
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const strata = Math.sin((py / size) * 22 + fbm(noise, px / 12, py / 12, 3, 8) * 5) * 0.5 + 0.5;
        const grain = fbm(noise, (px / size) * 14, (py / size) * 14, 4, 14);
        const v = 92 + strata * 46 + grain * 44;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 16);
        data[idx + 1] = Math.min(255, v + 4);
        data[idx + 2] = Math.min(255, v - 10);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "stone") {
    // Cut stone blocks with visible strata, chisel variation and weathered
    // edges — for mountain outcrops, trench walls and building plinths.
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const strata = Math.sin((py / size) * 14 + fbm(noise, px / 10, py / 10, 3, 8) * 4) * 0.5 + 0.5;
        const chisel = fbm(noise, (px / size) * 18 + 50, (py / size) * 18 + 50, 4, 10);
        const grain = fbm(noise, (px / size) * 26, (py / size) * 26, 3, 12);
        const base = 110 + strata * 40 + chisel * 24 + grain * 16;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, base + 12);
        data[idx + 1] = Math.min(255, base - 2);
        data[idx + 2] = Math.min(255, base - 14);
        data[idx + 3] = 255;
      }
    }
    // Mortar joints between blocks.
    const block = size / 8;
    for (let by = 0; by < size; by += block) {
      for (let bx = 0; bx < size; bx += block) {
        const joint = fbm(noise, bx / 30, by / 30, 2, 8);
        ctx.fillStyle = `rgba(70, 60, 50, ${0.25 + joint * 0.15})`;
        ctx.fillRect(bx, by, block, 2);
        ctx.fillRect(bx, by, 2, block);
      }
    }
    ctx.putImageData(image, 0, 0);
  } else if (kind === "leather") {
    // Leather grain for book bindings: pebbled surface with spine crease
    // and subtle tone variation — no fabricated lettering, just material.
    ctx.fillStyle = "#6b4a2e";
    ctx.fillRect(0, 0, size, size);
    const image = ctx.getImageData(0, 0, size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const grain = fbm(noise, (px / size) * 40, (py / size) * 40, 3, 10);
        const crease = Math.abs(Math.sin((px / size) * Math.PI * 4)) * 0.3;
        const v = 105 + grain * 40 - crease * 20;
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 8);
        data[idx + 1] = Math.min(255, v - 6);
        data[idx + 2] = Math.min(255, v - 24);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    // Spine band and edge wear.
    ctx.strokeStyle = "rgba(40, 28, 18, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(size * 0.18, 0, size * 0.64, size);
  } else {
    // sand / gravel
    const gravel = kind === "gravel";
    const image = ctx.createImageData(size, size);
    const data = image.data;
    for (let py = 0; py < size; py += 1) {
      for (let px = 0; px < size; px += 1) {
        const grain = fbm(noise, (px / size) * (gravel ? 26 : 10), (py / size) * (gravel ? 26 : 10), 4, gravel ? 24 : 10);
        const ripple = gravel
          ? 0
          : Math.sin((px / size) * 18 + fbm(noise, px / 20, py / 20, 2, 6) * 6) * 0.5 + 0.5;
        let v = 168 + grain * 62 + ripple * 14;
        if (gravel) {
          // Darker pits between pebbles.
          const pit = fbm(noise, (px / size) * 40 + 11, (py / size) * 40 + 11, 2, 40);
          if (pit > 0.72) v -= 46 * (pit - 0.72) * 3;
        }
        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, v + 10);
        data[idx + 1] = Math.min(255, v - 4);
        data[idx + 2] = Math.min(255, v - 30);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    if (gravel) {
      // A sprinkle of light pebbles so the gravel reads as stones, not noise.
      for (let i = 0; i < size * 1.5; i += 1) {
        const x = random() * size;
        const y = random() * size;
        const r = 0.6 + random() * 1.8;
        const shade = 150 + random() * 70;
        ctx.fillStyle = `rgba(${Math.round(shade + 18)}, ${Math.round(shade + 2)}, ${Math.round(shade - 22)}, 0.75)`;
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
