/**
 * mihrab-3d-plates.lab.js — browser-side scene builders for the Mihrab 3D
 * hero plates. Bundled by scripts/mihrab-3d-plates.mjs (esbuild + three) and
 * rendered in headless Chromium, then encoded to WebP with ffmpeg.
 *
 * Guardrails (docs/mihrab-delivery/ARTWORK_PROMPTS.md): decorative scenes
 * only — no Arabic text, no human figure, no logo. Every Arabic label on the
 * pages stays real DOM text above the plate.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const W = 1600;
const H = 900;

/* ------------------------------------------------------------------ utils */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...opts });
}

function glow(color, intensity = 2.2) {
  return new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    roughness: 0.4,
  });
}

function addBox(scene, material, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

function addCyl(scene, material, rt, rb, h, x, y, z, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

function gradientSky(scene, top, bottom, horizon = 0.18, spread = 26) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(90, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        cTop: { value: new THREE.Color(top) },
        cBottom: { value: new THREE.Color(bottom) },
        horizon: { value: horizon },
        spread: { value: spread },
      },
      vertexShader:
        "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader:
        "varying vec3 vP; uniform vec3 cTop; uniform vec3 cBottom; uniform float horizon; uniform float spread;" +
        "void main(){ float t = clamp(vP.y / spread + horizon, 0.0, 1.0); gl_FragColor = vec4(mix(cBottom, cTop, smoothstep(0.0, 1.0, t)), 1.0); }",
    }),
  );
  scene.add(m);
  return m;
}

function starField(scene, seed, count = 700, radius = 70, color = 0xdfe9d8) {
  const rand = rng(seed);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(rand() * 0.85 + 0.08);
    const r = radius * (0.82 + rand() * 0.18);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) * 0.65 + 8;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const p = new THREE.Points(
    g,
    // fog:false — scene fog would otherwise swallow every star before it reads
    new THREE.PointsMaterial({ color, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0.9, fog: false }),
  );
  scene.add(p);
  return p;
}

/** Soft radial glow sprite texture (warm core fading to transparent). */
function radialTexture(inner, outer, mid = 0.42) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(mid, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Pointed Islamic arch outline (outer shape) starting at the ground line. */
function archOutline(w, h, spring = 0.56) {
  const r = w / 2;
  const s = h * spring;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, s);
  shape.quadraticCurveTo(-r, h * 0.9, 0, h);
  shape.quadraticCurveTo(r, h * 0.9, r, s);
  shape.lineTo(r, 0);
  shape.closePath();
  return shape;
}

/** Extruded arch frame: outer pointed arch minus an inner arch hole. */
function archFrame(material, w, h, thick, depth, spring = 0.56) {
  const outer = archOutline(w, h, spring);
  const ir = w / 2 - thick;
  const ih = h - thick;
  const s = h * spring;
  const hole = new THREE.Path();
  hole.moveTo(-ir, 0);
  hole.lineTo(-ir, s);
  hole.quadraticCurveTo(-ir, ih * 0.9, 0, ih);
  hole.quadraticCurveTo(ir, ih * 0.9, ir, s);
  hole.lineTo(ir, 0);
  hole.closePath();
  outer.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 28 });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function dome(scene, material, x, y, z, r) {
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    material,
  );
  cap.position.set(x, y, z);
  cap.castShadow = true;
  scene.add(cap);
  addCyl(scene, material, r * 0.98, r * 1.03, r * 0.55, x, y - r * 0.26, z, 20);
  addCyl(scene, material, 0.015, 0.05, r * 0.55, x, y + r * 1.25, z, 8);
  return cap;
}

function minaret(scene, material, x, z, h, r = 0.16) {
  addCyl(scene, material, r * 0.72, r, h, x, h / 2, z, 12);
  addCyl(scene, material, r * 1.5, r * 1.5, 0.09, x, h * 0.8, z, 12);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.85, h * 0.22, 12), material);
  cap.position.set(x, h + h * 0.11, z);
  scene.add(cap);
}

function lantern(scene, x, y, z, s = 1, color = 0xffb45e, light = 1) {
  const group = new THREE.Group();
  const brass = std(0x9a6a22, { metalness: 0.95, roughness: 0.3 });
  const glass = glow(color, 2.6);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6), brass);
  chain.position.y = 0.95;
  group.add(chain);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.22, 8), brass);
  cap.position.y = 0.42;
  group.add(cap);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.36, 8), glass);
  body.position.y = 0.15;
  group.add(body);
  for (const yy of [0.36, 0.15, -0.03]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 6, 18), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = yy;
    group.add(ring);
  }
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), brass);
  finial.position.y = -0.11;
  finial.rotation.x = Math.PI;
  group.add(finial);
  if (light > 0) {
    const pl = new THREE.PointLight(color, light * 14, 9, 2);
    pl.position.y = 0.15;
    group.add(pl);
  }
  group.position.set(x, y, z);
  group.scale.setScalar(s);
  scene.add(group);
  return group;
}

function terrain(scene, material, size, seg, heightFn) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    pos.setY(i, heightFn(pos.getX(i), pos.getZ(i)));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** A flat diamond ornament (two-sided) laid on a surface. */
function diamond(scene, material, x, y, z, size, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, 0.02, size), material);
  m.position.set(x, y, z);
  m.rotation.set(0, ry + Math.PI / 4, 0);
  m.castShadow = false;
  scene.add(m);
  return m;
}

/* ------------------------------------------------------------ scene: hub */

