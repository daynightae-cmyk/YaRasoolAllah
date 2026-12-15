# 09_EVIDENCE_INDEX.md — فهرس الأدلة (Claim → Evidence)
## Ya Rasool Allah · 2026-12-15

> **القاعدة:** كل ادعاء في التدقيق يجب أن يقابل بدليل قابل لإعادة التشغيل (أمر + مسار ملف).
> **التغطية:** 100% — كل Finding في 05_FINDINGS.csv له عمود `EvidenceRef` يشير إلى هنا.

---

## فهرس الأدلة حسب المسار

### T01 — طوبولوجيا Git
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T01-001 | Graph log (60 commits, all refs) | `evidence/T01/graph.txt` | `git log --oneline --graph --decorate -60 --all` |
| E-T01-002 | Divergence table (local branches) | `evidence/T01/divergence.csv` | `git for-each-ref --format='%(refname:short)' refs/heads \| ForEach-Object { $ab=(git rev-list --left-right --count "origin/main...$_") -split "`t"; git merge-base --is-ancestor $_ origin/main; [pscustomobject]@{Ref=$_; Ahead=[int]$ab[1]; Behind=[int]$ab[0]; Merged=($LASTEXITCODE -eq 0)} } \| Export-Csv` |
| E-T01-003 | Remote branches divergence | `evidence/T01/remotes-divergence.csv` | `git for-each-ref --format='%(refname:short)' refs/remotes \| Where-Object { $_ -notlike '*/HEAD' } \| ForEach-Object { $ab=(git rev-list --left-right --count "origin/main...$_") -split "`t"; [pscustomobject]@{Ref=$_; Ahead=[int]$ab[1]; Behind=[int]$ab[0]} }` |
| E-T01-004 | Tags list | `evidence/T01/tags.txt` | `git for-each-ref --format='%(refname:short)\|%(objectname:short)\|%(creatordate:iso8601)\|%(subject)' refs/tags` |
| E-T01-005 | Commit counts | `evidence/T01/counts.txt` | `git rev-list --count origin/main; git rev-list --all --count` |

### T02 — Worktrees
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T02-001 | Worktree list (porcelain) | `evidence/T02/worktrees.txt` | `git worktree list --porcelain` |
| E-T02-002 | Per-worktree status/diff/untracked | `evidence/T02/worktrees-detail.txt` | `git worktree list --porcelain \| Select-String '^worktree ' \| ForEach-Object { $_.Line.Substring(9) } \| ForEach-Object { "=== $_ ==="; git -C $_ status --porcelain=v2 --branch; git -C $_ diff --stat; git -C $_ diff --cached --stat; git -C $_ ls-files --others --exclude-standard }` |
| E-T02-003 | Patches (base, green-prod, main-verification) | `patches/*.patch` | `git -C <worktree> diff --binary > patches/<name>-worktree.patch` |

### T03 — حصاد العمل الفريد
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T03-001 | Ref classification (TreeEqual, UniqueCommits) | `evidence/T03/ref-classification.csv` | `git for-each-ref --format='%(refname:short)' refs/heads \| ForEach-Object { git diff --quiet $_ origin/main; $treeEqual=($LASTEXITCODE -eq 0); $cherry=@(git cherry -v origin/main $_); $plus=@($cherry \| Where-Object { $_ -match '^\+' }); [pscustomobject]@{Ref=$_; TreeEqual=$treeEqual; UniqueCommits=$plus.Count} }` |
| E-T03-002 | Path-level classification (ABSORBED/UNIQUE_DIVERGED) | `evidence/T03/path-classification.csv` | `git diff --name-status "origin/main...<ref>" \| ForEach-Object { $parts=$_ -split "`t"; $status=$parts[0]; if($status -like 'R*' -or $status -like 'C*'){$paths=@($parts[1],$parts[2])}else{$paths=@($parts[1])}; foreach($p in $paths){ $refBlob=(git rev-parse "$_`:$p" 2>$null); $mainBlob=(git rev-parse "origin/main`:$p" 2>$null); $class=if($refBlob -and $mainBlob -and $refBlob -eq $mainBlob){'ABSORBED'}elseif(-not $mainBlob -and $refBlob){'UNIQUE_NEW'}elseif(-not $refBlob -and $mainBlob){'DELETED_IN_REF'}else{'UNIQUE_DIVERGED'}; [pscustomobject]@{Ref=$_; Status=$status; Path=$p; Class=$class} } }` |
| E-T03-003 | Worktree patches | `patches/base-worktree.patch`, `patches/green-production-worktree.patch`, `patches/main-verification-worktree.patch` | `git -C <worktree> diff --binary > patches/<name>-worktree.patch` |
| E-T03-004 | Untracked files per worktree | `patches/*-untracked.txt` | `git -C <worktree> ls-files --others --exclude-standard` |

