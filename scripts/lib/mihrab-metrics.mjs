/**
 * scripts/lib/mihrab-metrics.mjs — pure visual-similarity metrics.
 *
 * Separated from `mihrab-visual-compare.mjs` so every metric can be validated
 * against synthetic inputs (identical / shifted / recoloured / re-encoded
 * images) without a browser. All functions take RGBA byte arrays of equal
 * width × height (row-major, 4 bytes per pixel).
 *
 * Metrics:
 *  - pixelSimilarity: 1 − mean(|ΔR|+|ΔG|+|ΔB|)/3 / 255. Sensitive to colour
 *    and coarse layout; insensitive to tiny shifts because it averages.
 *  - ssim: windowed Structural Similarity on luminance (standard constants
 *    C1=(0.01·255)², C2=(0.03·255)²), non-overlapping win×win windows.
 *    1 means identical luminance structure, 0 unrelated, negative inverted.
 *  - chromaShift: mean |Δ(Cb,Cr)| after removing luminance — isolates colour
 *    from structure so a pure colour change can be told apart.
 *  - edgeAgreement: fraction of pixels where the gradient magnitude is above
 *    threshold in both images (structural/official overlap of edges).
 *  - palette: dominant colours by 4-bit/channel quantization.
 *  - bestShift: the integer (dx, dy) in a ±radius search that maximises SSIM —
 *    diagnoses whether a low score is misalignment or genuinely different art.
 */
export function pixelSimilarity(a, b) {
  if (a.length !== b.length || a.length === 0) throw new Error("pixelSimilarity: arrays must match and be non-empty");
  let diff = 0;
  const n = a.length / 4;
  for (let i = 0; i < a.length; i += 4) {
    diff += (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
  }
  return 1 - diff / (255 * n);
}

export function luminance(rgba) {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 1) {
    out[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  }
  return out;
}

/** SSIM over an explicit luminance pair (width × height, non-overlapping windows). */
export function ssimFromLuma(la, lb, width, height, win = 8) {
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  if (la.length !== lb.length || la.length !== width * height) throw new Error("ssimFromLuma: bad dimensions");
  if (width < win || height < win) {
    throw new Error(`ssimFromLuma: image ${width}x${height} is smaller than the ${win}x${win} window`);
  }
  let sum = 0;
  let windows = 0;
  for (let wy = 0; wy + win <= height; wy += win) {
    for (let wx = 0; wx + win <= width; wx += win) {
      let ma = 0;
      let mb = 0;
      for (let y = wy; y < wy + win; y += 1) {
        for (let x = wx; x < wx + win; x += 1) {
          const idx = y * width + x;
          ma += la[idx];
          mb += lb[idx];
        }
      }
      const n = win * win;
      ma /= n;
      mb /= n;
      let va = 0;
      let vb = 0;
      let cov = 0;
      for (let y = wy; y < wy + win; y += 1) {
        for (let x = wx; x < wx + win; x += 1) {
          const idx = y * width + x;
          const da = la[idx] - ma;
          const db = lb[idx] - mb;
          va += da * da;
          vb += db * db;
          cov += da * db;
        }
      }
      va /= n;
      vb /= n;
      cov /= n;
      sum += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
      windows += 1;
    }
  }
  return sum / windows;
}

export function ssim(a, b, width, height, win = 8) {
  return ssimFromLuma(luminance(a), luminance(b), width, height, win);
}

/** Mean chroma distance (BT.601 Cb/Cr) — 0..1. Isolates colour from structure. */
export function chromaShift(a, b) {
  if (a.length !== b.length) throw new Error("chromaShift: arrays must match");
  let diff = 0;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    const cbA = -0.168736 * a[i] - 0.331264 * a[i + 1] + 0.5 * a[i + 2];
    const cbB = -0.168736 * b[i] - 0.331264 * b[i + 1] + 0.5 * b[i + 2];
    const crA = 0.5 * a[i] - 0.418688 * a[i + 1] - 0.081312 * a[i + 2];
    const crB = 0.5 * b[i] - 0.418688 * b[i + 1] - 0.081312 * b[i + 2];
    diff += Math.abs(cbA - cbB) + Math.abs(crA - crB);
    n += 2;
  }
  return diff / n / 255;
}

