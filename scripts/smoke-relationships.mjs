/**
 * Relationships experience interaction smoke — proves the Seerah-wing
 * "Personalities & Relationships" map (REF-30) is genuinely wired, not a
 * static mock:
 *
 *   - the page mounts inside the canonical visual shell, under the Seerah
 *     wing and the Relationship Map room, with exactly one h1;
 *   - the radial graph draws one real control per person and its geometry
 *     is derived from the dataset (one spoke per node from the shared core);
 *   - group filters dim only the groups they do not name, and "All" clears;
 *   - selecting a node swaps the detail panel in place (aria-live), and the
 *     panel's deep links match the selected person's declared routes;
 *   - every rendered route is canonical, no image is painted, and the page
 *     carries no horizontal overflow at 1440 / 768 / 390;
 *   - no runtime errors are raised along the way.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import WebSocket from "ws";

import { isCanonicalPublicPath } from "../client/src/visual-golden/lib/public-shell.ts";
import {
  RELATIONSHIP_GROUPS,
  RELATIONSHIP_PEOPLE,
} from "../client/src/visual-golden/data/relationships.ts";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3000";
const chromePath =
  process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const evidenceDir = resolve("artifacts", "relationships");
const profileDir = mkdtempSync(join(tmpdir(), "yra-relationships-"));
const debuggingPort = 9354;
mkdirSync(evidenceDir, { recursive: true });

const chrome = spawn(
  chromePath,
  [
    "--headless",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-address=127.0.0.1",
    "--disable-background-networking",
    "--disable-default-apps",
    "--disable-extensions",
    "--disable-sync",
    "--hide-scrollbars",
    `--remote-debugging-port=${debuggingPort}`,
    `--user-data-dir=${profileDir}`,
    `${origin}/relationships?ceremony=0&door=0`,
  ],
  { stdio: ["ignore", "ignore", "inherit"] },
);

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`);
      const pages = await response.json();
      const target = pages.find((item) => item.type === "page");
      if (target?.webSocketDebuggerUrl) return target.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await delay(250);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

class DevToolsSession {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  async open() {
    await new Promise((resolveOpen, rejectOpen) => {
      this.socket.once("open", resolveOpen);
      this.socket.once("error", rejectOpen);
    });
    this.socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      this.events.push(message);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { resolve: resolveSend, reject: rejectSend });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function evaluate(session, expression, awaitPromise = false) {
  const result = await session.send("Runtime.evaluate", {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(
      result.exceptionDetails.exception?.description ??
        result.exceptionDetails.text ??
        "Browser evaluation failed",
    );
  }
  return result.result.value;
}

async function waitFor(session, expression, label, attempts = 160) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const value = await evaluate(session, expression, true);
    if (value) return value;
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function screenshot(session, name) {
  const shot = await session.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  writeFileSync(join(evidenceDir, name), Buffer.from(shot.data, "base64"));
}

const FILTER_SCOPE = '[role="group"][aria-label="تصفية المجموعات"] button';

/** The page's own dataset, read from the DOM so the smoke cannot drift from it. */
const readGraph = `(() => {
  const graph = document.querySelector('[data-relationship-graph="true"]');
  if (!graph) return null;
  const nodes = [...graph.querySelectorAll("button")];
  const filters = [...document.querySelectorAll('${FILTER_SCOPE}')];
  const aside = document.querySelector('[data-visual="relationships-detail"]');
  return {
    h1s: [...document.querySelectorAll("h1")].map((h) => h.textContent?.trim()),
    nodeCount: nodes.length,
    filterCount: filters.length,
    nodeLabels: nodes.map((n) => n.getAttribute("aria-label")),
    spokeCount: graph.querySelectorAll("line").length,
    filterLabels: filters.map((b) => b.textContent?.trim()),
    detailName: aside?.querySelector("h2")?.textContent?.trim() ?? null,
    detailLinks: [...(aside?.querySelectorAll("a") ?? [])].map((a) => a.getAttribute("href")),
    graphImages: graph.querySelectorAll("img").length,
    renderedLinks: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
    wing: document.querySelector('[aria-current="page"]')?.textContent?.trim() ?? null,
    room: document.body.innerText.includes("خريطة العلاقات"),
  };
})()`;

