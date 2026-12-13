# 03 — REPOSITORY FORENSICS
## تدقيق Git والعمل الفريد

**التاريخ:** 2026-12-11
**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**الريموت:** `https://github.com/daynightae-cmyk/YaRasoolAllah.git`

---

## 1. الحالة الحالية

| العنصر | القيمة |
|---|---|
| الفرع | `main` |
| HEAD | `6654aa3b972933a1479f4528b939a9595525b297` |
| origin/main | نفس الـSHA (Verified) |
| upstream | `origin/main` |
| tracked changes | لا شيء |
| untracked | 8 مجموعات (أدلة/مدخلات/حزمة التدقيق) |
| stashes | 0 |
| worktrees | `Base` (main) فقط — أُزيل worktree المؤقت بعد التأكد من الدفع |
| branches محلية | `main`, `recovery/visual-noscroll-20261211` |
| branches بعيدة | `main`, `fix/google-oauth-default-redirect`, `fix/vercel-api-entry-extension` |
| PRs مفتوحة | 0 |

### untracked (محمي، لا يُحذف)

| المسار | الحجم/العدد | التصنيف |
|---|---|---|
| `.qoder-input-files/` | 2 ملف · 2.43MB | أدلة محادثة/برومبت |
| `.qoder-input-images/` | 1 ملف · 3.87MB | صورة YRA 08 (توجيه المالك) |
| `artifacts/preview/` | 105.96MB · 90 ملفًا | لقطات before/after + تقارير |
| `artifacts/visual-parity-main-20261211/` | تقرير JSON | قياس parity |
| `references/` | 0.14MB | جرد 223 أصلًا / 129 SHA |
| `knoux-vision/` | SKILL.md + reference.md | تعليمات رؤية |
| `SCORECARD-living-k-20261210-clean.md` | ملف واحد | مشروع آخر (KNOUX STORE) — لا يُلتزم هنا |
| `docs/forensic-audit/` | هذه الحزمة | تدقيق جديد |

## 2. الفروع البعيدة — فحص المحتوى لا العمر

| الفرع | HEAD | الحالة | الدليل |
|---|---|---|---|
| `fix/google-oauth-default-redirect` | `5b84378c` | **patch-equivalent** | `git cherry main 5b84378c` → `-`؛ PR #139 دُمج كـ`9e9f42d4` |
| `fix/vercel-api-entry-extension` | `74d35743` | **patch-equivalent** | `git cherry main 74d35743` → `-`؛ PR #138 دُمج كـ`8418b0db` |

لا يوجد عمل فريد غير محسوب في هذين الفرعين. لا يُحذفان (تاريخ/حماية)، لكنهما
لا يحتاجان دمجًا.

## 3. الفرع المحفوظ `recovery/visual-noscroll-20261211`

- **الأساس:** `d70f379c` — 17 ملفًا، +2,161/−1,586.
  - home one-viewport knowledge gateway
  - kids portal + after screenshots
  - sources/library no-scroll composition
  - shell nav adjustments
- **الإصلاح:** `fd29baf8` — ملفان:
  - `SourcesPage.module.css`: شرط 1100px بالصيغة الدقيقة + searchDeck static
  - `sources-vault-composition.test.ts`: عقد action-rail على deep panels
- **البوابات:** 9/9 focused · 1,166/1,166 p0 · check/build/lint PASS.
- **الحالة:** مدفوع إلى origin، **غير مدموج**.
- **سبب الإيقاف:** اعتماد بصري للمالك؛ home لا يطابق golden 01؛ kids يجب أن
  يتحول إلى YRA 08 وفق D-08.

## 4. الـrefs المحفوظة (65)

| العائلة | العدد التقريبي | الغرض |
|---|---|---|
| `refs/review/pr-25/53/67/83/135` | 5 | رؤوس PRs تاريخية |
| `refs/recovery/forensic-20261102/*` | متعدد | لقطات جنائية |
| `refs/cline/checkpoints/*` | 7 | checkpoints الوكيل |
| `refs/codex/turn-diffs/*` | متعدد | turn diffs |

