/**
 * Phase 8 — journey evidence: exercises the world's own exit/transition
 * system (WorldInteraction -> navigate action -> travel URL) so the travel
 * journey is proven with the new population layer alive.
 *
 * The hop is driven through the real interaction manager: the traveller is
 * placed on an authored exit point, the interaction manager picks it up as the
 * active prompt, and `handleTouchInteraction()` returns the governed travel
 * URL that the runtime then follows. Nothing here writes the URL directly.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.WITNESS_EYE_BASE ?? "http://127.0.0.1:3210";
const OUT = "docs/evidence/witness-eye-20261216/journey";
mkdirSync(OUT, { recursive: true });

// Legs chosen so each hop uses a real authored travel edge (WorldTravel's
// WORLD_TRAVEL_ARRIVALS). desert-camp is the hub of the world.
const LEGS = [
  { from: "madinah-walk", to: "desert-camp" },
  { from: "desert-camp", to: "badr-valley" },
  { from: "desert-camp", to: "madinah-closing" },
];

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const results = [];
for (const leg of LEGS) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const rec = { leg: `${leg.from} -> ${leg.to}`, ok: false, errors };

  // The world reports "ready" only once the ambient layer has spawned. On a
  // software rasteriser that takes longer than a single poll window, so this
  // polls instead of relying on one waitForFunction timeout.
  const ready = async (timeoutMs = 150000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const state = await page.evaluate(() => {
        const d = window.__seerahWorldDiag;
        return {
          hasHandle: Boolean(d?.getHandle?.()),
          ambient: typeof d?.getAmbientState === "function" ? d.getAmbientState() : null,
        };
      });
      if (state.hasHandle && state.ambient === "ready") return;
      await page.waitForTimeout(2000);
    }
    throw new Error("world did not become ready in time");
  };

  try {
    await page.goto(`${BASE}/seerah/world?scene=${encodeURIComponent(leg.from)}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await ready();
    await page.waitForTimeout(2500);
    rec.before = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      const s = d.getAmbientStats?.();
      const handle = d.getHandle?.();
      const config = d.getSceneConfig?.() ?? null;
      const exits = config?.exits ?? [];
      return {
        scene: config?.id ?? null,
        humans: s?.humans ?? null,
        animals: (s?.camels ?? 0) + (s?.horses ?? 0) + (s?.otherAnimals ?? 0),
        exits: exits.map((e) => ({
          id: e.id,
          targetRef: e.targetRef ?? null,
          radius: e.radius,
          position: [e.position?.x ?? 0, e.position?.y ?? 0, e.position?.z ?? 0],
        })),
      };
    });
    await page.screenshot({ path: `${OUT}/${leg.from}-before.png`, timeout: 30000 });

    // Drive the real interaction system: stand on the exit point and let the
    // interaction manager resolve it as the active prompt. The first attempt
    // can land while the world is still finishing its entry settle, so it is
    // retried a few times with a short re-read of the active prompt.
    rec.transition = await page.evaluate(async (target) => {
      const d = window.__seerahWorldDiag;
      const handle = d.getHandle?.();
      const interaction = d.getInteraction?.();
      if (!handle || !interaction) return { ok: false, reason: "runtime handle or interaction manager unavailable" };
      const config = d.getSceneConfig?.() ?? null;
      const exits = config?.exits ?? [];
      const withTarget = exits.find((e) => {
        const ref = e.targetRef;
        if (!ref) return false;
        return ref.type === "scene" && String(ref.id).includes(target);
      });
      if (!withTarget) {
        return { ok: false, reason: `no authored exit targets ${target}`, available: exits.map((e) => e.targetRef) };
      }
      const THREE = d.getTHREE?.();
      const p = withTarget.position;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        handle.setPlayerPosition?.(new THREE.Vector3(p.x, p.y, p.z), 0);
        // The interaction manager resolves the nearest prompt on its own update.
        await new Promise((r) => setTimeout(r, 1500));
        const prompt = interaction.getActivePrompt?.() ?? null;
        if (prompt?.point?.id === withTarget.id) {
          const result = interaction.handleTouchInteraction?.();
          return {
            ok: true,
            attempts: attempt + 1,
            exitId: withTarget.id,
            targetRef: withTarget.targetRef ?? null,
            promptId: prompt.point.id,
            result: result ?? null,
          };
        }
      }
      return { ok: false, reason: `prompt never resolved at ${withTarget.id}`, exitId: withTarget.id };
    }, leg.to);

    // The interaction navigates the browser to the governed travel URL, so the
    // world is rebuilt from scratch on the destination scene.
    await page.waitForTimeout(6000);
    await ready(180000).catch((error) => { rec.readyError = String(error); });
    await page.waitForTimeout(2000);
    rec.after = await page.evaluate(() => {
      const d = window.__seerahWorldDiag;
      const s = d.getAmbientStats?.();
      const config = d.getSceneConfig?.() ?? null;
      return {
        scene: config?.id ?? null,
        url: location.pathname + location.search,
        humans: s?.humans ?? null,
        animals: (s?.camels ?? 0) + (s?.horses ?? 0) + (s?.otherAnimals ?? 0),
        distant: s?.distantGatheringSilhouettes ?? 0,
      };
    });
    await page.screenshot({ path: `${OUT}/${leg.from}-to-${leg.to}.png`, timeout: 30000 });
    rec.ok = Boolean(rec.transition?.ok) && rec.after?.scene === leg.to;
  } catch (e) {
    rec.error = String(e);
  }
  results.push(rec);
  console.log(`${rec.leg}: ${rec.ok ? "OK" : "FAIL"} before=${JSON.stringify(rec.before?.scene)} exitTargets=${JSON.stringify(rec.before?.exits?.map((e) => e.targetRef))} transition=${JSON.stringify(rec.transition)} after=${JSON.stringify(rec.after)} errors=${rec.errors.length}`);
  await context.close();
}
await browser.close();
writeFileSync(`${OUT}/journey-results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, results }, null, 2), "utf8");
console.log(`\nSUMMARY legs=${results.length} ok=${results.filter((r) => r.ok).length}`);
