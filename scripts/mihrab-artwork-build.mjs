/**
 * scripts/mihrab-artwork-build.mjs — convert the owner-supplied scene paintings
 * (PNG masters, extracted from `ya rasoollallah.zip`) into the WebP hero plates
 * and card backgrounds served by the app.
 *
 * Usage:
 *   node scripts/mihrab-artwork-build.mjs <masters-dir> [--manifest <file>]
 *
 * The masters themselves are NOT committed (they are the owner's originals in
 * the ZIP); this script records each master's SHA-256 in the manifest so the
 * conversion is reproducible and auditable:
 *   docs/mihrab-delivery/ARTWORK_MANIFEST.json
 *
 * Every master used here was reviewed for the religious guardrails in
 * docs/mihrab-delivery/ARTWORK_PROMPTS.md: no Arabic text, no human figure,
 * no logo/watermark, no UI.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_HERO = path.join(ROOT, 'client/public/visual-golden/art/mihrab');
const OUT_CARD = path.join(OUT_HERO, 'cards');
const MANIFEST = path.join(ROOT, 'docs/mihrab-delivery/ARTWORK_MANIFEST.json');

/** Master tag (last 8 hex of the ZIP filename) → plate file (without .webp). */
const PLATES = [
  // HUB — arch + open glowing mushaf on carved stand, two lanterns, distant skyline
  { out: 'hub-hero-arch', tag: 'a3b0b62d', kind: 'hero', scene: 'قوس ومصحف مفتوح وفانوسان وأفق مساجد' },
  // B01 — tall arch, three hanging lanterns, golden skyline
  { out: 'hifz-arches-lanterns', tag: '4b31d3d0', kind: 'hero', scene: 'قوس وثلاثة فوانيس وأفق مساجد' },
  // B03 — turquoise river, five glowing pearls, stone bridge, crescent
  { out: 'river-pearls', tag: '6d91bb67', kind: 'hero', scene: 'نهر ولآلئ مضيئة وجسر وهلال' },
  // B04 — emerald constellation sky, crescent, mosque silhouette
  { out: 'atlas-constellation', tag: '53fbf1cc', kind: 'hero', scene: 'سماء زمردية وكوكبة نجوم وهلال' },
  // B05 — open mushaf under a stone arch with two lanterns, starry emerald sky
  { out: 'tajweed-lab-hero', tag: 'f7c59404', kind: 'hero', scene: 'مصحف مفتوح تحت قوس وفانوسان' },
  // B07 — crescent with an orbit of lantern lights over a mosque skyline
  { out: 'khatma-orbit-sky', tag: '9bafa80f', kind: 'hero', scene: 'هلال ومدار فوانيس وأفق مساجد' },
  // B08 — three interlocking luminous rings (gold, turquoise, green) in a stone arch
  { out: 'circle-hero', tag: '4b2c6cc9', kind: 'hero', scene: 'ثلاث حلقات ضوء متداخلة في قوس' },
  // B09 — luminous eight-point geometric shield in a stone arch
  { out: 'shield-hero', tag: '06c67ccc', kind: 'hero', scene: 'درع هندسي مضيء في قوس' },
  // B10 — serene dawn through an arch, warm rays, foliage and water
  { out: 'ruqyah-hero', tag: 'bd1224a9', kind: 'hero', scene: 'فجر هادئ عبر قوس وأشعة دافئة' },
  // B11 — twilight sky, mosque skyline, crescent and a golden compass-star ornament
  { out: 'times-hero', tag: 'c5e2d6f5', kind: 'hero', scene: 'سماء وغروب وأفق مساجد وبوصلة نجمية' },
  // B12 — prayer carpet colonnade with lanterns leading to a glowing end
  { out: 'prayer-path-hero', tag: 'a43a875b', kind: 'hero', scene: 'سجادة صلاة وأعمدة وفوانيس إلى النور' },
  // B14 — ornate brass balance scale on dark marble with lanterns and coins
  { out: 'zakat-hero', tag: '4715f731', kind: 'hero', scene: 'ميزان نحاسي مزخرف وفوانيس' },
  // B15 — grand library hall, lanterns, arcade. Cropped to the top 48 % on
  // purpose: the open book at the bottom of the master carries AI-generated
  // script lines, which the guardrail forbids (no generated Arabic text).
  { out: 'library-hero', tag: '97659545', kind: 'hero', cropTop: 0.48, scene: 'مكتبة بأقواس وأرفف وفوانيس (بدون كتابة)' },
  // B16 — deep night, crescent, single hanging lantern, skyline
  { out: 'night-hero', tag: '73097c86', kind: 'hero', scene: 'ليل وهلال وفانوس معلق وأفق مساجد' },
  // B18 — stone path with signpost and lanterns toward sunrise and a mosque
  { out: 'begin-hero-sunrise', tag: 'a1a04589', kind: 'hero', scene: 'طريق حجري وفوانيس وشروق نحو مسجد' },
];