function buildVerseScroll(scene) {
  scene.background = new THREE.Color(0x06120d);
  scene.fog = new THREE.FogExp2(0x06120d, 0.02);

  const marble = std(0x11302a, { roughness: 0.3, metalness: 0.35 });
  const gold = std(0xe0ad4a, { metalness: 0.95, roughness: 0.24 });
  const goldDim = std(0xa67d33, { metalness: 0.9, roughness: 0.34 });
  const parchment = std(0xd9c79e, { roughness: 0.88 });
  const parchmentDark = std(0xb9a273, { roughness: 0.9 });

  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), marble);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  const scroll = new THREE.Group();
  scroll.position.set(-0.3, 0, 0.3);
  scroll.rotation.y = -0.24;
  scene.add(scroll);

  const sheet = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.05, 2.3), parchment);
  sheet.position.y = 0.06;
  sheet.castShadow = true;
  sheet.receiveShadow = true;
  scroll.add(sheet);

  // rolled ends
  for (const side of [-1, 1]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 2.34, 22), parchmentDark);
    roll.rotation.x = Math.PI / 2;
    roll.position.set(side * 2.0, 0.1, 0);
    roll.castShadow = true;
    scroll.add(roll);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 12), goldDim);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(side * 2.0, 0.1, 0);
    scroll.add(cap);
  }

  // gold arabesque border (four strips) + corner diamonds
  const bw = 0.035;
  const by = 0.092;
  for (const zz of [-1.0, 1.0]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.02, bw), gold);
    strip.position.set(0, by, zz);
    scroll.add(strip);
  }
  for (const xx of [-1.75, 1.75]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.02, 2.03), gold);
    strip.position.set(xx, by, 0);
    scroll.add(strip);
  }
  for (const xx of [-1.75, 1.75]) {
    for (const zz of [-1.0, 1.0]) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.13), gold);
      d.position.set(xx, by, zz);
      d.rotation.y = Math.PI / 4;
      scroll.add(d);
    }
  }
  // inner delicate arabesque: a rhythmic row of small diamonds + a centre medallion
  for (let i = -5; i <= 5; i += 1) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.015, 0.07), goldDim);
    d.position.set(i * 0.3, by, i % 2 === 0 ? 0.82 : -0.82);
    d.rotation.y = Math.PI / 4;
    scroll.add(d);
  }
  const medallion = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 8, 36), gold);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(0, by + 0.01, 0);
  scroll.add(medallion);
  const medallionInner = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 8, 28), goldDim);
  medallionInner.rotation.x = Math.PI / 2;
  medallionInner.position.set(0, by + 0.01, 0);
  scroll.add(medallionInner);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.06), gold);
    d.position.set(Math.cos(a) * 0.58, by, Math.sin(a) * 0.58);
    d.rotation.y = Math.PI / 4;
    scroll.add(d);
  }

  // brass inkwell + reed pen
  const ink = new THREE.Group();
  ink.position.set(2.55, 0, 1.25);
  scene.add(ink);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.28, 20), goldDim);
  pot.position.y = 0.14;
  pot.castShadow = true;
  ink.add(pot);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.1, 20), gold);
  neck.position.y = 0.33;
  ink.add(neck);
  const inkTop = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), std(0x05090c, { roughness: 0.2 }));
  inkTop.rotation.x = -Math.PI / 2;
  inkTop.position.y = 0.385;
  ink.add(inkTop);

  const pen = new THREE.Group();
  pen.position.set(2.05, 0.08, 1.75);
  pen.rotation.set(0, 0.55, Math.PI / 2 - 0.12);
  scene.add(pen);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.012, 1.5, 10), parchment);
  shaft.castShadow = true;
  pen.add(shaft);
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 8), std(0x3a2a16, { roughness: 0.6 }));
  nib.position.y = 0.84;
  pen.add(nib);

  // a hanging brass lantern in the upper-left (the scene's warm light source)
  lantern(scene, -2.25, 2.15, 0.55, 0.95, 0xffb45e, 0.55);
  const key = new THREE.PointLight(0xffc27a, 26, 24, 2);
  key.position.set(-2.6, 2.4, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const fill = new THREE.PointLight(0x4a9f88, 9, 22, 2);
  fill.position.set(4.4, 2.0, -2.4);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0x1f3d33, 0.4));

  const camera = new THREE.PerspectiveCamera(33, W / H, 0.1, 200);
  camera.position.set(0.25, 4.7, 6.9);
  camera.lookAt(0, 0.1, 0.4);
  return { camera, bloom: 0.3 };
}

/* --------------------------------------------------------- scene: city */