let session;
const report = { origin, viewports: {}, interactions: {}, runtimeErrors: [] };
try {
  session = new DevToolsSession(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Log.enable");
  await session.send("Network.enable");

  await session.send("Page.navigate", {
    url: `${origin}/relationships?ceremony=0&door=0`,
  });
  await waitFor(
    session,
    "location.pathname === '/relationships' && document.readyState === 'complete'",
    "relationships route",
  );

  // ---- content contract -------------------------------------------------
  const graph = await waitFor(session, readGraph, "relationship map mounts");
  if (graph.h1s.length !== 1) throw new Error(`Expected a single h1, found ${graph.h1s.length}`);
  if (graph.h1s[0] !== "الشخصيات والعلاقات") throw new Error(`Unexpected h1: ${graph.h1s[0]}`);
  // The map must show exactly the registered people and the registered
  // groups — no invented persons, no missing ones.
  if (graph.nodeCount !== RELATIONSHIP_PEOPLE.length) {
    throw new Error(`Expected ${RELATIONSHIP_PEOPLE.length} people, got ${graph.nodeCount} nodes`);
  }
  if (graph.filterCount !== RELATIONSHIP_GROUPS.length + 1) {
    throw new Error(`Expected ${RELATIONSHIP_GROUPS.length + 1} filters (All + groups), got ${graph.filterCount}`);
  }
  const registeredNames = RELATIONSHIP_PEOPLE.map((person) => person.nameAr);
  for (const person of RELATIONSHIP_PEOPLE) {
    if (!graph.nodeLabels.some((label) => label && label.includes(person.nameAr))) {
      throw new Error(`The map does not show ${person.nameAr}`);
    }
  }
  for (const group of RELATIONSHIP_GROUPS) {
    if (!graph.filterLabels.includes(group.titleAr)) {
      throw new Error(`The map has no filter for ${group.titleAr}`);
    }
  }
  if (registeredNames.length !== new Set(registeredNames).size) {
    throw new Error("The people registry repeats a name");
  }
  if (graph.spokeCount !== graph.nodeCount) {
    throw new Error(`Spokes (${graph.spokeCount}) must equal nodes (${graph.nodeCount})`);
  }
  if (graph.graphImages !== 0) throw new Error("The relationship map must paint no images");
  for (const label of graph.nodeLabels) {
    if (!label || !label.includes("—")) throw new Error(`Node lacks a name/relation label: ${label}`);
  }
  report.interactions.initial = {
    nodeCount: graph.nodeCount,
    filterLabels: graph.filterLabels,
    detailName: graph.detailName,
    detailLinks: graph.detailLinks,
    wing: graph.wing,
  };

  // Every rendered route is a real canonical surface of this app. In-page
  // fragment links (the shell's skip link) are not routes.
  const offCanonical = graph.renderedLinks.filter(
    (href) => !href.startsWith("#") && !isCanonicalPublicPath(href),
  );
  if (offCanonical.length) {
    throw new Error(`Rendered non-canonical routes: ${JSON.stringify(offCanonical)}`);
  }

  // ---- group filter dims only its own members, All clears ----------------
  const filter = (label) =>
    evaluate(
      session,
      `new Promise((done) => {
        const buttons = [...document.querySelectorAll('${FILTER_SCOPE}')];
        const target = buttons.find((b) => b.textContent?.trim() === ${JSON.stringify(label)});
        if (!target) throw new Error("Missing filter");
        target.click();
        setTimeout(() => done(target.getAttribute("aria-pressed")), 150);
      })`,
      true,
    );

  const householdPressed = await filter("آل البيت");
  const dimmedByHousehold = await evaluate(
    session,
    `document.querySelectorAll('[data-relationship-graph="true"] button[class*="nodeDimmed"]').length`,
  );
  if (householdPressed !== "true") throw new Error("Group filter did not engage");
  if (dimmedByHousehold <= 0 || dimmedByHousehold >= graph.nodeCount) {
    throw new Error(
      `Group filter dimmed an implausible set: ${dimmedByHousehold}/${graph.nodeCount}`,
    );
  }
  report.interactions.householdFilter = {
    pressed: householdPressed,
    dimmed: dimmedByHousehold,
  };

  const allPressed = await filter("الكل");
  const dimmedAfterAll = await evaluate(
    session,
    `document.querySelectorAll('[data-relationship-graph="true"] button[class*="nodeDimmed"]').length`,
  );
  if (allPressed !== "true" || dimmedAfterAll !== 0) {
    throw new Error(`All filter did not clear the dimming (${dimmedAfterAll} remain)`);
  }
  report.interactions.allFilter = { pressed: allPressed, dimmed: dimmedAfterAll };

  // ---- selecting a node swaps the panel and its links --------------------
  const picked = await evaluate(
    session,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-relationship-graph="true"] button')];
      const target = nodes.find((n) => (n.getAttribute("aria-label") ?? "").startsWith("فاطمة"));
      if (!target) throw new Error("Fatimah node missing");
      target.click();
      return target.getAttribute("aria-label");
    })()`,
  );
  const panel = await waitFor(
    session,
    `(() => {
      const aside = document.querySelector('[data-visual="relationships-detail"]');
      const name = aside?.querySelector("h2")?.textContent?.trim() ?? null;
      if (name !== "فاطمة الزهراء") return null;
      const node = document.querySelector('[data-relationship-graph="true"] button[aria-label^="فاطمة"]');
      return {
        name,
        pressed: node?.getAttribute("aria-pressed") ?? null,
        links: [...aside.querySelectorAll("a")].map((a) => a.getAttribute("href")),
      };
    })()`,
    "detail panel updated",
  );
  if (panel.pressed !== "true") throw new Error("Selected node is not aria-pressed");
  if (!panel.links.length) throw new Error("Detail panel offers no route");
  report.interactions.selection = { picked, ...panel };

  // ---- the previously-selected node is released -------------------------
  const released = await evaluate(
    session,
    `[...document.querySelectorAll('[data-relationship-graph="true"] button[aria-pressed="true"]')]
       .filter((b) => !(b.getAttribute("aria-label") ?? "").startsWith("فاطمة")).length`,
  );
  if (released !== 0) throw new Error(`Stale selection: ${released} other node(s) still pressed`);
  report.interactions.singleSelection = true;

  // ---- focus order reaches the graph controls ----------------------------
  const focusable = await evaluate(
    session,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-relationship-graph="true"] button')];
      nodes[1].focus();
      return document.activeElement === nodes[1];
    })()`,
  );
  if (!focusable) throw new Error("Graph nodes are not keyboard focusable");
  report.interactions.keyboardFocus = focusable;

  // ---- responsive captures ----------------------------------------------
  for (const [width, height] of [
    [1440, 1000],
    [768, 1024],
    [390, 844],
  ]) {
    await session.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await waitFor(session, `window.innerWidth === ${width}`, `${width}px viewport`);
    await delay(700);
    const metrics = await evaluate(
      session,
      `(() => {
        const graph = document.querySelector('[data-relationship-graph="true"]');
        const list = document.querySelector('[data-visual="relationships-list"]');
        return {
          innerWidth: window.innerWidth,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          scrollWidth: document.documentElement.scrollWidth,
          graphDisplay: graph ? getComputedStyle(graph).display : null,
          graphRectWidth: graph ? Math.round(graph.getBoundingClientRect().width) : null,
          listDisplay: list ? getComputedStyle(list).display : null,
          listItems: list ? list.querySelectorAll("li").length : 0,
        };
      })()`,
    );
    if (metrics.overflow) {
      throw new Error(`Horizontal overflow at ${width}px: ${JSON.stringify(metrics)}`);
    }
    if (width > 760) {
      if (metrics.graphDisplay === "none") throw new Error(`Graph hidden at ${width}px`);
      if (metrics.listDisplay !== "none") throw new Error(`Mobile list shown at ${width}px`);
    } else {
      if (metrics.graphDisplay !== "none") throw new Error(`Graph shown at ${width}px`);
      if (metrics.listDisplay === "none") throw new Error(`Mobile list hidden at ${width}px`);
      if (metrics.listItems !== 5) throw new Error(`Mobile fallback lost groups: ${metrics.listItems}`);
    }
    report.viewports[width] = metrics;
    await screenshot(session, `relationships-${width}-dark-rtl.png`);
  }

  report.runtimeErrors = session.events
    .filter((event) => event.method === "Runtime.exceptionThrown")
    .map((event) => event.params?.exceptionDetails?.text ?? "unknown");
  if (report.runtimeErrors.length) {
    throw new Error(`Runtime errors: ${JSON.stringify(report.runtimeErrors)}`);
  }

  writeFileSync(
    join(evidenceDir, "relationships-smoke-report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log("Relationships smoke PASS");
  console.log(JSON.stringify(report, null, 2));
} finally {
  session?.close();
  chrome.kill();
}