/** Gradient magnitude (simple central difference on luminance). */
export function gradient(luma, width, height) {
  const out = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const idx = y * width + x;
      const gx = luma[idx + 1] - luma[idx - 1];
      const gy = luma[idx + width] - luma[idx - width];
      out[idx] = Math.hypot(gx, gy);
    }
  }
  return out;
}

/**
 * Symmetric edge agreement (F1): the fraction of `a` edges that have a `b`
 * edge within a 1-pixel neighbourhood and vice versa, combined as a harmonic
 * mean. 0..1 structural agreement independent of flat areas (which is what
 * pixel similarity mostly measures when both pages share a dark background).
 * Two images with no edges at all are reported as 1 (nothing to disagree on).
 */
export function edgeAgreement(la, lb, width, height, threshold = 24) {
  const ga = gradient(la, width, height);
  const gb = gradient(lb, width, height);
  const near = (g, x, y) => {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const sx = x + dx;
        const sy = y + dy;
        if (sx >= 0 && sx < width && sy >= 0 && sy < height && g[sy * width + sx] > threshold) return true;
      }
    }
    return false;
  };
  let edgesA = 0;
  let edgesB = 0;
  let matchedA = 0;
  let matchedB = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const idx = y * width + x;
      if (ga[idx] > threshold) {
        edgesA += 1;
        if (near(gb, x, y)) matchedA += 1;
      }
      if (gb[idx] > threshold) {
        edgesB += 1;
        if (near(ga, x, y)) matchedB += 1;
      }
    }
  }
  if (edgesA === 0 && edgesB === 0) return 1;
  if (edgesA === 0 || edgesB === 0) return 0;
  const ra = matchedA / edgesA;
  const rb = matchedB / edgesB;
  return ra + rb === 0 ? 0 : (2 * ra * rb) / (ra + rb);
}

/** Dominant colours (4-bit/channel quantization), top `count`. */
export function palette(rgba, count = 6) {
  const map = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    const key = ((rgba[i] >> 4) << 8) | ((rgba[i + 1] >> 4) << 4) | (rgba[i + 2] >> 4);
    map.set(key, (map.get(key) || 0) + 1);
  }
  const total = rgba.length / 4;
  return [...map.entries()]
    .sort((x, y) => y[1] - x[1])
    .slice(0, count)
    .map(([k, n]) => ({ rgb: [((k >> 8) & 15) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17], share: +(n / total).toFixed(3) }));
}

/**
 * Search ±radius integer shifts of `b` to maximise SSIM against `a`:
 * shifted(x, y) = b(x + dx, y + dy) with clamped edge pixels (so a shift never
 * introduces an artificial black border that would itself depress the score).
 * A large best-ssim at a non-zero shift means the layout is right but the
 * capture is misaligned; a low best-ssim means genuinely different structure.
 */
export function bestShift(a, b, width, height, win = 8, radius = 3) {
  const la = luminance(a);
  const lb = luminance(b);
  const base = ssimFromLuma(la, lb, width, height, win);
  let best = { dx: 0, dy: 0, ssim: base };
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const shifted = new Float32Array(width * height);
      for (let y = 0; y < height; y += 1) {
        const sy = Math.min(height - 1, Math.max(0, y + dy));
        for (let x = 0; x < width; x += 1) {
          const sx = Math.min(width - 1, Math.max(0, x + dx));
          shifted[y * width + x] = lb[sy * width + sx];
        }
      }
      const score = ssimFromLuma(la, shifted, width, height, win);
      if (score > best.ssim) best = { dx, dy, ssim: score };
    }
  }
  return { base, ...best };
}

/** Amplified absolute-difference image as RGBA bytes (for a heatmap PNG). */
export function diffHeatmap(a, b, gain = 4) {
  if (a.length !== b.length) throw new Error("diffHeatmap: arrays must match");
  const out = new Uint8ClampedArray(a.length);
  for (let i = 0; i < a.length; i += 4) {
    const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
    const v = Math.min(255, d * gain);
    out[i] = v;
    out[i + 1] = Math.min(255, v * 0.85);
    out[i + 2] = Math.min(255, v * 0.35);
    out[i + 3] = 255;
  }
  return out;
}

/** Base64 encode raw bytes (browser-compatible helper for Node). */
export function bytesToBase64(bytes) {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
}

export function base64ToBytes(b64) {
  return new Uint8Array(Buffer.from(b64, "base64"));
}