**الحكم:** تاريخ محفوظ. لا يُحذف، ولا يُعامَل كعمل مفتوح. أي تنظيف يحتاج
قرار مالك منفصلًا.

## 5. مصير PRs التاريخية

| PR | الحالة | الحكم |
|---|---|---|
| #25 (`a19a5490`) | CLOSED غير مدموج | معظمه دخل main؛ بقايا فريدة في `_recovery/PR-25-base44-20261210` (CSS ambient + scroll progress) |
| #53 | مغلق/متجاوز | لا دمج؛ استُبدل بعمل QuranEnc الأحدث |
| #67 | بيانات OpenITI | 31.5MB metadata محفوظة؛ **محجوبة حقوقيًا** (CC BY-NC-SA) |
| #83 | مغلق/متجاوز | لا دمج |
| #135 | CLOSED | رأسه ancestor لـmain؛ لا محتوى غير مدموج |

## 6. الكوميتات التاريخية

`9826d46`, `4f2e54a`, `4504093` — كلها ancestors لـHEAD
(`git merge-base --is-ancestor` = true). لا حاجة لإعادة دمج.

## 7. العمل الفريد خارج Git

| المسار | العدد/الحجم | التصنيف |
|---|---|---|
| `_recovery/` | 27 ملفًا · 63,681,552B | PR diffs، بروفينانس، تقارير إغلاق، تقرير persistence PASS |
| `_data-staging/` | 346 ملفًا · 113,087,158B | Quran/tafsir/hadith/seerah/library/manuscripts/audio/children/media + 341 SHA متحقق |
| `_world-experience-staging/` | 61 ملفًا · 41,546,420B | GLB/world batches |
| `YRA_INTERNAL_NVIDIA_EVAL/` | 128 ملفًا · 2,693,669B | تقييم بصري داخلي |
| `YRA_ULTIMATE_MULTIPLATFORM_PACK/` | 52 ملفًا · 75,781,913B | حزمة مراجع المالك |
| `K:\New Folder\` | 116 ملفًا / 67 فريدًا | أرشيف مراجع إضافي |

## 8. هل يوجد عمل فريد غير محسوب؟

| السؤال | الجواب |
|---|---|
| فروع محلية غير مدموجة؟ | لا، عدا فرع الـWIP المحفوظ والمدفوع |
| فروع بعيدة غير مدموجة؟ | لا؛ الاثنان patch-equivalent |
| stashes؟ | لا |
| detached commits؟ | لا يعرف شيء خارج refs المحفوظة |
| PRs مفتوحة؟ | لا |
| ملفات untracked فريدة؟ | نعم — محفوظة كما هي، وليست ملكًا للمستودع بعد |
| worktrees عالقة؟ | لا — أُزيل `D:\Temp\opencode\yra\wt-recovery` بعد التحقق من نظافته وتطابق HEAD مع origin |

**النتيجة:** لا يوجد «عمل ضائع». يوجد عمل محفوظ/محجوب بأسباب بصرية أو حقوقية
أو مالكية، وهو موثق في `13_UNIQUE_WORK_INVENTORY.csv`.

## 9. قواعد عدم التدمير المطبقة

- لم يُنفّذ `reset --hard`, `clean`, `gc`, `prune`, `push --force`,
  `stash drop`, أو حذف فرع/ref/worktree قبل التوثيق.
- العمل غير المتتبع لم يُنقل إلى commit بلا إذن.
- لا تعديل على أسرار أو إعدادات Vercel/GitHub خارج المطلوب.
- العمل المؤقت الوحيد الذي أُزيل: `D:\Temp\opencode\yra\wt-recovery`
  (worktree تقني؛ كان نظيفًا، وHEAD = origin/recovery/visual-noscroll-20261211
  = `fd29baf8`؛ الفرع نفسه باقٍ ومدفوع).