/** Portrait masters → B19 card backgrounds (3:4 crop via object-fit: cover). */
const CARDS = [
  { out: 'card-arches', tag: 'f46d3b6d', kind: 'card', scene: 'قوس وفوانيس وزهور ومسجد' },
  // NOTE: the `a9903dc7` portrait (lantern + closed mushaf) is NOT shipped as a
  // card background: the cover medallion carries AI-generated calligraphy, which
  // the guardrail forbids (no generated Arabic script). Kept out of the app.
  { out: 'card-dome', tag: 'e6125202', kind: 'card', scene: 'قبة ومآذن وقوس وفانوسان' },
  { out: 'card-lantern', tag: 'b4cf23bb', kind: 'card', scene: 'فانوس نحاسي وزهور ومسجد ليلًا' },
  { out: 'card-lotus', tag: 'bd30abe7', kind: 'card', scene: 'فانوس وهلال وزهرة لوتس ومسجد' },
  { out: 'card-crescent', tag: 'bc0c6328', kind: 'card', scene: 'هلال ومسجد وفانوسان ومصحف' },
];

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
  console.error('usage: node scripts/mihrab-artwork-build.mjs <masters-dir>');
  process.exit(2);
}

const masters = fs.readdirSync(dir).filter((f) => /\.png$/i.test(f));
const findMaster = (tag) => {
  const hit = masters.find((f) => f.includes(tag));
  if (!hit) throw new Error(`master not found for tag ${tag}`);
  return hit;
};

fs.mkdirSync(OUT_HERO, { recursive: true });
fs.mkdirSync(OUT_CARD, { recursive: true });

const manifest = {
  generatedBy: 'scripts/mihrab-artwork-build.mjs',
  source: 'ya rasoollallah.zip',
  note: 'Owner-supplied scene paintings converted to WebP. Decorative only: all Arabic text in the app is DOM from the local mushaf. Masters with any generated script are rejected (see rejected).',
  plates: [],
  rejected: [
    {
      sourceMaster: masters.find((f) => f.includes('a9903dc7')) ?? 'a9903dc7',
      reason: 'Cover medallion of the closed mushaf carries AI-generated Arabic calligraphy — guardrail forbids generated script. Not shipped.',
    },
  ],
};

for (const item of [...PLATES, ...CARDS]) {
  const master = findMaster(item.tag);
  const src = path.join(dir, master);
  const dest = path.join(item.kind === 'card' ? OUT_CARD : OUT_HERO, `${item.out}.webp`);
  const maxW = item.kind === 'card' ? 1080 : 1600;
  const crop = item.cropTop ? `crop=iw:trunc(ih*${item.cropTop}/2)*2:0:0,` : '';
  const vf = `${crop}scale='min(${maxW},iw)':-2:flags=lanczos`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', vf, '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', dest], {
    stdio: 'inherit',
  });
  const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const outBytes = fs.statSync(dest).size;
  const [ow, oh] = (() => {
    const b = fs.readFileSync(dest);
    // VP8X / VP8 / VP8L header parsing
    const ascii = b.toString('ascii', 12, 16);
    if (ascii === 'VP8X') {
      const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
      const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
      return [w, h];
    }
    if (ascii === 'VP8 ') {
      return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
    if (ascii === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
    return [0, 0];
  })();
  manifest.plates.push({
    out: path.relative(ROOT, dest).replaceAll('\\', '/'),
    kind: item.kind,
    scene: item.scene,
    bytes: outBytes,
    width: ow,
    height: oh,
    sourceMaster: master,
    sourceSha256: sha(src),
    outputSha256: sha(dest),
  });
  console.log(`${item.out}.webp  ${ow}x${oh}  ${(outBytes / 1024).toFixed(0)} KB  ← ${master}`);
}

fs.writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\nmanifest → ${path.relative(ROOT, MANIFEST)} (${manifest.plates.length} plates)`);
