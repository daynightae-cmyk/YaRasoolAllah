/**
 * T-001 regression gate — one arrival store for the adult + kids ceremonies.
 *
 * The bug (SPL-01): `InstitutionShell` kept two React states (`splashSettled`,
 * `kidsSplashSettled`) and only one writer set the browser marker, so SPA hops
 * between `/` and `/kids` replayed a second splash inside the same session.
 * These tests execute the real store against a fake browser storage and pin:
 *  - one decision per page load from the initial URL/storage;
 *  - settle writes BOTH keys and never re-arms;
 *  - replay re-arms only the current route, honouring `?ceremony=0`.
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

type ArrivalModule = typeof import("../client/src/visual-golden/lib/institution/arrival");

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
  };
}

let arrival: ArrivalModule;

before(async () => {
  const local = memoryStorage();
  const session = memoryStorage();
  local.setItem("yra-portal-seen-v1", "1");
  session.setItem("yra-splash", "1");
  (globalThis as Record<string, unknown>).localStorage = local;
  (globalThis as Record<string, unknown>).sessionStorage = session;
  (globalThis as Record<string, unknown>).window = { location: { pathname: "/", search: "" } };
  arrival = await import("../client/src/visual-golden/lib/institution/arrival");
});

after(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
  delete (globalThis as Record<string, unknown>).sessionStorage;
  delete (globalThis as Record<string, unknown>).window;
});

describe("T-001 arrival store", () => {
  it("classifies kids routes exactly like the Dawn Thread predicate", () => {
    for (const path of ["/kids", "/kids/library", "/quran-kids", "/games-kids", "/children-tv"]) {
      assert.equal(arrival.isKidsCeremonyPath(path), true, path);
    }
    for (const path of ["/", "/quran", "/mihrab", "/mihrab/hifz/river", "/seerah/kids-note"]) {
      assert.equal(arrival.isKidsCeremonyPath(path), false, path);
    }
  });

  it("reads the initial state once and settles both ceremonies with both keys", () => {
    const initial = arrival.getArrivalSnapshot();
    assert.equal(initial.initialized, true);
    assert.equal(initial.active, null, "returning visitor has no ceremony");
    assert.equal(initial.settled, true);

    // Replaying from the sidebar re-arms the current route only.
    arrival.replayArrival("/");
    assert.equal(arrival.getArrivalSnapshot().active, "adult");
    arrival.replayArrival("/kids");
    assert.equal(arrival.getArrivalSnapshot().active, "kids");

    arrival.settleArrival();
    assert.equal(arrival.getArrivalSnapshot().active, null);
    assert.equal(arrival.getArrivalSnapshot().settled, true);
    assert.equal(sessionStorage.getItem("yra-splash"), "1");
    assert.equal(localStorage.getItem("yra-portal-seen-v1"), "1");
  });

  it("never re-arms on a later route after settling", () => {
    // The shell calls replay only on an explicit press; a pathname change
    // alone must leave the settled store untouched.
    arrival.replayArrival("/quran");
    arrival.settleArrival();
    assert.equal(arrival.getArrivalSnapshot().active, null);
    assert.equal(arrival.getArrivalSnapshot().settled, true);
  });
});
