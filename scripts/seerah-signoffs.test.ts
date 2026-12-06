import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { SEERAH_DATABASE } from "../client/src/data/seerah";
import {
  buildSeerahReviewChecklist,
  type SeerahReviewChecklistRecord,
} from "../client/src/visual-golden/services/seerah-review";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const BASELINE = buildSeerahReviewChecklist();
const EVENT_ID = SEERAH_DATABASE.events[0].id;
const PLACE_ID = SEERAH_DATABASE.places[0].id;

const VALID = {
  recordId: EVENT_ID,
  gate: "scholarly",
  reviewer: "د. فلان الفلاني",
  reviewerRole: "مراجع في السيرة والحديث",
  reviewedAt: "2026-12-07",
  decision: "approve",
};

function recordOf(
  checklist: ReturnType<typeof buildSeerahReviewChecklist>,
  recordType: string,
  recordId: string,
): SeerahReviewChecklistRecord {
  const record = checklist.records.find(
    (candidate) => candidate.recordType === recordType && candidate.recordId === recordId,
  );
  assert.ok(record, `missing record ${recordType}:${recordId}`);
  return record!;
}

function itemsOf(record: SeerahReviewChecklistRecord) {
  return {
    scholarly: record.checklist.find((item) => item.key === "human-scholarly-review"),
    edition: record.checklist.find((item) => item.key === "edition-review"),
  };
}

test("an empty sign-off store is a no-op (identical to today's checklist)", () => {
  const shipped = JSON.parse(read("artifacts/seerah/review-signoffs.json")) as { signoffs: unknown[] };
  assert.deepEqual(shipped.signoffs, [], "the shipped store must be empty");

  const empty = buildSeerahReviewChecklist({ version: "1", signoffs: [] });
  assert.deepEqual(empty.summary, BASELINE.summary);
  assert.equal(empty.summary.humanReview.signed, 0);
  assert.equal(empty.summary.humanReview.pending, 206);
  assert.deepEqual(empty.records, BASELINE.records);
  assert.deepEqual(buildSeerahReviewChecklist(shipped).records, BASELINE.records);
  assert.deepEqual(buildSeerahReviewChecklist(null).records, BASELINE.records);
});

test("malformed sign-off rows are ignored (fail-closed)", () => {
  const cases: Array<unknown> = [
    { ...VALID, reviewer: "" },
    { ...VALID, reviewerRole: "" },
    { ...VALID, reviewedAt: "" },
    { ...VALID, reviewedAt: "not-a-date" },
    { ...VALID, decision: "maybe" },
    { ...VALID, gate: "coverage" },
    { ...VALID, recordId: "" },
    { ...VALID, recordId: "unknown-record-id" },
    "not-an-object",
    null,
  ];
  for (const row of cases) {
    const built = buildSeerahReviewChecklist({ version: "1", signoffs: [row] });
    assert.deepEqual(built.records, BASELINE.records, `row ${JSON.stringify(row)} changed the checklist`);
    assert.equal(built.summary.humanReview.signed, 0);
  }
});

test("one valid scholarly approval flips ONLY its record and moves signed to 1", () => {
  const built = buildSeerahReviewChecklist({ version: "1", signoffs: [VALID] });
  assert.equal(built.summary.humanReview.signed, 1);
  assert.equal(built.summary.humanReview.pending, 205);

  const target = recordOf(built, "event", EVENT_ID);
  assert.equal(target.humanReview.reviewer, VALID.reviewer);
  assert.equal(target.humanReview.reviewerRole, VALID.reviewerRole);
  assert.equal(target.humanReview.reviewedAt, VALID.reviewedAt);
  assert.equal(target.humanReview.decision, "approve");
  assert.equal(target.reviewStatus, "scholarly_reviewed");
  const { scholarly, edition } = itemsOf(target);
  assert.equal(scholarly?.status, "verified");
  assert.match(scholarly?.evidenceAr ?? "", /د\. فلان الفلاني/);
  assert.equal(edition?.status, "open", "edition gate must stay open independently");

  // Every other record is byte-identical to the baseline.
  for (const baselineRecord of BASELINE.records) {
    if (baselineRecord.recordType === "event" && baselineRecord.recordId === EVENT_ID) continue;
    const candidate = recordOf(built, baselineRecord.recordType, baselineRecord.recordId);
    assert.deepEqual(candidate, baselineRecord, `${baselineRecord.recordId} changed`);
  }
});

test("a reject records a decision but leaves the gate open", () => {
  const built = buildSeerahReviewChecklist({
    version: "1",
    signoffs: [{ ...VALID, decision: "reject", noteAr: "ينقص إسناد الطبعة." }],
  });
  assert.equal(built.summary.humanReview.signed, 0);
  const target = recordOf(built, "event", EVENT_ID);
  assert.equal(target.humanReview.decision, "reject");
  assert.equal(target.humanReview.reviewer, VALID.reviewer);
  assert.equal(target.reviewStatus, "pending_review");
  assert.equal(itemsOf(target).scholarly?.status, "open", "a rejection must keep the gate open");
});

test("the edition gate closes independently of the scholarly gate", () => {
  const built = buildSeerahReviewChecklist({
    version: "1",
    signoffs: [{ ...VALID, recordId: `place:${PLACE_ID}`, gate: "edition", decision: "approve_with_notes" }],
  });
  // The scholarly gate is what `signed` counts; edition alone does not move it.
  assert.equal(built.summary.humanReview.signed, 0);
  const target = recordOf(built, "place", PLACE_ID);
  assert.equal(target.reviewStatus, "edition_reviewed");
  const { scholarly, edition } = itemsOf(target);
  assert.equal(edition?.status, "verified");
  assert.equal(scholarly?.status, "open", "a scholarly gate is not closed by an edition sign-off");
});

test("both gates on one record yield the fully reviewed state and count once", () => {
  const built = buildSeerahReviewChecklist({
    version: "1",
    signoffs: [VALID, { ...VALID, gate: "edition" }],
  });
  assert.equal(built.summary.humanReview.signed, 1);
  const target = recordOf(built, "event", EVENT_ID);
  assert.equal(target.reviewStatus, "reviewed");
  assert.equal(itemsOf(target).scholarly?.status, "verified");
  assert.equal(itemsOf(target).edition?.status, "verified");
});