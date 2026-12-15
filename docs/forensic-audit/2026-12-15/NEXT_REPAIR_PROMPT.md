# NEXT REPAIR PROMPT — Ya Rasool Allah — 2026-12-15

> **مبني من نتائج التدقيق الجنائي فقط.** كل حزمة `WP-*` تحمل `finding_ids` من `05_FINDINGS.csv` أو `registry_rows` من `03_UNIQUE_WORK_REGISTRY.csv` أو `delete_rows` من `04_DELETE_LIST.csv`. حزمة بلا مصدر = مرفوضة.

---

## 0. نقطة البداية

- **REPO_ROOT:** `K:\Knoux Projects\YaRasoolAllah\Base`
- **HEAD:** `feat/ingestion-engine-20261213` @ `687ea4fc3304bba24e7936b597fe3569ddceccb3`
- **origin/main:** `dfb2f77e5ffa12c079855984f6104d1e52d45dfc`
- **الانحراف:** **8 ahead / 46 behind** (HEAD vs origin/main)
- **أول ملف:** `client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts:1` (حذف 194 سطر في safety branch — `UW-009`, `C-001`)
- **أول أمر:** `git -C K:\Knoux Projects\YaRasoolAllah\Base bundle create D:\Temp\knox-audit\YRA\2026-12-15\pre-repair-$(date +%s).bundle --all`
- **شبكة الأمان:** `D:\Temp\knox-audit\YRA\2026-12-15\all-refs-20261215-1316.bundle` (SHA256 `7416C28408B479B00598BA818D976CB6937536D7AA1F9FE07CDC711635BFC2CC`)

---

## 1. القانون

```
bundle → دمج UNIQUE → تحقق → مسح BUILD_OUTPUT/CACHE → توحيد main → إصلاح P0→P3 → بوابات → نشر → تقرير.
ممنوع: الإصلاح قبل الدمج، الحذف قبل الإثبات، الركن في stash/backup/*.bak/TODO بلا صف.
```

---

## 2. WP-00 — شبكة الأمان

| الإجراء | الأمر | التحقق | السند |
|----------|-------|---------|-------|
| Bundle جديد قبل أي تغيير | `git -C $ROOT bundle create $SAFE/pre-repair-$(date +%s).bundle --all` | `bundle verify` exit 0 | `04_DELETE_LIST.csv` فئة BACKUP |
| Tag نقطة الاستعادة | `git -C $ROOT tag pre-repair-20261215-$(date +%H%M)` | `git tag -l pre-repair-*` | `11_NO_LOSS_CERTIFICATE.md` |
| أرشفة BACKUP items | `robocopy $ROOT/_recovery $SAFE/backup-pre-repair/_recovery /E /COPY:DAT /R:1 /W:1` | `Test-Path $SAFE/backup-pre-repair/_recovery/PR-67` | `04_DELETE_LIST.csv` rows 10-11 |
| أرشفة artifacts evidence | `robocopy $ROOT/artifacts $SAFE/backup-pre-repair/artifacts /E /COPY:DAT /R:1 /W:1` | `Test-Path $SAFE/backup-pre-repair/artifacts/visual-parity` | `04_DELETE_LIST.csv` row 3 |

**معيار القبول:** Bundle verified + tag exists + backup dirs populated.
**التراجع:** `git tag -d pre-repair-...` (لا تغيير في الكود).

---

## 3. WP-01 — دمج العمل الفريد (حسب MergeOrder من 03_UNIQUE_WORK_REGISTRY.csv)