function buildFortressCity(scene) {
  gradientSky(scene, 0x05182a, 0x0f4a40, 0.14, 34);
  scene.fog = new THREE.FogExp2(0x0a2c25, 0.013);
  starField(scene, 7, 650, 74);

  const rand = rng(1403);
  const hills = std(0x163c31, { roughness: 0.92 });
  terrain(scene, hills, 70, 90, (x, z) => {
    const d = Math.hypot(x, z * 0.8);
    const plateau = Math.max(0, 1 - d / 26);
    return (
      Math.sin(x * 0.22) * Math.cos(z * 0.2) * 0.55 +
      Math.sin(x * 0.07 + 1.3) * 1.1 +
      plateau * 0.9 +
      (rand() - 0.5) * 0.05
    );
  });

  const stone = std(0x3b4a43, { roughness: 0.85 });
  const stoneDark = std(0x26332e, { roughness: 0.9 });
  const gold = std(0xd9a441, { metalness: 0.9, roughness: 0.3 });
  const windowGlow = glow(0xffb347, 2.8);
  const pathGlow = glow(0xffc46a, 1.2);
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x0f5a52,
    emissive: new THREE.Color(0x2bb5a0),
    emissiveIntensity: 0.55,
    roughness: 0.15,
    metalness: 0.25,
  });

  const heights = (x, z) => 1.0 + Math.max(0, 1 - Math.hypot(x, z * 0.8) / 26) * 0.9;

  // luminous river winding through the middle of the city, following the hills
  const riverPoints = [
    [-17, 5.5], [-10, 3.2], [-4, 0.8], [1.5, -1.2], [7, -3.2], [13, -5.8], [19, -9],
  ].map(([x, z]) => new THREE.Vector3(x, heights(x, z) + 0.2, z));
  const river = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(riverPoints), 100, 0.2, 10, false), riverMat);
  scene.add(river);

  const spots = [
    [-11, -4], [-6.5, -6.5], [-2, -3.5], [3, -6], [8, -3.5], [13, -6.5],
    [-9, 1.5], [-4, 0.8], [1.5, 1.6], [7, 1.8], [12, -0.5], [-14, -1],
    [5.5, -9.5], [-1, -8.6],
  ];

  for (const [fx, fz] of spots) {
    const gy = heights(fx, fz) + 0.05;
    const g = new THREE.Group();
    g.position.set(fx, gy, fz);
    g.rotation.y = (rand() - 0.5) * 0.8;
    scene.add(g);

    const w = 1.1 + rand() * 0.5;
    const d = 1.0 + rand() * 0.4;
    const h = 0.55 + rand() * 0.25;
    const keep = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
    keep.position.y = h / 2;
    keep.castShadow = true;
    keep.receiveShadow = true;
    g.add(keep);
    // four corner towers with crenels
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tw = 0.24;
        const th = h + 0.28 + rand() * 0.12;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), stone);
        tower.position.set((sx * w) / 2, th / 2, (sz * d) / 2);
        tower.castShadow = true;
        g.add(tower);
        const crenel = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.55, 0.08, tw * 0.55), stoneDark);
        crenel.position.set((sx * w) / 2, th + 0.04, (sz * d) / 2);
        g.add(crenel);
      }
    }
    // warm golden windows on the facing wall
    const rows = 2;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        if (rand() < 0.18) continue;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.02), windowGlow);
        win.position.set((c - 1) * (w / 3.4), 0.16 + r * 0.2, d / 2 + 0.012);
        g.add(win);
      }
    }
    // some keeps carry a dome or a small gold banner band
    if (rand() < 0.45) {
      const domeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        rand() < 0.5 ? gold : stone,
      );
      domeCap.position.set(0, h + 0.02, 0);
      g.add(domeCap);
    } else {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.04, d * 0.6), gold);
      band.position.y = h + 0.02;
      g.add(band);
    }
  }

  // glowing paths: each keep links to its nearest neighbour (short, tidy roads)
  const linked = new Set();
  for (let i = 0; i < spots.length; i += 1) {
    let best = -1;
    let bestD = Infinity;
    for (let j = 0; j < spots.length; j += 1) {
      if (i === j) continue;
      const dd = Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1]);
      if (dd < bestD) {
        bestD = dd;
        best = j;
      }
    }
    const key = i < best ? `${i}-${best}` : `${best}-${i}`;
    if (best < 0 || bestD > 8.5 || linked.has(key)) continue;
    linked.add(key);
    const [ax, az] = spots[i];
    const [bx, bz] = spots[best];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.07), pathGlow);
    seg.position.set((ax + bx) / 2, heights((ax + bx) / 2, (az + bz) / 2) + 0.14, (az + bz) / 2);
    seg.rotation.y = -Math.atan2(dz, dx);
    scene.add(seg);
  }

  // horizon skyline: domes and watchtowers
  const far = std(0x081b17, { roughness: 1 });
  dome(scene, far, -13, 1.6, -26, 1.9);
  dome(scene, far, 4, 1.8, -30, 2.4);
  dome(scene, far, 14, 1.4, -24, 1.5);
  minaret(scene, far, -7, -27, 7.2, 0.22);
  minaret(scene, far, 10, -28, 8.4, 0.24);
  minaret(scene, far, -18, -24, 5.6, 0.18);
  for (const tx of [-22, -4, 17]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3.2, 10), far);
    tower.position.set(tx, 1.6, -20);
    scene.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 10), far);
    cap.position.set(tx, 3.9, -20);
    scene.add(cap);
  }

  const moon = new THREE.DirectionalLight(0xb4e6d6, 1.15);
  moon.position.set(-10, 16, 6);
  scene.add(moon);
  scene.add(new THREE.AmbientLight(0x22483d, 0.85));
  const warm = new THREE.PointLight(0xffb347, 32, 26, 2);
  warm.position.set(0, 5, 0);
  scene.add(warm);

  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 220);
  camera.position.set(0, 8.8, 17.5);
  camera.lookAt(0, 1.6, -3);
  return { camera, bloom: 0.5 };
}

/* --------------------------------------------------------- scene: gate */

