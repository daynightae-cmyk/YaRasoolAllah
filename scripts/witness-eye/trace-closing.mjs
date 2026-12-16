import { chromium } from "playwright";
const b = await chromium.launch({ channel:'chrome', headless:true, args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto('http://127.0.0.1:3211/seerah/world?scene=madinah-closing&diag=1', {waitUntil:'domcontentloaded', timeout:60000});
await p.waitForTimeout(150000);
const d = await p.evaluate(()=>({
  trace: window.__ambientSpawnTrace ?? null,
  entityState: window.__ambientEntityState ?? null,
  stats: window.__seerahWorldDiag?.getAmbientStats?.() ?? null,
}));
console.log(JSON.stringify(d,null,2));
await b.close();