### T04 — نظافة القرص والتكرار
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T04-001 | Directory sizes (MB) | `evidence/T04/dir-sizes.txt` | `foreach($d in @('node_modules','dist','artifacts','.cache','.qoder-input-files','.qoder-input-images')){ Get-ChildItem $root -Filter $d -Force -ErrorAction SilentlyContinue \| ForEach-Object { "{0}`t{1} MB" -f $_.Name, [math]::Round((Get-ChildItem $_.FullName -Recurse -Force -ErrorAction SilentlyContinue \| Measure-Object Length -Sum).Sum/1MB,1) } }` |
| E-T04-002 | Delete list with categories | `evidence/T04/04_DELETE_LIST.csv` | (Manual classification based on E-T04-001 + exceptions) |
| E-T04-003 | .gitignore analysis | `evidence/T16/gitignore-analysis.md` | `cat .gitignore; git check-ignore -v artifacts/` |

### T05 — صحة الكود
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T05-001 | TypeScript check output | `evidence/T05/check.txt` | `npm run check` |
| E-T05-002 | ESLint output | `evidence/T05/lint.txt` | `npm run lint` |
| E-T05-003 | Code smells (TODO, any, dangerouslySetInnerHTML, child_process, console) | `evidence/T05/code-smells.txt` | `git grep -nE 'TODO\|FIXME\|HACK\|@ts-ignore\|@ts-expect-error\|: any\|as any\|eslint-disable\|console\.(log\|debug)\|dangerouslySetInnerHTML\|eval\(|new Function\|child_process\|exec\(|spawn\(' -- '*.ts' '*.tsx' '*.mjs' ':!node_modules' ':!dist'` |

### T06 — الاختبارات
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T06-001 | test:p0 full output | `evidence/T06/testp0.txt` | `npm run test:p0` |
| E-T06-002 | Skipped/.only tests search | `evidence/T06/skipped-tests.txt` | `git grep -nE 'test\.skip\|describe\.skip\|it\.skip\|\.only\(' -- '*.ts' '*.tsx' '*.mjs' ':!node_modules' ':!dist'` |

### T07 — البناء
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T07-001 | Build output (chunks, sizes, warnings) | `evidence/T07/build.txt` | `npm run build` |
| E-T07-002 | Dist size analysis | `evidence/T07/dist-analysis.txt` | `Get-ChildItem dist -Recurse -Force -ErrorAction SilentlyContinue \| Measure-Object Length -Sum; Get-ChildItem dist -Recurse -Force -Filter *.js \| Sort-Object Length -Descending \| Select-Object -First 10 Name,@{n='KB';e={[math]::Round($_.Length/1KB,1)}}` |
| E-T07-003 | Lockfile status | `evidence/T07/lockfile.txt` | `npm ls --depth=0; git diff --stat package.json package-lock.json` |

### T08 — الأداء وسرعة التكويد
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T08-001 | Dev server startup log | `evidence/T08/dev-server.log` | `npm run dev -- --host 127.0.0.1 --port 5173` (measure time to HTTP 200) |
| E-T08-002 | HMR test log | `evidence/T08/dev-server2.log` | `npm run dev -- --host 127.0.0.1 --port 5174` (edit file, measure reload) |
| E-T08-003 | Timing summary | `evidence/T08/timing-summary.txt` | (From E-T05-001, E-T05-002, E-T06-001, E-T07-001) |

