/**
 * Ingestion Pipeline Runner
 * Executes the full ingestion pipeline for configured sources.
 */

import { ingestionEngine } from "../server/ingestion/engine.js";
import { quranConnector } from "../server/ingestion/connectors/quran-connector.js";
import { hadithConnector } from "../server/ingestion/connectors/hadith-connector.js";
import { webContentConnector } from "../server/ingestion/connectors/web-content-connector.js";

async function main() {
  console.log("🚀 Starting YaRasoolAllah Ingestion Pipeline");
  console.log("=".repeat(50));

  // Register connectors
  ingestionEngine.registerConnector(quranConnector);
  ingestionEngine.registerConnector(hadithConnector);
  ingestionEngine.registerConnector(webContentConnector);

  // Register sources
  ingestionEngine.registerSource({
    id: quranConnector.sourceId,
    name: quranConnector.name,
    type: "web",
    url: "https://tanzil.net",
    config: { textType: "uthmani-min", version: "1.1" },
    enabled: true,
  });

  ingestionEngine.registerSource({
    id: hadithConnector.sourceId,
    name: hadithConnector.name,
    type: "web",
    url: "https://sunnah.com",
    config: { collections: ["bukhari", "muslim", "nasai", "abu-dawud", "tirmidhi", "ibn-majah"] },
    enabled: true,
  });

  ingestionEngine.registerSource({
    id: webContentConnector.sourceId,
    name: webContentConnector.name,
    type: "web",
    config: {},
    enabled: true,
  });

  console.log(`📋 Registered ${ingestionEngine.getAllSources().length} sources`);
  console.log(`🔌 Registered ${ingestionEngine.getAllSources().length} connectors`);

  // Run ingestion for each enabled source
  const sources = ingestionEngine.getAllSources().filter(s => s.enabled);

  for (const source of sources) {
    console.log(`\n📥 Processing source: ${source.name} (${source.id})`);
    console.log("-".repeat(40));

    try {
      const run = await ingestionEngine.createRun(source.id, {
        triggeredBy: "manual",
        timestamp: new Date().toISOString(),
      });

      console.log(`   Run ID: ${run.id}`);
      console.log(`   Stage: ${run.stage}`);

      const completedRun = await ingestionEngine.executeRun(run.id);

      console.log(`   ✅ Status: ${completedRun.status}`);
      console.log(`   📊 Stats:`);
      for (const [key, value] of Object.entries(completedRun.stats)) {
        console.log(`      ${key}: ${value}`);
      }

      if (completedRun.errors.length > 0) {
        console.log(`   ⚠️  Errors (${completedRun.errors.length}):`);
        for (const error of completedRun.errors.slice(0, 5)) {
          console.log(`      - ${error}`);
        }
        if (completedRun.errors.length > 5) {
          console.log(`      ... and ${completedRun.errors.length - 5} more`);
        }
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${error}`);
    }
  }

  console.log("\n" + "=".repeat(50));
  console.log("🏁 Ingestion Pipeline Complete");

  // Summary
  const allRuns = ingestionEngine.getAllRuns();
  const totalDiscovered = allRuns.reduce((sum, r) => sum + (r.stats.discovered || 0), 0);
  const totalPublished = allRuns.reduce((sum, r) => sum + (r.stats.published || 0), 0);
  const totalErrors = allRuns.reduce((sum, r) => sum + r.errors.length, 0);

  console.log(`\n📈 Summary:`);
  console.log(`   Sources processed: ${sources.length}`);
  console.log(`   Total discovered: ${totalDiscovered}`);
  console.log(`   Total published: ${totalPublished}`);
  console.log(`   Total errors: ${totalErrors}`);

  process.exit(totalErrors > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});