function buildFortressGate(scene) {
  gradientSky(scene, 0x03101c, 0x0c3b33, 0.16, 32);
  scene.fog = new THREE.FogExp2(0x071c18, 0.03);
  starField(scene, 21, 550, 72);

  const stone = std(0x4a5a50, { roughness: 0.86 });
  const stoneDark = std(0x33423a, { roughness: 0.9 });
  const stoneLight = std(0x5d6f63, { roughness: 0.8 });
  const gold = std(0xd9a441, { metalness: 0.95, roughness: 0.26 });
  const goldDim = std(0x9a7430, { metalness: 0.9, roughness: 0.36 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), stoneDark);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // curtain walls (stepped) left and right of the gate
  for (const side of [-1, 1]) {
    addBox(scene, stone, 5.2, 4.2, 1.4, side * 5.1, 2.1, 0);
    addBox(scene, stoneDark, 5.4, 0.3, 1.6, side * 5.1, 4.25, 0);
    for (let i = 0; i < 5; i += 1) {
      addBox(scene, stone, 0.5, 0.42, 1.4, side * (3.0 + i * 1.05), 4.55, 0);
    }
    // flanking tower
    addBox(scene, stone, 2.3, 7.4, 2.3, side * 3.55, 3.7, 0.1);
    addBox(scene, goldDim, 2.36, 0.12, 2.36, side * 3.55, 5.6, 0.1);
    for (const ox of [-0.75, 0, 0.75]) {
      addBox(scene, stone, 0.42, 0.46, 2.3, side * 3.55 + ox, 7.62, 0.1);
    }
    // warm tower window
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.04), glow(0xffb347, 2.4));
    win.position.set(side * 3.55, 4.4, 1.27);
    scene.add(win);
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.04), glow(0xffb347, 1.8));
    win2.position.set(side * 3.55, 2.6, 1.27);
    scene.add(win2);
  }

  // central gate frame (two nested arches: stone outer, gold inner trim)
  const gate = archFrame(stoneLight, 4.6, 5.9, 0.62, 1.5);
  gate.position.set(0, 0, -0.75);
  scene.add(gate);
  const trim = archFrame(gold, 4.64, 5.94, 0.09, 0.1);
  trim.position.set(0, 0, 0.78);
  scene.add(trim);

  // gold inlay diamonds climbing the arch shoulders
  const shoulderPoints = [
    [-1.9, 2.9], [-1.95, 3.6], [-1.7, 4.35], [-1.2, 5.0], [-0.5, 5.5], [0, 5.68],
    [0.5, 5.5], [1.2, 5.0], [1.7, 4.35], [1.95, 3.6], [1.9, 2.9],
  ];
  for (const [px, py] of shoulderPoints) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.15), gold);
    d.position.set(px, py, 0.86);
    d.rotation.set(0, Math.PI / 4, 0);
    scene.add(d);
  }

  // warm light spilling from the open gate: a dark inner wall + soft radial glow
  const innerWall = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 5.3),
    new THREE.MeshBasicMaterial({ color: 0x241a0e }),
  );
  innerWall.position.set(0, 2.55, -0.58);
  scene.add(innerWall);
  const portalGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 5.2),
    new THREE.MeshBasicMaterial({
      map: radialTexture("rgba(255,222,160,0.95)", "rgba(255,150,60,0.42)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  portalGlow.position.set(0, 2.45, -0.52);
  scene.add(portalGlow);
  const portal = new THREE.PointLight(0xffb861, 14, 18, 2);
  portal.position.set(0, 2.2, -0.2);
  scene.add(portal);

  // stone steps in front of the gate
  for (let i = 0; i < 3; i += 1) {
    addBox(scene, stoneDark, 6.2 + i * 1.0, 0.18, 0.8, 0, 0.09 - i * 0.0, 1.2 + i * 0.75);
  }

  // two hanging brass lanterns flanking the arch opening
  lantern(scene, -2.12, 3.55, 1.0, 1.35, 0xffb45e, 0.5);
  lantern(scene, 2.12, 3.55, 1.0, 1.35, 0xffb45e, 0.5);

  // dusk key light + fill
  const key = new THREE.DirectionalLight(0x9fd8c8, 0.9);
  key.position.set(-6, 12, 8);
  scene.add(key);
  scene.add(new THREE.AmbientLight(0x1e3f37, 0.45));
  const warmFront = new THREE.PointLight(0xffc98a, 5, 16, 2);
  warmFront.position.set(0, 3.4, 4.5);
  scene.add(warmFront);

  const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 220);
  camera.position.set(0, 3.0, 13.8);
  camera.lookAt(0, 3.5, 0);
  return { camera, bloom: 0.36 };
}

/* ------------------------------------------------------ scene: meaning */

function buildMeaningHero(scene) {
  gradientSky(scene, 0x082a28, 0xf2a63c, 0.22, 24);
  scene.fog = new THREE.FogExp2(0x1b3b30, 0.018);
  starField(scene, 33, 260, 70, 0xfff1cf);

  const stone = std(0x2f423a, { roughness: 0.86 });
  const stoneDark = std(0x21302a, { roughness: 0.9 });
  const gold = std(0xd9a441, { metalness: 0.95, roughness: 0.26 });
  const far = std(0x0a1d18, { roughness: 1 });

  // golden sun low on the right
  const sun = new THREE.Mesh(new THREE.SphereGeometry(2.3, 32, 20), glow(0xffd27a, 2.2));
  sun.position.set(9.5, 3.6, -22);
  scene.add(sun);
  const sunLight = new THREE.PointLight(0xffcf8a, 110, 70, 2);
  sunLight.position.set(9.5, 4.2, -20);
  scene.add(sunLight);

  // dark ground band anchoring the horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), std(0x0d2a23, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0.55, -8);
  scene.add(ground);

  // skyline: domes and minarets
  dome(scene, far, -9.5, 2.2, -19, 2.0);
  dome(scene, far, -3.5, 2.6, -22, 2.6);
  dome(scene, far, 3.0, 2.2, -20, 1.8);
  dome(scene, far, 8.0, 1.8, -23, 2.1);
  minaret(scene, far, -13.5, -20, 8.2, 0.2);
  minaret(scene, far, -6.2, -21, 9.4, 0.22);
  minaret(scene, far, 0.6, -23, 7.4, 0.2);
  minaret(scene, far, 6.0, -21, 8.8, 0.22);
  minaret(scene, far, 12.5, -22, 7.0, 0.18);

  // foreground: a large ornate stone arch framing the skyline
  const arch = archFrame(stone, 7.6, 8.4, 0.62, 1.3);
  arch.position.set(0, 0, 1.2);
  scene.add(arch);
  const archTrim = archFrame(gold, 7.7, 8.5, 0.09, 0.1);
  archTrim.position.set(0, 0, 2.52);
  scene.add(archTrim);

  // carved frieze across the top of the arch (rhythmic diamonds + band)
  addBox(scene, stoneDark, 9.6, 0.55, 1.5, 0, 8.95, 1.95);
  addBox(scene, gold, 9.7, 0.07, 0.06, 0, 8.95, 2.72);
  for (let i = -7; i <= 7; i += 1) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.04), i % 2 === 0 ? gold : stoneDark);
    d.position.set(i * 0.62, 8.95, 2.74);
    d.rotation.z = Math.PI / 4;
    scene.add(d);
  }

  // three small brass lanterns hanging across the opening
  lantern(scene, -2.3, 5.5, 1.6, 0.95, 0xffb45e, 1);
  lantern(scene, 0, 5.9, 1.6, 0.95, 0xffb45e, 1);
  lantern(scene, 2.3, 5.3, 1.6, 0.95, 0xffb45e, 1);

  // warm light rays entering from the right (additive planes, barely there)
  for (let i = 0; i < 4; i += 1) {
    const ray = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 0.75 + i * 0.22),
      new THREE.MeshBasicMaterial({
        color: 0xffd9a0,
        transparent: true,
        opacity: 0.022 + i * 0.006,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ray.position.set(3.6, 4.2 - i * 0.75, 0.2);
    ray.rotation.z = -0.38 - i * 0.05;
    scene.add(ray);
  }

  // ground haze band
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 10),
    new THREE.MeshBasicMaterial({ color: 0x1c4a3c, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  haze.position.set(0, 1.2, -12);
  scene.add(haze);

  scene.add(new THREE.AmbientLight(0x2a4438, 0.7));
  const warm = new THREE.PointLight(0xffc27a, 26, 22, 2);
  warm.position.set(0, 4.6, 4.4);
  scene.add(warm);

  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 240);
  camera.position.set(0, 2.7, 15.6);
  camera.lookAt(0, 4.6, -4);
  return { camera, bloom: 0.45 };
}

