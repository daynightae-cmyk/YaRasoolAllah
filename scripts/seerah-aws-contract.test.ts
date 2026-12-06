import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  SEERAH_DATABASE,
  getSeerahPlace,
  getSeerahSource,
} from "../client/src/data/seerah";
import {
  AWS_EVENTS,
  AWS_HONEST_LIMITS_AR,
  AWS_PEOPLE,
  AWS_PLACES,
  AWS_SOURCES,
  KHAZRAJ_PEOPLE,
  auditSeerahAws,
} from "../client/src/visual-golden/services/seerah-aws";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import { routeContentDeclaration } from "../client/src/visual-golden/services/content-language";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

test("the tribe is selected only from governed records", () => {
  assert.ok(AWS_PEOPLE.length >= 1, "at least one recorded person must name الأوس");
  for (const person of AWS_PEOPLE) {
    assert.ok(
      SEERAH_DATABASE.people.some((record) => record.id === person.id),
      `unknown person ${person.id}`,
    );
    assert.ok(
      person.relationAr.includes("الأوس") || person.noteAr.includes("الأوس"),
      `${person.id} must name الأوس in its own recorded relation/note`,
    );
  }
  // The recorded «سيد الأوس» must be present — and it is selected from data,
  // not asserted as a new fact here.
  assert.ok(AWS_PEOPLE.some((person) => person.id === "saad-ibn-muadh"));
});

test("the brother tribe stays the recorded الخزرج, never merged with الأوس", () => {
  for (const person of KHAZRAJ_PEOPLE) {
    assert.ok(
      person.relationAr.includes("الخزرج") || person.noteAr.includes("الخزرج"),
      `${person.id} must name الخزرج in its own recorded relation/note`,
    );
  }
  assert.ok(KHAZRAJ_PEOPLE.some((person) => person.id === "saad-ibn-ubadah"));
  // No person may sit in both lists: the record keeps the two tribes distinct.
  const awsIds = new Set(AWS_PEOPLE.map((person) => person.id));
  assert.equal(
    KHAZRAJ_PEOPLE.some((person) => awsIds.has(person.id)),
    false,
    "a person cannot be recorded as both الأوس and الخزرج",
  );
});

test("every linked event carries a real, recorded tribe connection", () => {
  assert.ok(AWS_EVENTS.length >= 1);
  const tribePersonIds = new Set(
    [...AWS_PEOPLE, ...KHAZRAJ_PEOPLE].map((person) => person.id),
  );
  for (const event of AWS_EVENTS) {
    assert.ok(
      SEERAH_DATABASE.events.some((record) => record.id === event.id),
      `unknown event ${event.id}`,
    );
    const linked =
      event.summaryAr.includes("الأوس")
      || event.summaryAr.includes("الخزرج")
      || event.tags.some(
        (tag) => tag.includes("الأنصار") || tag.includes("الأوس") || tag.includes("الخزرج"),
      )
      || event.peopleIds.some((id) => tribePersonIds.has(id));
    assert.ok(linked, `${event.id} has no recorded tribe link`);
  }
  // The chronicle records that name the tribe or its leaders must be reachable.
  for (const id of ["aqabah-2", "banu-qurayzah", "saad-death"]) {
    assert.ok(
      AWS_EVENTS.some((event) => event.id === id),
      `${id} must be linked to the tribe view`,
    );
  }
});

test("sources and places resolve to governed records", () => {
  for (const source of AWS_SOURCES) {
    assert.ok(getSeerahSource(source.id), `unknown source ${source.id}`);
  }
  for (const place of AWS_PLACES) {
    assert.ok(getSeerahPlace(place.id), `unknown place ${place.id}`);
  }
});

test("the derived view audits clean (fail-closed)", () => {
  assert.deepEqual(auditSeerahAws(), []);
  assert.ok(AWS_HONEST_LIMITS_AR.length >= 2);
});

test("the page composes from the service and states its honest limits", () => {
  const page = read("client/src/visual-golden/pages/SeerahAwsPage.tsx");
  assert.match(page, /data-visual="seerah-aws"/);
  assert.match(page, /from "@\/visual-golden\/services\/seerah-aws"/);
  assert.match(page, /AWS_HONEST_LIMITS_AR\.map/);
  // The page must compose through the service, never read the authoring files
  // that hold the raw records directly.
  assert.doesNotMatch(page, /data\/seerah\/people/);
  assert.doesNotMatch(page, /data\/seerah\/events-/);
});

test("the service introduces no new facts (no record id literals)", () => {
  const service = read("client/src/visual-golden/services/seerah-aws.ts");
  // It may name the two tribes and the Ansar label, but it must not mint new
  // records: no `id: "..."` record literals anywhere.
  assert.doesNotMatch(service, /\bid:\s*["'`]/);
  // It must derive from the governed assembly point, not duplicate data.
  assert.match(service, /from "@\/data\/seerah"/);
  // The honest null is stated where the derived view is defined.
  assert.match(service, /لا تسجّل هذه القاعدة نسبًا/);
});

test("the route is registered, canonical and language-declared", () => {
  const app = read("client/src/App.tsx");
  assert.match(app, /<Route path="\/seerah\/aws">/);
  assert.match(app, /import\("@\/visual-golden\/pages\/SeerahAwsPage"\)/);
  assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/seerah/aws"));
  const declaration = routeContentDeclaration("/seerah/aws");
  assert.ok(declaration, "/seerah/aws must declare its content language");
  assert.deepEqual(declaration!.contentLanguages, ["ar"]);
});

test("the surface is reachable from the Seerah people/events and explore rail", () => {
  assert.match(
    read("client/src/visual-golden/pages/SeerahDatabasePage.tsx"),
    /href="\/seerah\/aws"/,
  );
  assert.match(
    read("client/src/visual-golden/pages/SeerahPage.tsx"),
    /href="\/seerah\/aws"/,
  );
});