| # | المصدر | Class | SHA | الملفات الرئيسية | تعارضات متوقعة | تحقق | MergeOrder | registry_rows |
|---|--------|-------|-----|------------------|----------------|------|------------|---------------|
| 1 | `seerah-universe-safety/20261214T031416Z-687ea4fc3304` | UNIQUE_COMMITS | e10a063d, 647482b2, 72b1399e, c461bccd | WorldSceneRegistry.ts (-194)، world-types.ts، universe-shell.ts، SeerahWorldPage.tsx | **C-001..C-004** (4 فروع تعدل نفس الملفات) | `npm run test:p0` + visual parity | 1 | UW-009..012 |
| 2 | `feat/ingestion-engine-20261213` | UNIQUE_COMMITS | نفس الـ4 commits أعلاه | نفس الملفات أعلاه | يطبق كـ patches فوق safety base | `npm run test:p0` | 1 | UW-013..016 |
| 3 | `feat/seerah-living-rebuild-20261212` | UNIQUE_COMMITS | نفس الـ4 commits | نفس الملفات | يطبق كـ patches | `npm run test:p0` | 1 | UW-017..020 |
| 4 | `fix/green-production-20261213` | UNIQUE_COMMITS | 5ba359ff, db4d9923, a386ba8b, 539994a9 | vercel.json، SeerahWorldPage.tsx، server/health.ts | **C-007, C-008** (vercel.json, routes) | `npm run test:p0` + vercel dry-run | 8 | UW-021..024 |
| 5 | `feat/liberate-sources-library-anee-20261213` | UNIQUE_COMMITS | a3b46885, 69cf4634, ee25ab69 | ingest-media-catalog.ts، promote-kids-media.ts، source-registry.ts | لا تعارضات متوقعة | `npm run validate:sources` | 6 | UW-025..027 |
| 6 | `docs/preserve-audit-reference-ledgers-20261213` | UNIQUE_COMMITS | 0d2f7dd3, d3f5dd84 | docs/forensic-audit/2026-12-13/*, docs/audits/* | لا تعارضات (ملفات جديدة) | `git diff --name-only` | 4 | UW-028..029 |
| 7 | `recovery/visual-noscroll-20261211` | UNIQUE_COMMITS | d70f379c, fd29baf8 | NoScrollProvider.tsx، KidsPage.tsx | **C-005, C-006** (overlap مع kids-yra08) | no-scroll test + a11y | 4 | UW-030..031 |
| 8 | `feat/production-parity-20261214` | UNIQUE_COMMITS | 5be5943f, 569cefde | vercel.json، server/routes.ts | **C-007, C-008** | vercel dry-run | 4 | UW-032..033 |
| 9 | `rescue/wip-one-viewport-20261211` | UNIQUE_COMMITS | d70f379c | useViewport.ts | لا تعارضات | viewport test | 2 | UW-034 |
| 10 | `recovery/kids-ref05-evidence-20261209` | UNIQUE_COMMITS | 37a696f1 | artifacts/visual-parity/kids-yra08/* | **ARCHIVED+TAG فقط** — لا دمج كود | أرشفة الأدلة | 2 | UW-035 |
| 11 | `recovery/seerah-terrain-render-base-20261130` | UNIQUE_COMMITS | 0944b5dd | TerrainTheatre3D.tsx | لا تعارضات | 3D scene load | 2 | UW-036 |
| 12 | `recovery/host-reinstall-handoff-20260926` | UNIQUE_COMMITS | e19e6ed9 | scripts/setup-host.ps1 | **REVIEW FIRST** (ancient, 591 behind) | manual review | 2 | UW-037 |
| 13 | `recovery/seerah-terrain-render-variants-20261130` | UNIQUE_COMMITS | 61ad5e79 | TerrainTheatre3D.tsx | لا تعارضات | 3D scene load | 2 | UW-038 |
| 14 | `recovery/institution-shell-checkpoint-20261213` | UNIQUE_COMMITS | 6222fbbe | institution/shell.ts | لا تعارضات | shell test | 2 | UW-039 |
| 15 | `preserve/institution-shell-amended-20261214` (remote) | UNIQUE_COMMITS | 9a0b1c2d | institution/shell.ts | لا تعارضات | shell test | 2 | UW-040 |
| 16 | `feat/kids-yra08-noscroll-20261212` | UNIQUE_COMMITS | d82e0ba0, 36686331, 51cc265b, 728f17e3, 314df380, c4a4538d, 6329ca12, 16e3d5a7 | NoScrollProvider.tsx، KidsPage.tsx، useKidsScrollLock.ts، kids-noscroll.css، ScrollLockIndicator.tsx، kidsViewport.ts، noscroll.test.ts، noscroll-design.md | **C-005, C-006** — **DEC-002: source of truth** | no-scroll test + a11y + device matrix | 16 | UW-001..008 |

**معيار القبول لكل دمج:**
- `git merge --no-ff <branch>` (أو cherry-pick للـ patches)
- `npm run check && npm run lint && npm run test:p0` (exit 0)
- Visual parity للـ Seerah/Kids pages
- لا `UNCLASSIFIED` في السجل بعد الدمج

**التراجع:** `git revert <merge-commit-sha>` لكل دمج على حدة.
**الاعتماديات:** WP-00 مكتمل. الدمج تسلسلي حسب MergeOrder (1→2→3...→16).

---

## 4. WP-02 — مسح BUILD_OUTPUT/CACHE/EMPTY (من 04_DELETE_LIST.csv)

| المسار | الحجم | الفئة | delete_rows | أمر التوليد | تحقق |
|--------|-------|--------|-------------|-------------|-------|
| `node_modules/` | 500.1 MB | CACHE | row 2 | `npm ci` | `npm ci` exit 0 + `node_modules/.package-lock.json` exists |
| `dist/` | 233.2 MB | BUILD_OUTPUT | row 3 | `npm run build` | `npm run build` exit 0 + `dist/public/index.html` exists |
| `.cache/` | 0 MB | CACHE | row 5 | Auto-regenerated by Vite/ESLint | `npm run check` exit 0 |
| `coverage/` | 0 | EVIDENCE | row 12 | `npm run test:coverage` (إذا طُلب) | N/A (غير موجود) |
| `playwright-report/` | 0 | EVIDENCE | row 13 | `npm run test:e2e` (إذا طُلب) | N/A |
| `test-results/` | 0 | EVIDENCE | row 14 | `npm run test:p0 -- --reporter=junit` | N/A |

**معيار القبول:** `npm ci && npm run build && npm run check && npm run lint && npm run test:p0` كلها exit 0 بعد الحذف.
**التراجع:** لا تراجع مطلوب (قابلة للتوليد 100%).
**الاعتماديات:** WP-01 مكتمل (الدمج قد يغير package.json/lockfile).

---

## 5. WP-R1 — إصلاح Security P0s (NVIDIA rate-limit + JWT revocation + RLS + SSRF)

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| NVIDIA Assistant rate-limit | F-T11-001, F-T13-001 | `server/routes/content-assistant.ts`، `shared/rate-limit.ts` (جديد) | إضافة `rateLimit({ windowMs: 60000, max: 20, keyGenerator: (req) => req.user?.id || req.ip })` على `POST /api/content/assistant` | `npm run test:p0` يمر + manual test: 21st request في دقيقة = 429 | `git revert <sha>` | 60m | WP-01 |
| JWT Revocation + Refresh Tokens | F-T11-002, F-T13-002 | `server/auth.ts`، `server/token-blacklist.ts` (جديد)، `migrations/0009_token_blacklist.sql` | 1) تقليل access token TTL إلى 1h، 2) إضافة refresh token (7d، rotation)، 3) جدول token_blacklist مع index على jti، 4) middleware يتحقق blacklist في كل request محمي | `npm run test:p0` يمر + integration test: token مسروق مرفوض بعد revoke | `git revert <sha>` + `db migrate down` | 90m | WP-01 |
| تفعيل RLS في Supabase | F-T11-003, F-T13-003 | `migrations/0006_rls_lockdown.sql` (مراجعة)، `supabase/config.toml` | التحقق أن RLS ممكّن على جميع الجداول، سياسات `user_id = auth.uid()` مطبقة، `REVOKE ALL` من anon/authenticated | `supabase db diff` نظيف + `npm run test:p0` يمر + manual: مستخدم A لا يرى بيانات مستخدم B | `git revert <sha>` | 60m | WP-01 |
| SSRF Validation في Ingestion | F-T11-004, F-T13-004 | `scripts/acquire/ingest-media-catalog.ts`، `shared/ssrf-guard.ts` (جديد) | دالة `validateSourceUrl(url)`: deny-list = `127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.169.254` (IMDS)، allow HTTPS فقط، timeout 10s، max redirect 3 | `npm run test:p0` يمر + unit test: URLs داخلية مرفوضة، خارجية مقبولة | `git revert <sha>` | 45m | WP-01 |

**ملاحظة:** هذه 4 P0s متشابكة — يُنصح بفرع واحد `security/p0-fixes-20261215` يجمعها كلها.

---

## 6. WP-R2 — إصلاح Data P0s (Hadith corpus + Media rights)

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| Hadith Corpus Import مع حقوق | F-T12-001, F-T12-004 | `_data-staging/18_IMPORT_PACKAGES/hadith/`، `scripts/build-hadith-corpus.mjs`، `server/routes/hadith.ts`، `client/src/services/hadith.ts` | 1) استيراد corpus كامل من fawazahmed0 (Unlicense) إلى DB عبر migration، 2) تحديث `/api/content/hadith/search` ليعيد نتائج من DB، 3) وسم `source: "fawazahmed0/hadith-api (Unlicense)"` في كل record، 4) UI badge "مصدر: public domain" | `npm run validate:sources` PASS + `/api/content/hadith/search?q=mercy` يعيد نتائج (ليس `[]`) + `fullCorpusAvailable=true` | `git revert <sha>` + `db migrate down` | 90m | WP-01, WP-R1 (RLS) |
| Media Rights Clearance | F-T12-002 | `shared/source-registry.ts`، `shared/media-asset-registry.ts`، `_data-staging/18_IMPORT_PACKAGES/3d-assets/` | 1) لكل asset في media catalog: item-level rights clearance (license, permissions)، 2) تحديث `mediaAssetRegistry` في source-registry، 3) منع serving أي asset بدون `rightsCleared: true` | `npm run validate:sources` PASS + `mediaAssetRegistry.length > 0` + كل entry له `license` و `permissions` | `git revert <sha>` | 90m | WP-01 |

---

## 7. WP-R3 — CI/CD: Vercel Deploy Verification

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| Vercel Token + Deploy origin/main | F-T14-001, F-T14-002 | GitHub Secrets (`VERCEL_TOKEN`، `VERCEL_ORG_ID`، `VERCEL_PROJECT_ID`)، `.github/workflows/deploy-production.yml` | 1) إضافة secrets في GitHub repo settings، 2) workflow ينشر `origin/main` فقط بعد CI green، 3) يتحقق deployment SHA = `origin/main` HEAD، 4) يتحقق alias `www.yarasoolallah.it.com` يشير للdeployment الجديد | `gh run watch` أخضر + `gh api /repos/.../deployments` يظهر SHA = `dfb2f77e` + `curl https://www.yarasoolallah.it.com/api/health` = 200 مع نفس السلوك | لا تراجع (إعدادات خارجية) | 45m | WP-01, WP-R1, WP-R2 |

---

## 8. WP-R4 — تحديث MASTER_EXECUTION_PROMPT Baseline

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| تصحيح baseline كاذب | F-T15-001, F-T15-002, F-T15-003 | `MASTER_EXECUTION_PROMPT.md` | استبدال أسطر 29-39 بالكامل ببيانات 01_BASELINE.md الحالية: HEAD=687ea4fc، origin/main=dfb2f77e، tree status=6 modified+153 untracked، CI على HEAD=NOT RUN، إنتاج SHA=UNVERIFIED | `diff MASTER_EXECUTION_PROMPT.md <(head -50 01_BASELINE.md)` يظهر التطابق في قسم Baseline | `git revert <sha>` | 15m | WP-00 (فوري، لا يعتمد على كود) |

---

## 9. WP-R5 — Performance: Code-split Bundles ضخمة

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| Split review-gates (10.5 MB) | F-T07-001, F-T08-004 | `client/src/routes.tsx`، `client/src/pages/ReviewGatesPage.tsx`، `vite.config.ts` | `const ReviewGates = lazy(() => import('./pages/ReviewGatesPage'))` + `manualChunks: { 'review-gates': ['src/pages/ReviewGatesPage'] }` | `npm run build` exit 0 + `review-gates` chunk < 500 KB + LCP < 2.5s (Lighthouse) | `git revert <sha>` | 60m | WP-01 |
| Lazy-load quranCorpus (1.2 MB) | F-T07-002, F-T08-004 | `client/src/services/quran.ts`، `client/src/pages/QuranPage.tsx` | `const quranCorpus = await import('./data/quran-corpus.json')` في hook عند الحاجة | `npm run build` exit 0 + `quranCorpus` chunk < 300 KB أو eliminated | `git revert <sha>` | 45m | WP-01 |
| Split three.js Runtime | F-T07-002, F-T09-001 | `vite.config.ts`، `client/src/visual-golden/components/three/` | `manualChunks: { 'three-core': ['three'], 'three-runtime': ['src/visual-golden/components/three'] }` | `three-core` ~100 KB، `three-runtime` ~200 KB، total < 500 KB | `git revert <sha>` | 60m | WP-01 |

---

## 10. WP-R6 — Accessibility Gaps

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| Skip Link + Main Landmark | F-T10-001, F-T10-002 | `client/src/App.tsx`، `index.html` | 1) `<a href="#main-content" class="skip-link">Skip to main content</a>` أول body، 2) `<main id="main-content">` يغلف محتوى الصفحة | `axe-core` 0 violations على `skip-link` + `main` landmark موجود | `git revert <sha>` | 30m | WP-01 |
| Focus Visible + Clickable Divs | F-T10-003, F-T10-004 | `client/src/components/**/*.tsx`، `client/src/visual-golden/**/*.css` | 1) استبدال `div` بـ `button` حيث مناسب + `onKeyDown`، 2) CSS: `:focus-visible { outline: 2px solid var(--focus-color); outline-offset: 2px; }` لا `outline: none` | `axe-core` 0 violations على `focus` + manual tab navigation يعمل | `git revert <sha>` | 60m | WP-01 |
| ARIA Live + Alt Text | F-T10-005, F-T10-007 | `client/src/visual-golden/components/**/*.tsx` | 1) `aria-live="polite"` على toasts/notifications، 2) `alt=""` للصور الزخرفية، `alt="وصف"` للمحتوى | `axe-core` 0 violations على `aria-live` + `img-alt` | `git revert <sha>` | 45m | WP-01 |

---

## 11. WP-R7 — Visual: no-scroll + Seerah 3D + RTL

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| No-scroll Verification | F-T09-002 | `client/src/components/kids/NoScrollProvider.tsx`، `client/src/pages/KidsPage.tsx` | اختبار على device matrix: iOS Safari، Android Chrome، Desktop Firefox/Chrome/Edge — لا تمرير في Kids page | `npm run capture:visual` يمر على جميع الأجهزة + manual test | `git revert <sha>` | 60m | WP-01 (kids-yra08 merged) |
| Seerah 3D Optimization | F-T09-001, F-T09-005 | `client/src/visual-golden/components/three/`، `public/models/` | 1) GLB compression (gltf-pipeline)، 2) LOD للمشاهد البعيدة، 3) Draw calls < 100، 4) Lazy-load scene على route enter | `npm run capture:visual` يمر + LCP < 2.5s على 3G simulation | `git revert <sha>` | 90m | WP-01, WP-R5 |
| RTL/Arabic Visual Regression | F-T09-003 | `client/src/visual-golden/pages/`، `.github/workflows/visual-regression.yml` | إضافة visual regression tests للصفحات العربية (Quran, Hadith, Seerah, Library) مع reference images | `npm run capture:visual` يمر + لا RTL regressions | `git revert <sha>` | 60m | WP-01 |

---

## 12. WP-R8 — Repo Unification: Single Data Source + Sync

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| Canonical Data Flow | F-T16-001, F-T16-002 | `scripts/sync-data-to-serving.mjs` (جديد)، `package.json` (build script)، `vite.config.ts` | 1) سكريبت: `_data-staging/18_IMPORT_PACKAGES/*` → `client/public/data/` (مع manifest SHA)، 2) إضافة `npm run sync:data` في `build` script، 3) gitignore `client/public/data/` (يصبح build output) | `npm run sync:data` ينجح + `client/public/data/hadith/index.json` SHA يطابق staging + `npm run build` exit 0 | `git revert <sha>` | 60m | WP-01, WP-02 |
| Unified Orchestrator | F-T16-003 | `justfile` أو `Makefile` أو `scripts/orchestrator.ts` (جديد) | مركزي لـ: `build`, `test`, `lint`, `sync:data`, `smoke:*`, `visual:*` | `just build` = `npm run sync:data && npm run build` + `just test` = `npm run test:p0` + `just smoke` = جميع smoke scripts | `git revert <sha>` | 45m | WP-01 |
| Gitignore Artifacts + Android Config | F-T16-004, F-T16-005 | `.gitignore` | `artifacts/` + `android/capacitor.config.json` + `client/public/data/` | `git check-ignore artifacts/ android/capacitor.config.json client/public/data/` = matched | `git revert <sha>` | 15m | WP-02 |

---

## 13. WP-R9 — Git Hygiene

| الهدف | finding_ids | الملفات | التغيير الدقيق | معيار القبول | التراجع | المدة | الاعتماديات |
|-------|-------------|---------|----------------|--------------|---------|------|-------------|
| Fast-forward main | F-T01-004 | Git refs | `git checkout main && git merge --ff-only origin/main` | `main` = `origin/main` = `dfb2f77e` | `git reset --hard HEAD@{1}` | 5m | WP-01 |
| Tag Milestones | F-T01-005 | Git tags | `git tag -a v0.1.0-pre-repair -m "Pre-repair baseline" 687ea4fc` | `git tag -l v0.1.*` يظهر | `git tag -d v0.1.0-pre-repair` | 5m | WP-00 |
| Git GC Aggressive | F-T04-002 | `.git` | `git gc --aggressive --prune=now` | `git count-objects -v` يظهر size-pack انخفض > 50% | لا تراجع (للقراءة فقط) | 10m | WP-02 |

---

## 14. البوابات (Gates) — من التدقيق، لا اختراع

| # | البوابة | الأمر | النجاح | الدليل |
|---|---------|-------|--------|--------|
| G-01 | TypeScript Check | `npm run check` | exit 0 | `evidence/T05/check.txt` |
| G-02 | ESLint | `npm run lint` | exit 0 | `evidence/T05/lint.txt` |
| G-03 | Test Suite (P0) | `npm run test:p0` | exit 0، 0 failures | `evidence/T06/testp0.txt` |
| G-04 | Build | `npm run build` | exit 0، chunks < 500 KB | `evidence/T07/build.txt` |
| G-05 | Verify Graph | `git rev-parse HEAD origin/main` | `HEAD == origin/main` | `01_BASELINE.md` |
| G-06 | Smoke Tests | `just smoke` أو `npm run test:smoke` | جميع smoke scripts exit 0 | `scripts/*.test.ts` |
| G-07 | Validate Sources | `npm run validate:sources` | exit 0 | `evidence/T12/rights-ledger.csv` |
| G-08 | Security Audit | `npm run audit:security` (custom) | NVIDIA rate-limit active، JWT revocation works، RLS enabled، SSRF blocked | manual + unit tests |
| G-09 | Visual Parity | `npm run capture:visual` | 0 regressions vs reference pack | `evidence/T09/artifacts-preview/` |
| G-10 | Accessibility | `npm run test:a11y` (axe-core) | 0 violations | `evidence/T10/semantic-review.txt` |
| G-11 | Deploy Verification | `gh api /repos/.../deployments` | SHA = origin/main HEAD، alias = www.yarasoolallah.it.com، state=READY | `evidence/T14/DEPLOY_TRUTH.md` |
| G-12 | Data Honesty | `/api/content/hadith/search` يعيد بيانات + `mediaAssetRegistry.length > 0` | API responses match claims | `evidence/T12/production-probes.txt` |

---

## 15. تعريف الإنجاز (Definition of Done) — من 06_SCORECARD.md

| المحور | الهدف | القياس |
|--------|-------|--------|
| Git Health | main = origin/main، لا UNCLASSIFIED | `git status` نظيف، `03_UNIQUE_WORK_REGISTRY.csv` صفر UNCLASSIFIED |
| Unique Work | كل UNIQUE_* مدمج أو أرشيف | `11_NO_LOSS_CERTIFICATE.md` |
| Build System | chunks < 500 KB، build < 3 min | `npm run build` output |
| Type Safety | 0 `as any` في client/server، 0 DSI، 0 child_process | `npm run check` + grep |
| Test Honesty | 1181+ tests، 0 skipped، 0 .only، 0 failures | `npm run test:p0` |
| Runtime Performance | LCP < 2.5s، CLS < 0.1، INP < 200ms | Lighthouse CI |
| Dev Loop | dev < 8s، HMR < 400ms، check < 90s، lint < 60s، test < 6m، build < 6m | manual timing |
| Visual Fidelity | no-scroll verified، Seerah 3D optimized، RTL automated | `npm run capture:visual` |
| Accessibility | axe-core 0 violations، skip link، landmarks، focus-visible | `npm run test:a11y` |
| Security | 0 P0 findings، rate-limit، revocation، RLS، SSRF guarded | custom audit |
| Data Integrity | Hadith corpus في DB، Media rights > 0، Seerah signatures documented | `npm run validate:sources` |
| API Contracts | 47 routes، CORS/Zod/errors، rate-limit distributed، revocation، RLS، SSRF | `npm run test:p0` + manual |
| CI/CD & Deploy | Deploy verified SHA = origin/main، secrets rotated، staging env | Vercel + GitHub |
| Documentation Truth | MASTER_EXECUTION_PROMPT baseline = 01_BASELINE، لا SCORECARD غريب، لا ملفات مفقودة | `diff` + audit |

**الدرجة المستهدفة:** ≥ 50/60 (من 27 حالياً) — **PASS** فقط عند تحقيق جميع البوابات G-01..G-12.

---

## 16. ممنوعات (من 08_RISK_REGISTER.csv + 07_CONFLICTS.md)

| الحظر | السند |
|--------|-------|
| لا `stash`، لا `backup/*`، لا `.bak`، لا `TODO` بلا صف في 05_FINDINGS.csv | `11_NO_LOSS_CERTIFICATE.md` |
| لا `skip` في الاختبارات بلا `finding_id` | `F-T06-002` CLOSED |
| لا `@ts-ignore`/`@ts-expect-error` كحل | `F-T05-005` CLOSED (لا توجد حالياً) |
| لا merge قبل WP-01 كامل | القانون §1 |
| لا حذف قبل WP-02 مع أمر توليد | `12_CLEANLINESS_CERTIFICATE.md` |
| لا نشر بلا G-11 (Deploy Verification) | `F-T14-001` P0 |
| لا عمل على `_recovery/PR-67` بلا حقوق (CC BY-NC-SA) | `RC-001`, `DEC-005` |
| لا `child_process`/`spawn` بلا validation + allowlist | `F-T05-003` P1 |
| لا `dangerouslySetInnerHTML` بلا sanitize | `F-T05-002` P2 |
| لا `as any` في shared/server — فقط unknown/generics | `F-T05-001` P2 |
| لا commit مباشر على main — PR + CI + review | `F-T14-006` P2 |

---

## 17. تسليم

```
REPAIR_CLOSED target=YRA status=<PASS|CONDITIONAL|FAIL>
```

- **PASS:** جميع البوابات G-01..G-12 خضراء + الدرجة ≥ 50/60.
- **CONDITIONAL:** بوابات حرجة خضراء لكن P0s غير حرجة متبقية (موثقة في تقرير الختام).
- **FAIL:** أي بوابة حرجة (G-01..G-04, G-08, G-11) حمراء.

---

## 18. فحص الجودة قبل التنفيذ (من §9.4)

- [x] كل `WP` لها مصدر (`finding_ids` أو `registry_rows` أو `delete_rows`)
- [x] كل `WP` ≤ 90 دقيقة
- [x] كل `WP` لها معيار قبول + تراجع
- [x] `WP-01` يغطي كل `UNIQUE_*` في 03_UNIQUE_WORK_REGISTRY.csv (16 مصدراً)
- [x] `WP-02` يغطي كل `BUILD_OUTPUT/CACHE/EMPTY` في 04_DELETE_LIST.csv (rows 2,3,5,12,13,14)
- [x] نقطة البداية بملف وسطر وأمر (`WorldSceneRegistry.ts:1`، `git bundle create`)
- [x] لا "لاحقاً" ولا "إن أمكن" ولا "كما رأينا" — كل شيء بمسارات وأرقام
- [x] لا سر في الملف
- [x] كل دليل بمسار كامل في `docs/forensic-audit/2026-12-15/evidence/`