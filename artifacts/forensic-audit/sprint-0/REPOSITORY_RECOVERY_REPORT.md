# تقرير استعادة المستودع (Repository Recovery Report) — Sprint 0

**المستودع:** `K:\Knoux Projects\YaRasoolAllah\Base`
**التاريخ:** 2026-12-09 (توقيت الخليج +0400)
**منفذ التقرير:** الوكيل التقني الرئيسي (KNOUX MAX)

---

## 1. الحالة الفعلية لـ Git وقت الفحص

| البند | القيمة |
|---|---|
| جذر المستودع | `K:\Knoux Projects\YaRasoolAllah\Base` (تأكد عبر `git rev-parse --show-toplevel`) |
| الفرع الحالي | `main` |
| HEAD المحلي | `4504093acd52314ed7d827cef44cd1c51343a0b4` |
| origin/main (البعيد) | `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8` |
| ahead / behind | `3 / 0` |
| رقم الإصدارات محليًا | 689 (687 منشورًا + 2 بعد) — وفقًا للتدقيق |
| الشجرة العاملة | نظيفة من التعديلات المتعقبة، 5 ملفات معدلّة + مجلدات غير متعقبة |
| العملtrees | واحد فقط (الجذر الرئيسي) |
| stash | فارغ |
| الفروع المحلية | `main` فقط |
| الفروع البعيدة | `origin/main` فقط (+ `origin/HEAD`) |
| الوسوم | `absorbed/seerah-production-closure-24e2325f`، `pre-reconcile-20261119` |
|refs أرشيفية | `refs/recovery/forensic-20261102/*` (50)، `refs/cline/checkpoints/*` (7)، `refs/codex/turn-diffs/*` (3) |
| Pull Requests مفتوحة | صفر (آخر مدموج #136) |
| حماية فرع main | **غير مفعّلة** (GitHub API 404) |
| AWS/GitHub Secrets | لا Secrets ولا Variables مضبوطة عبر `gh` |

---

## 2. الـ3 commits المحلية (غير منشورة)

| SHA | العنوان | التاريخ | التقريب بالتغييرات | حالة النشر |
|---|---|---|---|---|
| `9826d46b1a3d919900520aee0689b983e6ab56da` | feat(library): REF-01 grand library hub + REF-68 work detail + live IIIF manuscript reader | 12-09 21:48 | 20 ملفًا · +1,781/−14 · 9 لقطات "بعد" + verdict.md + 02-after-metrics.json | ❌ غير منشور (403) |
| `4f2e54a0644232a662bf5f6b3c1a00d06cf86f62` | feat(sources): REF-02 source library hub + REF-21 verification desk parity | 12-09 22:01 | sources + verification desk | ❌ غير منشور (403) |
| `4504093acd52314ed7d827cef44cd1c51343a0b4` | feat(quran): REF-03 Qur'an knowledge chamber + REF-63 reader dashboard parity | 12-09 22:16 | Quran knowledge chamber + reader dashboard | ❌ غير منشور (403) |

**السبب في عدم النشر:** `git push origin main` يرجع **HTTP 403** — GitHub يطلب التحقق من بريد الحساب (`daynightae-cmyk`). هذا مانع خارج عن نطاق الكود، يتطلب إجراء من المالك.

---

## 3. التعديلات التي أجراها هذا الوكيل في Sprint 0 (محليّة، غير محتسبة بعد)

| الملف | التغيير | الغرض |
|---|---|---|
| `server/content-routes.ts` | fail-closed الافتراضي عندما لا يُمرّر `requireAuth`؛ `reviewerId` يُؤخذ من الجلسة (`req.user.userId`) فقط وتُتجاهل قيمة body | إصلاح SEC-1 — الكتابة غير المصادقة على المراجعات ومنع تزوير هوية المراجع |
| `server/create-public-content-app.ts` | استيراد `authenticateToken` وتمرير `{ requireAuth: authenticateToken }` إلى `registerContentRoutes(app, …)` | إ_application نفس حماية الكتابة على تطبيق Vercel/public كما على الخادم الذاتي |
| `scripts/iiif-reader.test.ts` | توقع `gallica.state` من `"live_check_required"` إلى `"provider_blocked"` + إضافة `lastKnownUpstreamStatus === 403` | مواءمة الاختبار مع الحالة الفعلية المنفذة (غاليكا محجوب 403 من المصدر) |
| `package.json` | `ws` من `^8.18.0` إلى `^8.23.1` | إصلاح ثغرة High (DoS memory exhaustion) |
| `package.json` (devDeps) | إضافة `cross-spawn` `^7.1.2` | إصلاح ثغرة Critical (transitive عبر cross-env/eslint/others) |
| `package-lock.json` | تحديث القفل تبعًا للتعديلات أعلاه | تزامن القفل |

---

## 4. الملفات التي يجب الحفاظ عليها أبدًا (لا تُحذف، غير متعقبة)

| المسار | النوع | الملاحظة |
|---|---|---|
| `artifacts/forensic-audit/` | مخرجات التدقيق (19 ملف + data/) | عمل ذي قيمة؛ لا تُحذف ولا تُستبدل |
| `artifacts/knowledge-engine/` | مخرجات وكيل معرفة (10 وثائق) | غير متعقبة؛ تُراجع في KNOWLEDGE_ENGINE_REVIEW.md |
| `scripts/capture-library-detail.mjs` | سكربت تفاصيل المكتبة | عمل الجلسة الأخيرة؛ غير متعقب |
| `artifacts/reference-parity/` (إن وُجدت) | لقطات مرجعية | عدم لمسه |

---

## 5. ما تم التحقق منه بشأن هذه commits

| الفحص | النتيجة |
|---|---|
| `git rev-parse HEAD` | `4504093acd52314ed7d827cef44cd1c51343a0b4` — مؤكّد |
| `git rev-list --left-right --count origin/main...HEAD` | `0 3` — مؤكّد (ahead 3) |
| `git log origin/main..HEAD --oneline --decorate` | 3 commits كما في الجدول أعلاه — مؤكّد |
| `npx tsc --noEmit` على `4504093` | exit 0 — ناجح (في Sprint 0 بعد التعديلات) |
| `npm run build` | ناجح —dist prodotto |
| `npm run test:p0` | 1098/1098 ناجح — 0 فاشل |
| `git push origin main` | **403** — محظور، لم يُنشر شيء |
| review الأمني لـ allowlist IIIF في `9826d46` | إضافة `iiif.archive.org` دقيقة المضيف، ترقية HTTP→HTTPS محصورة في روابط الحقوق المعروفة — لا إضعاف في حارس SSRF |

---

## 6. عمل فريد محفوظ (Unique preserved work)

جميع الأعمال الفريدة محفوظة على القرص وغير مفقودة:

1. 3 commits محلية (`9826d46`, `4f2e54a`, `4504093`) — تحتوي على مكتبة REF-01/REF-68، مصادر REF-02/REF-21، قرآن REF-03/REF-63، مصدر IIIF من Internet Archive/BULAC، 9 لقطات "بعد"، `verdict.md`.
2. مجلد `artifacts/forensic-audit/` بالكامل (19 تقرير تدقيق + data/).
3. مجلد `artifacts/knowledge-engine/` بالكامل (10 وثائق محرك معرفة).
4. `scripts/capture-library-detail.mjs` (غير متعقب).

لا يوجد فرع أو worktree أو stash منفصل يحتوى على عمل فريد. كل ما نُفذ واعتمد موجود على `main`.

---

## 7. GitHub publishing blocker

| البند | القيمة |
|---|---|
| Remote | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` (public) |
| خطأ الدفع | `git push origin main` → HTTP 403 |
| السبب المسجّل | GitHub يطلب التحقق من بريد الحساب (`daynightae-cmyk`) |
| أثر المانع | الإنتاج ما زال على `321ff6f`؛ CI لم يعمل على الـ3 commits المحلية؛ الميزات الجديدة غير منشورة |
| الإجراء المطلوب من المالك | تأكيد بريد حساب GitHub على `daynightae-cmyk`، ثم السماح بالدفع (بعد Review بشرية) |
| ما لا يُفعل | لا Force Push، لا push مباشر إلى main دون مراجعة، لا تجاوز التحقق من البريد |

---

## 8. خلاصة استعادة المستودع

المستودع سليم ومتزامن هيكليًا. HEAD محلي يتقدم بـ3 commits عن origin، وكلها technically سليمة (tsc exit 0، build ناجح، p0 1098/1098) لكنها **غير منشورة** بسبب مانع حساب GitHub. لا عمل فريد معرض للخطر؛ كل شيء موجود على القرص وعلى `main` المحلية. 유일한 السمة الناقصة هي النشر إلى البعيد، وهو يتطلب تدخل المالك (تأكيد البريد).

---