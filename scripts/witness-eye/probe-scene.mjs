import { chromium } from "playwright";
const scene = process.argv[2] ?? "desert-camp";
const b = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader","--use-angle=swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
p.on("console", m => logs.push(m.type()+": "+m.text().slice(0,300)));
p.on("pageerror", e => logs.push("pageerror: "+String(e).slice(0,400)));
p.on("requestfailed", r => logs.push("reqfail: "+r.url().slice(-90)+" :: "+r.failure()?.errorText));
await p.goto(`http://127.0.0.1:3210/seerah/world?scene=${scene}&diag=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
await p.waitForTimeout(15000);
const st = await p.evaluate(() => {
  const d = window.__seerahWorldDiag;
  const host = document.querySelector("[data-scene]");
  return {
    hasDiag: Boolean(d),
    hasHandle: Boolean(d?.getHandle?.()),
    ambientState: typeof d?.getAmbientState === "function" ? d.getAmbientState() : "n/a",
    scene: host?.dataset?.scene ?? null,
    ambientDataset: host?.dataset?.worldAmbientState ?? null,
    bodyStart: (document.body.innerText || "").slice(0, 200),
  };
});
console.log(JSON.stringify(st, null, 1));
console.log("--- logs ---\n" + logs.slice(-30).join("\n"));
await b.close();
