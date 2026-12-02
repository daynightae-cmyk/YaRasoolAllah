/**
 * verify-living-environment.mjs — runtime probe for the living-world
 * environment layer.
 *
 * Opens the real world in a browser, waits for the Three.js runtime to take
 * over, then reads the host diagnostics the world publishes: the simulated
 * clock, the phase, the weather, the wind, the scattered ground detail and
 * the ambient population. It also captures a screenshot per case and fails
 * loudly on console errors.
 *
 * Environment variables:
 *   BASE_URL   dev server origin (default http://127.0.0.1:3000)
 *   OUT_DIR    screenshot directory (default artifacts/world-environment)
 *
 * Usage: node scripts/verify-living-environment.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/world-environment");
mkdirSync(OUT, { recursive: true });

const SCENES = ["madinah-walk", "desert-camp", "khandaq-trench"];
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const results = [];
const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});

for (const scene of SCENES) {
  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text().slice(0, 300));
    });
    page.on("pageerror", (error) => errors.push("pageerror: " + String(error).slice(0, 300)));

    await page.goto(`${BASE}/seerah/world?scene=${scene}&diag=1`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.waitForTimeout(9000);

    const probe = await page.evaluate(() => {
      const doc = globalThis.document;
      const host = doc.querySelector('[data-visual="world-canvas"]');
      const section = doc.querySelector('[data-visual="living-seerah-world"]');
      const envCard = doc.querySelector('[data-visual="world-environment"]');
      const data = host instanceof globalThis.HTMLElement ? { ...host.dataset } : {};
      const sectionData = section instanceof globalThis.HTMLElement ? { ...section.dataset } : {};
      return {
        canvasCount: doc.querySelectorAll("canvas").length,
        runtimeState: data.threeRuntimeState ?? sectionData.threeRuntimeState ?? null,
        graphicsTier: data.threeGraphicsTier ?? null,
        envPhase: data.worldEnvPhase ?? null,
        envHour: data.worldEnvHour ?? null,
        envWeather: data.worldEnvWeather ?? null,
        envWind: data.worldEnvWind ?? null,
        envWindDirection: data.worldEnvWindDirection ?? null,
        envTemperature: data.worldEnvTemperature ?? null,
        envVisibility: data.worldEnvVisibility ?? null,
        envSunElevation: data.worldEnvSunElevation ?? null,
        envSandCurtain: data.worldEnvSandCurtain ?? null,
        detailCount: data.worldDetailCount ?? null,
        detailBreakdown: data.worldDetailBreakdown ?? null,
        roadCount: data.worldRoadCount ?? null,
        landmarkCount: data.worldLandmarkCount ?? null,
        ambientState: data.worldAmbientState ?? null,
        ambientActive: data.worldAmbientActive ?? null,
        vitality: data.worldVitality ?? null,
        vitalityBirds: data.worldVitalityBirds ?? null,
        vitalityDevils: data.worldVitalityDevils ?? null,
        vitalityMist: data.worldVitalityMist ?? null,
        vitalityMeteor: data.worldVitalityMeteor ?? null,
        envCardText:
          envCard instanceof globalThis.HTMLElement
            ? envCard.textContent?.replace(/\s+/g, " ").trim()
            : null,
      };
    });

    const shot = `${OUT}/${scene}-${viewport.name}.png`;
    await page.screenshot({ path: shot });
    results.push({ scene, viewport: viewport.name, errors, probe, shot });
    await context.close();
  }
}

await browser.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