/* -------------------------------------------------- scene: access page */

function buildAccessParchment(scene) {
  scene.background = new THREE.Color(0x06140f);
  scene.fog = new THREE.FogExp2(0x06140f, 0.028);

  const emerald = std(0x0e2c24, { roughness: 0.35, metalness: 0.15 });
  const parchment = std(0xe4d6b0, { roughness: 0.9 });
  const parchmentUnder = std(0xcbb98c, { roughness: 0.92 });
  const gold = std(0xd9a441, { metalness: 0.95, roughness: 0.26 });
  const goldDim = std(0xa67d33, { metalness: 0.9, roughness: 0.34 });

  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), emerald);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  const page = new THREE.Group();
  page.position.set(0, 0.05, 0);
  page.rotation.y = 0.05;
  scene.add(page);

  const under = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.04, 4.5), parchmentUnder);
  under.position.y = -0.03;
  under.rotation.y = 0.045;
  under.castShadow = true;
  under.receiveShadow = true;
  page.add(under);

  const sheet = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.06, 4.3), parchment);
  sheet.castShadow = true;
  sheet.receiveShadow = true;
  page.add(sheet);

  const top = 0.045;
  // outer gold frame
  const frameInsetX = 3.05;
  const frameInsetZ = 1.85;
  for (const zz of [-frameInsetZ, frameInsetZ]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(frameInsetX * 2, 0.02, 0.07), gold);
    s.position.set(0, top, zz);
    page.add(s);
  }
  for (const xx of [-frameInsetX, frameInsetX]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, frameInsetZ * 2), gold);
    s.position.set(xx, top, 0);
    page.add(s);
  }
  // inner thin line
  for (const zz of [-1.6, 1.6]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.72 * 2, 0.014, 0.025), goldDim);
    s.position.set(0, top, zz);
    page.add(s);
  }
  for (const xx of [-2.72, 2.72]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.014, 1.6 * 2), goldDim);
    s.position.set(xx, top, 0);
    page.add(s);
  }
  // corner rosettes: ring + diamond + four petals
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * 2.55;
      const cz = sz * 1.45;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 30), gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, top, cz);
      page.add(ring);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 24), goldDim);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(cx, top, cz);
      page.add(inner);
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const petal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.12), gold);
        petal.position.set(cx + Math.cos(a) * 0.44, top, cz + Math.sin(a) * 0.44);
        petal.rotation.y = Math.PI / 4;
        page.add(petal);
      }
    }
  }
  // border arabesque: a quiet rhythm of small diamonds between the two frames
  for (let i = -8; i <= 8; i += 1) {
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.085), goldDim);
    dTop.position.set(i * 0.3, top, 1.72);
    dTop.rotation.y = Math.PI / 4;
    page.add(dTop);
    const dBot = dTop.clone();
    dBot.position.z = -1.72;
    page.add(dBot);
  }
  for (let i = -5; i <= 5; i += 1) {
    const dL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.085), goldDim);
    dL.position.set(-2.88, top, i * 0.3);
    dL.rotation.y = Math.PI / 4;
    page.add(dL);
    const dR = dL.clone();
    dR.position.x = 2.88;
    page.add(dR);
  }
  // subtle geometric centre: two overlapping squares (8-point star outline), low contrast
  for (const rot of [Math.PI / 4, 0]) {
    const sq = new THREE.Mesh(new THREE.TorusGeometry(0, 0.001, 3, 3), goldDim);
    sq.visible = false;
    page.add(sq);
    const ring = new THREE.Group();
    const r = 0.95;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + rot + Math.PI / 4;
      const side = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.012, 0.03), goldDim);
      side.position.set(Math.cos(a) * r * 0.7, top, Math.sin(a) * r * 0.7);
      side.rotation.y = -a + Math.PI / 2;
      ring.add(side);
    }
    page.add(ring);
  }

  // warm light from above + soft fill (kept gentle so the parchment never blows out)
  const spot = new THREE.SpotLight(0xffe2ae, 34, 40, 0.72, 0.6, 1.5);
  spot.position.set(-1.6, 8.5, 2.4);
  spot.target.position.set(0, 0, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  scene.add(spot);
  scene.add(spot.target);
  const fill = new THREE.PointLight(0x3f8f7a, 8, 26, 2);
  fill.position.set(4.5, 3.2, -3.5);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0x22403a, 0.3));

  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);
  camera.position.set(0, 6.4, 4.6);
  camera.lookAt(0, 0, 0.05);
  return { camera, bloom: 0.2 };
}

/* -------------------------------------------------- scene: calendar */

