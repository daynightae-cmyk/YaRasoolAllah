import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { workRegistry } from "../shared/knowledge-registry";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

describe("work-sadi-tafsir honest null governed identifier", () => {
  it("keeps openitiWorkUri null (no governed OpenITI version pinned)", () => {
    const work = workRegistry.find((w) => w.workId === "work-sadi-tafsir");
    assert.ok(work, "work-sadi-tafsir must exist");
    assert.equal(work.openitiWorkUri, null);
    assert.equal(work.sourceIds.join(","), "src-library-bibliographic-registry");
    assert.equal(work.bibliographicStatus, "editorial_review_pending");
  });

  it("renders an explicit truthful null-state in the sources surface", () => {
    const page = read("client/src/pages/SourcesPage.tsx");
    assert.match(page, /work\.openitiWorkUri \?\? "لا نسخة رقمية معتمدة"/);
  });

  it("renders an explicit truthful null-state in the seerah source rail", () => {
    // The rail that ships to the reader is the live one. The previous
    // assertion pointed at a retired page that no route mounts, so it
    // locked a pattern nobody could ever see.
    const page = read("client/src/visual-golden/pages/SeerahPage.tsx");
    assert.match(page, /work\.openitiWorkUri \?\? "لا نسخة رقمية معتمدة"/);
    // The rail must actually contain a work without a pinned digital
    // version — otherwise the honest null is code that never renders.
    assert.match(page, /work-sadi-tafsir/);
    assert.match(page, /data-visual="seerah-governed-works"/);
    // The retired page must stay retired: no route may mount it again.
    assert.equal(existsSync(join(repoRoot, "client/src/pages/SeerahPage.tsx")), false);
  });
});
