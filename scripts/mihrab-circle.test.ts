/**
 * B08 «حلقة العائلة والمعلّم» — page + server contract tests.
 *
 * The page must require sign-in (personal data), call the server endpoints
 * (never fabricate roles client-side), render the role panels (invitation,
 * teacher, parent, family, report, child submission, review), and keep the
 * disclosure that the app never replaces oral transmission.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ROUTE_PAGES, isKnownAppRoute } from "../shared/app-routes";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import { routeContentDeclaration, contentShape } from "../client/src/visual-golden/services/content-language";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/MihrabCirclePage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-circle.module.css");
const server = read("server/family-circle.ts");
const app = read("client/src/App.tsx");
const createApp = read("server/create-app.ts");

describe("B08 family circle route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/hifz/circle"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/hifz/circle"));
    assert.match(app, /<Route path="\/mihrab\/hifz\/circle">/);
    assert.match(app, /const VisualMihrabCirclePage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabCirclePage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/hifz/circle"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/hifz/circle");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabCirclePage.tsx"));
  });

  it("requires sign-in and calls the server endpoints", () => {
    assert.match(page, /useAuth\(\)/);
    assert.match(page, /href="\/access"/);
    for (const endpoint of ["/api/mihrab/circle", "/api/mihrab/circle/join", "/api/mihrab/circle/consent", "/api/mihrab/circle/settings", "/api/mihrab/circle/submissions", "/api/mihrab/circle/review", "/api/mihrab/circle/report"]) {
      assert.ok(page.includes(endpoint) || page.includes(endpoint.replace("/api/mihrab/circle", "/api/mihrab/circle")), `missing call to ${endpoint}`);
    }
    assert.match(page, /credentials: "same-origin"/);
  });

  it("renders the reference panels", () => {
    for (const title of ["دعوة معلم جديد", "لوحة المعلّم", "لوحة ولي الأمر", "حلقة العائلة", "تقرير المعلّم", "التسميعات"]) {
      assert.ok(page.includes(title), `missing panel ${title}`);
    }
    assert.match(page, /data-circle-create/);
    assert.match(page, /data-circle-join/);
    assert.match(page, /data-circle-submit/);
    assert.match(page, /data-circle-csv/);
  });

  it("keeps the disclosure that the app never replaces oral transmission", () => {
    assert.match(page, /وليس بديلًا عن التلقي والمشافهة/);
  });

  it("mounts the server routes with bearer/cookie authentication", () => {
    assert.match(createApp, /registerFamilyCircleRoutes\(app, authenticateToken\)/);
    assert.match(server, /authenticateToken/);
    assert.match(server, /teacherStatus = "pending"/);
    assert.match(server, /childStatus = "pending"/);
    assert.match(server, /الموافقة من ولي الأمر فقط/);
    assert.match(server, /التسميع متاح للطفل بعد موافقة ولي الأمر/);
    assert.match(server, /المراجعة للمعلم بعد موافقة ولي الأمر/);
    assert.match(server, /التقرير لولي الأمر أو المعلم المعتمد فقط/);
  });

  it("stays within the typography and touch floors", () => {
    const below14 = [...css.matchAll(/font(?:-size)?:\s*([^;]+);/g)]
      .map((match) => match[1])
      .filter((value) => /\b0\.(?:[0-7]\d*)rem\b/.test(value) && !/clamp\(/.test(value));
    assert.deepEqual(below14, [], "no font-size below 0.875rem (14px) is allowed");
    assert.match(css, /min-block-size: var\(--mh-tap, 48px\)/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /@media \(max-width: 1100px\)/);
    assert.match(css, /@media \(max-width: 780px\)/);
  });
});