function buildCalendarHero(scene) {
  gradientSky(scene, 0x041626, 0x0d3f36, 0.2, 28);
  scene.fog = new THREE.FogExp2(0x071f1b, 0.02);
  starField(scene, 77, 600, 74);

  const far = std(0x081c17, { roughness: 1 });
  const gold = std(0xd9a441, { metalness: 0.95, roughness: 0.28 });

  // crescent: a true two-arc shape (no occluding disc to show against the sky)
  const R = 2.5;
  const d = 1.1;
  const tipA = Math.PI * 0.35;
  const tipX = R * Math.cos(tipA);
  const tipY = R * Math.sin(tipA);
  const r = Math.hypot(tipX - d, tipY);
  const crescent = new THREE.Shape();
  crescent.absarc(0, 0, R, -tipA, tipA, false);
  crescent.absarc(d, 0, r, tipA, -tipA, true);
  crescent.closePath();
  const moon = new THREE.Mesh(new THREE.ShapeGeometry(crescent, 48), glow(0xffe3a0, 2.6));
  moon.position.set(-0.4, 7.6, -22);
  scene.add(moon);

  // twelve lantern dots in an arc beneath the crescent
  for (let i = 0; i < 12; i += 1) {
    const a = Math.PI * (0.12 + (i / 11) * 0.76);
    const x = Math.cos(a) * 9.5;
    const y = 1.6 + Math.sin(a) * 3.4;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), glow(0xffb85c, 2.4));
    dot.position.set(x, y, -16);
    scene.add(dot);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 20), gold);
    ring.position.set(x, y, -16);
    scene.add(ring);
  }

  // skyline
  dome(scene, far, -10, 1.8, -19, 2.0);
  dome(scene, far, -2, 2.2, -21, 2.6);
  dome(scene, far, 7, 1.8, -19, 1.9);
  dome(scene, far, 13, 1.5, -22, 1.6);
  minaret(scene, far, -14, -20, 7.6, 0.2);
  minaret(scene, far, -6, -21, 8.6, 0.22);
  minaret(scene, far, 2.5, -22, 7.0, 0.2);
  minaret(scene, far, 10, -20, 8.0, 0.2);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), std(0x0a211b, { roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  scene.add(ground);

  scene.add(new THREE.AmbientLight(0x1d3d34, 0.8));
  const moonLight = new THREE.DirectionalLight(0xa9e0cf, 0.6);
  moonLight.position.set(-8, 14, 8);
  scene.add(moonLight);
  const warm = new THREE.PointLight(0xffc27a, 30, 26, 2);
  warm.position.set(0, 4, -6);
  scene.add(warm);

  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 220);
  camera.position.set(0, 3.6, 14);
  camera.lookAt(0, 4.6, -6);
  return { camera, bloom: 0.6 };
}

/* ----------------------------------------------------------- dispatcher */
function buildDawnVerse(scene) {
  // Dawn over a mihrab niche: a stone arch frames a horizon of domes and
  // minarets under first light, and in the foreground an open mushaf rests on
  // a carved wooden stand (kursi), lit from the sun side. No text, no figures.
  gradientSky(scene, 0x07141f, 0xe8a04a, 0.2, 24);
  scene.fog = new THREE.FogExp2(0x1a3a30, 0.016);
  starField(scene, 411, 240, 72, 0xfff1cf);

  const stone = std(0x2f423a, { roughness: 0.86 });
  const stoneDark = std(0x21302a, { roughness: 0.9 });
  const gold = std(0xd9a441, { metalness: 0.95, roughness: 0.26 });
  const far = std(0x0a1d18, { roughness: 1 });
  const wood = std(0x563a22, { roughness: 0.72 });
  const woodDark = std(0x33220f, { roughness: 0.82 });
  const paper = std(0xe6d8b8, { roughness: 0.92 });
  const paperEdge = std(0xc9b78a, { roughness: 0.9 });

  // rising sun low on the right, just over the horizon
  const sun = new THREE.Mesh(new THREE.SphereGeometry(2.2, 32, 20), glow(0xffd27a, 2.2));
  sun.position.set(8.6, 3.4, -24);
  scene.add(sun);
  const sunLight = new THREE.PointLight(0xffcf8a, 110, 70, 2);
  sunLight.position.set(8.6, 4.2, -22);
  scene.add(sunLight);

  // dark ground band anchoring the horizon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), std(0x0c2822, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0.5, -8);
  scene.add(ground);

  // skyline: domes and minarets
  dome(scene, far, -9.2, 2.0, -20, 1.9);
  dome(scene, far, -3.2, 2.4, -23, 2.5);
  dome(scene, far, 3.0, 2.0, -21, 1.8);
  dome(scene, far, 8.2, 1.6, -24, 2.0);
  minaret(scene, far, -13.2, -21, 8.2, 0.2);
  minaret(scene, far, -6.4, -22, 9.4, 0.22);
  minaret(scene, far, 0.4, -24, 7.4, 0.2);
  minaret(scene, far, 6.2, -22, 8.8, 0.22);
  minaret(scene, far, 12.2, -23, 7.0, 0.18);

  // foreground: ornate stone arch framing the skyline (the mihrab of light)
  const arch = archFrame(stone, 7.6, 8.4, 0.62, 1.3);
  arch.position.set(0, 0, 1.2);
  scene.add(arch);
  const archTrim = archFrame(gold, 7.7, 8.5, 0.09, 0.1);
  archTrim.position.set(0, 0, 2.52);
  scene.add(archTrim);
  addBox(scene, stoneDark, 9.6, 0.55, 1.5, 0, 8.95, 1.95);
  addBox(scene, gold, 9.7, 0.07, 0.06, 0, 8.95, 2.72);
  for (let i = -7; i <= 7; i += 1) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.04), i % 2 === 0 ? gold : stoneDark);
    d.position.set(i * 0.62, 8.95, 2.74);
    d.rotation.z = Math.PI / 4;
    scene.add(d);
  }

  // two hanging lanterns in the arch corners, still warm from before dawn
  lantern(scene, -2.5, 5.4, 1.7, 0.9, 0xffb45e, 0.8);
  lantern(scene, 2.5, 5.2, 1.7, 0.9, 0xffb45e, 0.8);

  // rising light rays from the right
  for (let i = 0; i < 4; i += 1) {
    const ray = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 0.7 + i * 0.2),
      new THREE.MeshBasicMaterial({
        color: 0xffd9a0,
        transparent: true,
        opacity: 0.024 + i * 0.006,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ray.position.set(3.4, 4.6 - i * 0.72, 0.4);
    ray.rotation.z = -0.38 - i * 0.05;
    scene.add(ray);
  }

  // low ground haze band behind the kursi
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 9),
    new THREE.MeshBasicMaterial({ color: 0x1c4a3c, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  haze.position.set(0, 1.1, -11);
  scene.add(haze);

  // the kursi: a low crossed-leg wooden stand on the prayer floor
  const stand = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 1.5), wood);
  board.position.set(0, 0.42, 0);
  stand.add(board);
  const boardLip = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.07, 0.12), std(0x9a7430, { metalness: 0.9, roughness: 0.4 }));
  boardLip.position.set(0, 0.43, 0.76);
  stand.add(boardLip);
  for (const sx of [-1, 1]) {
    const legA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 2.1), woodDark);
    legA.position.set(sx * 1.5, 0.06, 0);
    legA.rotation.x = sx * 0.62;
    stand.add(legA);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 2.3), wood);
    foot.position.set(sx * 1.5, 0.05, 0);
    stand.add(foot);
  }
  stand.position.set(0, 1.15, 2.3);
  stand.rotation.x = 0.26;
  scene.add(stand);

  // open mushaf: two gently angled page blocks with gold illumination strips
  const mushaf = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.06, 2.15), std(0x6e1f2b, { roughness: 0.7 }));
  cover.position.set(0, 0.03, 0);
  mushaf.add(cover);
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 1.95), paper);
  pageL.position.set(-0.82, 0.1, 0);
  pageL.rotation.z = 0.11;
  mushaf.add(pageL);
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 1.95), paperEdge);
  pageR.position.set(0.82, 0.1, 0);
  pageR.rotation.z = -0.11;
  mushaf.add(pageR);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 1.98), gold);
  spine.position.set(0, 0.07, 0);
  mushaf.add(spine);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.02, 0.07), gold);
      strip.position.set(sx * 0.82, 0.16, sz * 0.82);
      strip.rotation.z = sx * -0.11;
      mushaf.add(strip);
    }
  }
  mushaf.position.set(0, 1.7, 2.26);
  mushaf.rotation.x = 0.56;
  mushaf.scale.setScalar(1.22);
  scene.add(mushaf);

  // light
  scene.add(new THREE.AmbientLight(0x2a4438, 0.65));
  const warm = new THREE.PointLight(0xffc27a, 24, 22, 2);
  warm.position.set(-1.2, 4.6, 5.6);
  scene.add(warm);
  const key = new THREE.SpotLight(0xffe2ae, 22, 40, 0.7, 0.6, 1.5);
  key.position.set(3.4, 8.6, 5.2);
  key.target.position.set(0, 1.2, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  scene.add(key.target);

  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 240);
  camera.position.set(0, 5.2, 14.2);
  camera.lookAt(0, 3.9, -3);
  return { camera, bloom: 0.42 };
}

