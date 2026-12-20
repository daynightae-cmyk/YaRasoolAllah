/**
 * Kids Worlds V2 design, uniqueness, CSS scale/motion, counter honesty,
 * permanent progress ledger, and cross-session daily reward tests
 * (sections 4.5, 4.6, 4.13.1, 4.13.2, 15.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { WORLDS } from "../client/src/visual-golden/kids-worlds/core/worlds.config.ts";
import { contrast, deltaE, onAccent } from "../client/src/visual-golden/kids-worlds/core/color.ts";
import {
  MAX_EVENTS,
  MAX_UNIQ_PER_KIND,
  appendEvent,
  emptyProgress,
  localDayKey,
  sanitizeProgress,
} from "../client/src/visual-golden/kids-worlds/core/progress-core.ts";
import {
  createProgressStore,
  type StoragePort,
} from "../client/src/visual-golden/kids-worlds/core/useKidsProgress.ts";
import { awardInStore } from "../client/src/visual-golden/kids-worlds/core/rewards.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(repoRoot, "client/src/visual-golden/kids-worlds");
const rel = (file: string) => relative(repoRoot, file).replace(/\\/g, "/");

function* walk(dir: string): Generator<string> {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

class MemoryStorage implements StoragePort {
  private readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

const W = Object.values(WORLDS);

describe("kids worlds design tokens & uniqueness (4.13.1)", () => {
  it("achieves ink contrast >= 4.5 against both bgFrom and bgTo", () => {
    for (const w of W) {
      for (const bg of [w.theme.bgFrom, w.theme.bgTo]) {
        const ratio = contrast(w.theme.ink, bg);
        assert.ok(ratio >= 4.5, `${w.id} ink vs ${bg}: ${ratio.toFixed(2)}`);
      }
    }
  });

  it("achieves onAccent contrast >= 4.5 over every world accent", () => {
    for (const w of W) {
      const fg = onAccent(w.theme.accent);
      const ratio = contrast(fg, w.theme.accent);
      assert.ok(ratio >= 4.5, `${w.id} onAccent ${fg} vs ${w.theme.accent}: ${ratio.toFixed(2)}`);
    }
  });

  it("keeps accents distinct across all eight worlds (deltaE >= 25)", () => {
    for (let i = 0; i < W.length; i += 1) {
      for (let j = i + 1; j < W.length; j += 1) {
        const d = deltaE(W[i].theme.accent, W[j].theme.accent);
        assert.ok(d >= 25, `${W[i].id}~${W[j].id} deltaE=${d.toFixed(1)}`);
      }
    }
  });

  it("gives every world unique layout, material, signatureMoment and surprise", () => {
    for (const key of ["layout", "material", "signatureMoment", "surprise"] as const) {
      const unique = new Set(W.map((w) => w.identity[key]));
      assert.equal(unique.size, W.length, `duplicate identity.${key}`);
    }
    for (const w of W) {
      assert.ok(w.identity.signatureMoment.length > 12, `${w.id} signatureMoment too short`);
      assert.ok(w.identity.surprise.length > 12, `${w.id} surprise too short`);
    }
  });

  it("keeps reverent worlds calm with non-playful sound", () => {
    for (const w of W.filter((x) => x.minimumCalm)) {
      assert.ok(["nature", "voice", "silence"].includes(w.identity.sound), `${w.id} sound=${w.identity.sound}`);
    }
    assert.equal(WORLDS.seerah.minimumCalm, true);
    assert.equal(WORLDS.sounds.minimumCalm, true);
  });
});

describe("kids worlds CSS scale, motion & literal counter honesty (4.13.2 & 15.2)", () => {
  const SCALE = new Set([0, 1, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64]);

  it("uses only spacing scale px values in CSS padding/margin/gap", () => {
    for (const file of walk(ROOT)) {
      if (!/\.css$/.test(file) || /tokens\.css$/.test(file)) continue;
      const css = readFileSync(file, "utf8");
      for (const match of css.matchAll(/(?:padding|margin|gap)[a-z-]*\s*:\s*([^;}{]+)/g)) {
        for (const px of match[1].matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
          assert.ok(
            SCALE.has(Math.abs(Number(px[1]))),
            `${rel(file)}: off-scale spacing in "${match[0]}"`,
          );
        }
      }
    }
  });

  it("animates only allowed properties inside @keyframes", () => {
    const ALLOWED = /^(transform|opacity|stroke-dashoffset|filter|animation-timing-function)$/;
    for (const file of walk(ROOT)) {
      if (!/\.css$/.test(file)) continue;
      const css = readFileSync(file, "utf8");
      for (const kf of css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?\n\})/g)) {
        for (const decl of kf[1].matchAll(/([a-z-]+)\s*:/g)) {
          const prop = decl[1];
          if (prop === "from" || prop === "to") continue;
          assert.ok(ALLOWED.test(prop), `${rel(file)}: disallowed animated property "${prop}"`);
        }
      }
    }
  });

  it("avoids literal multi-digit JSX counters", () => {
    for (const file of walk(ROOT)) {
      if (!/\.tsx$/.test(file) || /\.test\./.test(file)) continue;
      const text = readFileSync(file, "utf8");
      assert.ok(!/>\s*\d{2,}\s*</.test(text), `literal numeric JSX text in ${rel(file)}`);
      assert.ok(
        !/(dates|stars|score|streak|count)\s*[:=]\s*\d{2,}\b/i.test(
          text.replace(/const (empty|REWARD_TABLE)[^\n]*\n/g, ""),
        ),
        `possible hard-coded counter in ${rel(file)}`,
      );
    }
  });
});

describe("kids worlds V2 progress ledger & cross-session daily rewards (4.5 & 4.6)", () => {
  it("preserves permanent counts and unique refs beyond MAX_EVENTS trimming", () => {
    let p = emptyProgress();
    for (let i = 0; i < MAX_EVENTS + 25; i += 1) {
      p = appendEvent(p, { t: 1_700_000_000_000 + i, world: "games", kind: "game.won", ref: `g-${i}` }, 0);
    }
    assert.equal(p.events.length, MAX_EVENTS);
    assert.equal(p.counts["game.won"], MAX_EVENTS + 25);
    assert.equal(p.uniq["game.won"].length, MAX_UNIQ_PER_KIND);
  });

  it("upgrades V1 records lacking counts/uniq by deriving them from existing events", () => {
    const upgraded = sanitizeProgress({
      v: 1,
      dates: 4,
      events: [
        { t: 1_700_000_000_000, world: "prophets", kind: "story.finished", ref: "nuh" },
        { t: 1_700_000_000_500, world: "prophets", kind: "story.finished", ref: "nuh" },
      ],
      memorized: {},
      badges: [],
      gallery: [],
    });
    assert.equal(upgraded.counts["story.finished"], 2);
    assert.deepEqual(upgraded.uniq["story.finished"], ["nuh"]);
  });

  it("awards (kind, ref) only once per local day even across a reloaded store", () => {
    const storage = new MemoryStorage();
    const day1 = new Date(2026, 11, 21, 10, 0, 0).getTime();
    const day2 = new Date(2026, 11, 22, 10, 0, 0).getTime();
    storage.setItem(`yra-kw-awarded-2026-12-01`, JSON.stringify(["old|ref"]));

    const storeA = createProgressStore(storage, () => day1);
    assert.equal(awardInStore(storeA, "games", "game.won", "order-events", day1, storage), 3);
    assert.equal(awardInStore(storeA, "games", "game.won", "order-events", day1, storage), 0);
    assert.equal(storage.getItem("yra-kw-awarded-2026-12-01"), null);

    // Reload into a brand-new store instance (simulates page reload / new tab).
    const storeB = createProgressStore(storage, () => day1 + 60_000);
    assert.equal(awardInStore(storeB, "games", "game.won", "order-events", day1 + 60_000, storage), 0);
    assert.equal(storeB.get().dates, 3);

    // Next local calendar day awards once again.
    assert.equal(awardInStore(storeB, "games", "game.won", "order-events", day2, storage), 3);
    assert.equal(storeB.get().dates, 6);
    assert.equal(storage.getItem(`yra-kw-awarded-${localDayKey(day1)}`), null);
  });

  it("falls back to memoryOnly when localStorage throws on read or write (D12)", () => {
    const broken: StoragePort = {
      getItem() {
        throw new Error("QuotaExceeded");
      },
      setItem() {
        throw new Error("QuotaExceeded");
      },
    };
    const store = createProgressStore(broken);
    assert.equal(store.isMemoryOnly(), true);
    store.record("quran", "ayah.memorized", "1:1", 3, 1_700_000_000_000);
    assert.equal(store.get().dates, 3);
  });
});