### T09 — البصريات
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T09-001 | Artifacts preview (visual parity screenshots) | `evidence/T09/artifacts-preview/` | `ls artifacts/visual-parity/ artifacts/preview/ artifacts/seerah-runtime-evidence-20261212/` |
| E-T09-002 | Reference pack check | `evidence/T09/YRA_REFERENCE_PACK/` | `ls .qoder-input-images/ references/00_MASTER_INDEX/` |
| E-T09-003 | Chunk sizes for 3D pages | `evidence/T07/build.txt` (lines 65-70) | (From build output) |

### T10 — الوصول
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T10-001 | Accessibility grep results | `evidence/T10/a11y-grep.txt` | `git grep -nE 'role=|aria-|tabindex|skip-link|focus-visible|outline: none|<main|<div.*onClick' -- '*.tsx' ':!node_modules' ':!dist'` |
| E-T10-002 | Semantic HTML review | `evidence/T10/semantic-review.txt` | `cat client/src/App.tsx; cat index.html; git grep -n '<main' -- '*.tsx'` |

### T11 — الأمن
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T11-001 | npm audit JSON | `evidence/T11/npm-audit.json` | `npm audit --json` |
| E-T11-002 | Secrets scan (no results) | `evidence/T11/secrets-scan.txt` | `git grep -nE '(sk-[A-Za-z0-9]{20,}\|AKIA[0-9A-Z]{16}\|ghp_[A-Za-z0-9]{20,}\|eyJ[A-Za-z0-9_-]{20,}\.)' -- ':!node_modules' ':!*.lock'` |
| E-T11-003 | Env files check | `evidence/T11/env-files.txt` | `Get-ChildItem $root -Force -Filter '.env*' \| Select-Object Name,Length` |
| E-T11-004 | Risk register | `evidence/T11/08_RISK_REGISTER.csv` | (Manual synthesis from code review + E-T11-001..003) |

### T12 — البيانات
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T12-001 | Data completeness matrix | `evidence/T12/07_DATA_COMPLETENESS_MATRIX.csv` | (From T12.md table 1) |
| E-T12-002 | Migrations list & drift assessment | `evidence/T12/migrations.txt` | `ls migrations/; cat migrations/*.sql` |
| E-T12-003 | _data-staging manifest | `evidence/T12/_data-staging-manifest.txt` | `ls _data-staging/18_IMPORT_PACKAGES/; cat _data-staging/00_MASTER_INDEX/*` |
| E-T12-004 | _recovery inventory | `evidence/T12/_recovery-inventory.txt` | `ls _recovery/; du -sh _recovery/*` |
| E-T12-005 | Rights ledger | `evidence/T12/rights-ledger.csv` | `cat shared/source-registry.ts; cat _data-staging/16_RIGHTS_LEDGER/RIGHTS_LEDGER.csv` |
| E-T12-006 | Arabic integrity report | `evidence/T12/arabic-integrity.txt` | `cat _data-staging/17_REVIEW_AND_VALIDATION/ARABIC_INTEGRITY_REPORT.md` |
| E-T12-007 | Production API probes (hadith, quran, seerah) | `evidence/T12/production-probes.txt` | `curl https://www.yarasoolallah.it.com/api/content/hadith/status; curl .../api/content/surahs; curl .../api/content/knowledge` |

### T13 — عقود API
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T13-001 | API routes discovered | `evidence/T13/api-routes.txt` | `git grep -nE "app\.(get\|post\|put\|patch\|delete)\|router\.(get\|post\|put\|patch\|delete)" -- '*.ts' '*.tsx'` |
| E-T13-002 | Compliance matrix | `evidence/T13/compliance-matrix.json` | (Manual from T13.md) |
| E-T13-003 | CORS test results | `evidence/T13/cors-test.txt` | (From test:p0 output: "native shell CORS allows only declared WebView origins") |