function buildFamilyCamp(scene) {
  // A quiet desert-camp night: canvas tent warmed by a campfire, a lantern on
  // a pole, dunes rolling under a star field. The gathering place of the
  // companions — suggested by light, never by figures.
  gradientSky(scene, 0x04121f, 0x0e3a30, 0.16, 30);
  scene.fog = new THREE.FogExp2(0x0a2a22, 0.02);
  starField(scene, 903, 620, 76);

  const sand = std(0x2a4034, { roughness: 0.96 });
  const sandDark = std(0x1a2e26, { roughness: 0.97 });
  const canvas = std(0xcfc09a, { roughness: 0.9 });
  const canvasShade = std(0xb3a281, { roughness: 0.92 });
  const wood = std(0x4a3826, { roughness: 0.85 });
  const stone = std(0x3c4a42, { roughness: 0.9 });

  // rolling dunes: two terrain layers
  const dunes = (mat, amp, seedOffset, zBase) => {
    const rand = rng(1400 + seedOffset);
    const g = new THREE.PlaneGeometry(90, 60, 60, 34);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, amp * (Math.sin(x * 0.16 + seedOffset) * 0.5 + Math.cos(z * 0.22 + x * 0.05) * 0.5 + rand() * 0.22 - 0.11));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.position.set(0, -0.4, zBase);
    scene.add(m);
    return m;
  };
  dunes(sandDark, 2.6, 0, -30);
  dunes(sand, 1.7, 3, -12);

  // the canvas tent: a four-sided pyramid of cream cloth, front edge to the fire
  const tent = new THREE.Group();
  const cloth = new THREE.Mesh(new THREE.ConeGeometry(3.1, 4.4, 4), canvas);
  cloth.position.y = 2.2;
  cloth.rotation.y = Math.PI / 4;
  tent.add(cloth);
  const doorway = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.55),
    new THREE.MeshBasicMaterial({ color: 0x140d07 }),
  );
  // front face centre: the face leans in by atan(r/h); sit on the face plane
  const faceTilt = Math.atan(3.1 / 4.4);
  const faceDist = 3.1 * Math.cos(Math.PI / 4) - 0.02;
  doorway.position.set(0, 1.5, faceDist);
  doorway.rotation.x = -faceTilt;
  tent.add(doorway);
  tent.position.set(-1.7, 0.35, -4.2);
  tent.rotation.y = 0.62;
  scene.add(tent);

  // fire circle: ring of stones + ember glow + warm light
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const s = addCyl(scene, stone, 0.16, 0.2, 0.22, Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85, 8);
    s.rotation.y = a;
  }
  const ember = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.6),
    new THREE.MeshBasicMaterial({
      map: radialTexture("rgba(255,190,110,0.95)", "rgba(255,110,40,0.4)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  ember.position.set(0, 0.8, 0);
  scene.add(ember);
  const fireLight = new THREE.PointLight(0xffa050, 26, 20, 2);
  fireLight.position.set(0, 1.0, 0);
  scene.add(fireLight);

  // lantern hanging from a slender pole on the right
  const pole = addCyl(scene, wood, 0.05, 0.06, 4.6, 2.9, 2.3, -0.4, 10);
  pole.rotation.z = 0.06;
  lantern(scene, 2.62, 3.6, -0.4, 1.05, 0xffc06a, 0.9);

  // the firelight should reach the tent cloth
  const reach = new THREE.PointLight(0xffb877, 12, 16, 2);
  reach.position.set(-0.8, 1.4, 1.6);
  scene.add(reach);

  scene.add(new THREE.AmbientLight(0x1c3a30, 0.5));
  const moonLight = new THREE.DirectionalLight(0xa9dcc9, 0.6);
  moonLight.position.set(7, 12, -6);
  scene.add(moonLight);

  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 220);
  camera.position.set(0.4, 2.9, 9.4);
  camera.lookAt(-0.3, 2.0, -1.6);
  return { camera, bloom: 0.5 };
}

function buildHeavensGate(scene) {
  // «باب السماء» — a tall pointed stone arch holding two golden doors swung
  // open on a flood of warm light; stars above, rays fanning out, a lit path
  // on the floor. No text, no figures.
  gradientSky(scene, 0x050f1c, 0x123a34, 0.18, 28);
  scene.fog = new THREE.FogExp2(0x081d1a, 0.014);
  starField(scene, 512, 520, 76, 0xfff1cf);

  const stone = std(0x4e6357, { roughness: 0.84 });
  const stoneDark = std(0x33443c, { roughness: 0.88 });
  const gold = std(0xdcae4a, { metalness: 0.95, roughness: 0.26 });
  const goldDark = std(0xa67d33, { metalness: 0.9, roughness: 0.34 });
  const floorMat = std(0x263c34, { roughness: 0.9 });

  // floor + perspective path
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 4);
  scene.add(floor);
  const path = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 15),
    new THREE.MeshBasicMaterial({
      map: radialTexture("rgba(255,220,150,0.5)", "rgba(255,180,90,0.14)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, 4.5);
  scene.add(path);

  // two low stone steps leading to the threshold
  addBox(scene, stoneDark, 11.4, 0.32, 1.6, 0, 0.16, 1.4);
  addBox(scene, stone, 9.8, 0.3, 1.2, 0, 0.42, 0.7);
  addBox(scene, goldDark, 6.2, 0.05, 0.08, 0, 0.6, 0.2);

  // the glowing threshold behind the doors (light of the gate)
  const innerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 9.8),
    new THREE.MeshBasicMaterial({
      map: radialTexture("rgba(255,244,214,0.95)", "rgba(255,186,96,0.42)", 0.36),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  innerGlow.position.set(0, 4.9, -1.7);
  scene.add(innerGlow);

  // the stone arch (outer frame) with a raised gold trim band
  const arch = archFrame(stone, 10.4, 12.4, 0.9, 1.6);
  arch.position.set(0, 0, 0);
  scene.add(arch);
  const trim = archFrame(gold, 10.6, 12.6, 0.12, 0.12);
  trim.position.set(0, 0, 1.62);
  scene.add(trim);

  // two door leaves swung open toward the viewer (hinged on the jambs)
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.5, 9.6, 0.24), goldDark);
    slab.position.set(side * 1.75, 4.8, 0);
    leaf.add(slab);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.9, 9.0, 0.1), gold);
    inner.position.set(side * 1.75, 4.8, 0.17);
    leaf.add(inner);
    // panel studs (two columns of brass bosses)
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), goldDark);
        boss.position.set(side * (1.05 + c * 1.4), 1.6 + r * 2.1, 0.23);
        leaf.add(boss);
      }
    }
    leaf.position.set(side * 4.2, 0, 1.0);
    leaf.rotation.y = side * -0.92;
    scene.add(leaf);
  }

  // a lamp on either side of the gate, standing clear of the swung leaves
  lantern(scene, -6.9, 4.6, 7.4, 1.3, 0xffc06a, 0.8);
  lantern(scene, 6.9, 4.6, 7.4, 1.3, 0xffc06a, 0.8);

  // carved band along the arch top (stone + gold keystone accent)
  addBox(scene, stoneDark, 12.6, 0.5, 1.9, 0, 13.0, 0.8);
  addBox(scene, gold, 12.8, 0.08, 0.1, 0, 12.98, 1.79);

  scene.add(new THREE.AmbientLight(0x2c4a42, 0.8));
  const gateLight = new THREE.PointLight(0xffd08a, 70, 40, 2);
  gateLight.position.set(0, 5.2, -0.6);
  scene.add(gateLight);
  const key = new THREE.DirectionalLight(0xc8e6d8, 1.35);
  key.position.set(-9, 14, 22);
  scene.add(key);
  const front = new THREE.PointLight(0xffc27a, 26, 30, 2);
  front.position.set(0, 3.4, 12);
  scene.add(front);

  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 240);
  camera.position.set(0, 4.2, 27.5);
  camera.lookAt(0, 5.4, 0);
  return { camera, bloom: 0.42 };
}

const BUILDERS = {
  "hub-verse-scroll": buildVerseScroll,
  "fortress-city": buildFortressCity,
  "fortress-gate": buildFortressGate,
  "meaning-hero": buildMeaningHero,
  "access-hero-parchment": buildAccessParchment,
  "calendar-hero": buildCalendarHero,
  "family-camp": buildFamilyCamp,
  "dawn-verse": buildDawnVerse,
  "heavens-gate": buildHeavensGate,
};

window.__plateNames = Object.keys(BUILDERS);

window.__renderPlate = async (name) => {
  const builder = BUILDERS[name];
  if (!builder) throw new Error("Unknown plate " + name);

  document.body.replaceChildren();
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;left:0;top:0;width:" + W + "px;height:" + H + "px";
  document.body.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // Soft studio environment so brass and gold read as metal (not black).
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  const { camera, bloom } = builder(scene);

  const composer = new EffectComposer(renderer);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), bloom ?? 0.55, 0.72, 0.78));
  composer.addPass(new OutputPass());

  for (let i = 0; i < 4; i += 1) {
    composer.render();
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  const gl = renderer.getContext();
  return {
    name,
    webgl: !!gl,
    renderer: gl ? gl.getParameter(gl.RENDERER) : null,
  };
};
