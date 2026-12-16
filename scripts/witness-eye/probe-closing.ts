import { WORLD_SCENES } from "../../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import { createScenePopulationDefinitions, getPopulationProfile } from "../../client/src/visual-golden/components/seerah/world/population/PopulationRegistry";

const scene = WORLD_SCENES.find((s) => s.id === "madinah-closing")!;
const profile = getPopulationProfile("madinah-closing")!;
for (const tier of ["desktop-high", "balanced", "mobile-low"] as const) {
  const defs = createScenePopulationDefinitions(scene, tier);
  const active = profile.tiers[tier].activeRadiusMeters;
  console.log(`\n${tier}: defs=${defs.length} activeRadius=${active} minBgRadius=${profile.backgroundMinRadius}`);
  for (const d of defs.filter((x) => x.kind === "human")) {
    const distCentre = Math.hypot(d.position[0], d.position[1]);
    const distEntry = Math.hypot(d.position[0] - scene.entryPosition.x, d.position[1] - scene.entryPosition.z);
    console.log(
      `   ${d.role.padEnd(15)} pos=${d.position.map((v) => v.toFixed(1)).join(",").padEnd(16)} centre=${distCentre.toFixed(1)} entry=${distEntry.toFixed(1)}` +
      ` centreOK=${distCentre >= profile.backgroundMinRadius!} entryOK=${distEntry <= active}`,
    );
  }
}