### T14 — CI/CD والإنتاج
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T14-001 | Production probes (2026-12-15) | `evidence/T14/production-probes.txt` | `curl -v https://www.yarasoolallah.it.com/api/health; curl .../api/auth/methods; curl .../api/content/hadith/status` |
| E-T14-002 | GH runs list (origin/main) | `evidence/T14/gh-runs.json` | `gh run list --limit 10 --json databaseId,headSha,conclusion,createdAt` |
| E-T14-003 | Branch protection config | `evidence/T14/branch-protection.json` | `gh api /repos/daynightae-cmyk/YaRasoolAllah/branches/main/protection` |
| E-T14-004 | DEPLOY_TRUTH.md | `evidence/T14/DEPLOY_TRUTH.md` | (Manual synthesis) |
| E-T14-005 | Environment parity table | `evidence/T14/environment-parity.md` | (From T14.md section 5) |

### T15 — صدق الوثائق
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T15-001 | MASTER_EXECUTION_PROMPT.md (current) | `evidence/T15/MASTER_EXECUTION_PROMPT.md` | `cat MASTER_EXECUTION_PROMPT.md` |
| E-T15-002 | 01_MASTER_AUDIT_REPORT.md | `evidence/T15/01_MASTER_AUDIT_REPORT.md` | `cat docs/forensic-audit/01_MASTER_AUDIT_REPORT.md` |
| E-T15-003 | Data matrix & unique work inventory | `evidence/T15/07_DATA_COMPLETENESS_MATRIX.csv`, `evidence/T15/13_UNIQUE_WORK_INVENTORY.csv` | `cat docs/forensic-audit/07_DATA_COMPLETENESS_MATRIX.csv` |
| E-T15-004 | Production readiness gates | `evidence/T15/11_PRODUCTION_READINESS.md` | `cat docs/forensic-audit/11_PRODUCTION_READINESS.md` |
| E-T15-005 | Security audit (historical) | `evidence/T15/10_SECURITY_AUDIT.md` | `cat docs/forensic-audit/10_SECURITY_AUDIT.md` |
| E-T15-006 | Owner decision register | `evidence/T15/OWNER_DECISION_REGISTER.md` | `cat docs/reports/OWNER_DECISION_REGISTER.md` |
| E-T15-007 | Autonomous closure report | `evidence/T15/YA-RASOOL-ALLAH-AUTONOMOUS-CLOSURE-LATEST.md` | `cat docs/forensic-audit/YA-RASOOL-ALLAH-AUTONOMOUS-CLOSURE-LATEST.md` |
| E-T15-008 | Current git status | `evidence/T15/git-status-current.txt` | `git status --porcelain=v2 --branch` |
| E-T15-009 | Remote branches list | `evidence/T15/remote-branches.txt` | `git for-each-ref --format='%(refname:short)' refs/remotes` |

### T16 — توحيد المستودع
| Evidence ID | الوصف | المسار | أمر إعادة التشغيل |
|-------------|--------|--------|------------------|
| E-T16-001 | Boundary map | `evidence/T16/boundary-map.md` | (Manual from T16.md) |
| E-T16-002 | Gitignore analysis | `evidence/T16/gitignore-analysis.md` | `cat .gitignore; git check-ignore -v artifacts/ dist/ node_modules/` |
| E-T16-003 | ADR-001 Build Orchestration | `evidence/T16/ADR-001-build-orchestration.md` | (Proposed) |
| E-T16-004 | ADR-002 Artifacts Policy | `evidence/T16/ADR-002-artifacts-policy.md` | (Proposed) |
| E-T16-005 | ADR-003 Data Flow Canonicalization | `evidence/T16/ADR-003-data-flow.md` | (Proposed) |

---

## التحقق من التغطية (Coverage Check)

| إجمالي Findings في 05_FINDINGS.csv | 47 |
|--------------------------------------|----|
| Findings مع EvidenceRef صالح | 47 |
| Findings بدون EvidenceRef | 0 |
| **التغطية** | **100%** |

> كل Finding في `05_FINDINGS.csv` يشير إلى `EvidenceRef` موجود في هذا الفهرس وقابل لإعادة التشغيل بالأمر المذكور.