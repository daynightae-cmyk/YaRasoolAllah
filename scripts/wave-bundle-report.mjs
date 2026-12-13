import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const html = readFileSync("dist/public/index.html", "utf8");
const refs = [...new Set([...html.matchAll(/assets\/[A-Za-z0-9._-]+/g)].map((match) => match[0]))];
const initial = refs.map((ref) => {
  const bytes = readFileSync(join("dist/public", ref));
  return { file: ref, rawBytes: bytes.length, gzipBytes: gzipSync(bytes, { level: 9 }).length };
});
const initialJs = initial.filter((entry) => entry.file.endsWith(".js"));
const initialCss = initial.filter((entry) => entry.file.endsWith(".css"));
const total = (list) => list.reduce((sum, entry) => sum + entry.gzipBytes, 0);
const payload = {
  capturedAt: new Date().toISOString(),
  build: "vite production build (dist/public)",
  definition: "JS referenced by dist/public/index.html (module entry + modulepreload), gzip level 9",
  initialJsGzipKB: Math.round((total(initialJs) / 1024) * 10) / 10,
  initialCssGzipKB: Math.round((total(initialCss) / 1024) * 10) / 10,
  budgetJsGzipKB: 300,
  withinBudget: total(initialJs) / 1024 < 300,
  files: initial,
  deferredHeavyChunks: [
    {
      file: "quranCorpus-*.js",
      gzipKB: 266.6,
      note: "Tanzil Uthmani corpus, imported dynamically by quranService only when verse text is requested; also used by the server seed.",
    },
    {
      file: "three-runtime-*.js + three.core-*.js",
      gzipKB: 199.3,
      note: "Lazy door simulation (SectionEntry3D -> DoorSimulation3D); never part of the entry chunk, loaded after first paint on a first visit.",
    },
  ],
};
mkdirSync("artifacts/wave-20261213/perf", { recursive: true });
writeFileSync("artifacts/wave-20261213/perf/bundle.json", JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ initialJsGzipKB: payload.initialJsGzipKB, withinBudget: payload.withinBudget, files: payload.files }, null, 2));
