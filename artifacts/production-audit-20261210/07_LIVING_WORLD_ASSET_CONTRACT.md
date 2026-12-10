# 07 — عقد دمج أصول العالم الحي (Living World Asset Contract)

**المصدر:** `K:\Knoux Projects\YaRasoolAllah\_world-experience-staging`
**الحالة:** 7 مجسمات GLB مولّدة (NVIDIA NIM TRELLIS) · **static mesh** ·
0 animations · 0 skins · 1 material/texture لكل مجسم · **لم تُدمج بعد**.
**القاعدة:** انسخ ولا تنقل. الأصل في staging يبقى محفوظًا. كل نسخة تُهشّ وتُسجّل
في Git وفي manifest.

---

## 1. الجرد الفعلي (مقيس 2026-12-10)

| # | الأصل | المصدر النسبي | Bytes | Triangles | Vertices | Anim | Skins | SHA256 (مختصر) |
|---|---|---|---:|---:|---:|---:|---:|---|
| 1 | Arabian horse | `04_HORSES_AND_EQUINES/assets/arabian_horse_generated.glb` | 1,517,240 | 8,028 | 6,059 | 0 | 0 | `d2a0c97d49c2a5ada3fa006823234c3ccb23e3f1287dba2f8f0944ec6ed991fd` |
| 2 | Horse foal | `04_HORSES_AND_EQUINES/assets/horse_foal_generated.glb` | 1,450,920 | 8,264 | 5,365 | 0 | 0 | `f5101ed51474ac55c1a1df5ce8e1923083e185cc641bbadfa768c5f51221e280` |
| 3 | Dromedary camel | `05_CAMELS_AND_ANIMALS/assets/camel_dromedary_generated.glb` | 1,489,020 | 5,923 | 4,267 | 0 | 0 | `1ca065cbd81ddf0d08298c5c63ef6271e3d70655ce8b0cb665ecebad90150709` |
| 4 | Domestic donkey | `05_CAMELS_AND_ANIMALS/assets/domestic_donkey_generated.glb` | 1,456,280 | 4,977 | 3,650 | 0 | 0 | `569bef6ca1b3c21e67934f40e47b3b2f5cde78a0c3ade013dfda80f4faf3f6f1` |
| 5 | Domestic goat | `05_CAMELS_AND_ANIMALS/assets/domestic_goat_generated.glb` | 1,700,564 | 9,316 | 7,302 | 0 | 0 | `d2500930c14b823f79dd5618cf9132d78116835ba978b40490576ae36882d4e0` |
| 6 | Domestic sheep | `05_CAMELS_AND_ANIMALS/assets/domestic_sheep_generated.glb` | 1,478,492 | 6,637 | 4,544 | 0 | 0 | `eeb2bd0233f800d9b599a0b9c143554510becaa22dc508d99e976276b83d5f8f` |
| 7 | Date palm | `06_TREES_PLANTS_AND_NATURE/assets/date_palm_generated.glb` | 2,404,808 | 27,875 | 19,583 | 0 | 0 | `27ae36a47adb672332d8a8858589b6e0681b6a4c8b33db727c272a5823ce971b` |

**الإجمالي:** 11,497,324B (~11.5MB) خام · **71,020 triangles**.
**الهاش الكامل:** في `22_PREVIEWS_AND_CONTACT_SHEETS/metadata/audit_models.json`
وفي `RIGHTS_LEDGER.md`.

### 1.1 تصحيح حالة التكامل

`manifest.json` يقول `integration_status: READY_FOR_INTEGRATION`، لكن التقرير
البصري يقول `STATIC MESH — PREVIEW VALIDATED`. كلاهما صحيح بشرط التمييز:

- ✅ **جاهز كـprop ثابت** في مشهد.
- ❌ **ليس جاهزًا كشخصية متحركة** (لا rig، لا skin، لا clip).
- ❌ لا تدّعِ animation أو walk cycle.

**الإجراء:** غيّر التصنيف إلى `STATIC_PROP_READY` في manifest/التقرير، واحتفظ
بـ`READY_FOR_ANIMATION` كحالة مستقبلية فقط بعد rigging.

---

## 2. الحقوق (Rights)

| الحقل | القيمة | الدليل |
|---|---|---|
| `rights_status` | `FULLY_CLEARED` | `02_RIGHTS_AND_PROVENANCE/RIGHTS_LEDGER.md:41–47` |
| `religious_safety_status` | `CLEAN_NO_DEPICTION` | نفس السجل |
| `commercial_usage` | true | manifest |
| `modification_allowed` | true | manifest |
| `redistribution_allowed` | true | manifest |
| `creator` | Generated (NVIDIA TRELLIS) | manifest |
| `license` | Free to use (NVIDIA NIM output) | manifest |
| `attribution` | غير مطلوب | manifest |

**ملاحظة:** هذه أصول مولّدة عامة (حيوانات/نخيل)، وليست depiction. لا تستخدمها
في سياق يخلطها بشخصية مقدسة. لا تضف تعليقًا دينيًا على المجسم نفسه.
**قبل الدمج:** أضف سطرًا في `artifacts/production-audit-20261210/03_PRODUCTION_API_DATA.md`
أو `RIGHTS_LEDGER` داخل الريبو يوضح المصدر والترخيص.

---

## 3. الوجهة داخل الريبو

```text
client/public/assets/3d/living-world/
  horses/arabian-horse.glb
  horses/horse-foal.glb
  animals/camel-dromedary.glb
  animals/donkey.glb
  animals/goat.glb
  animals/sheep.glb
  nature/date-palm.glb
  manifest.json
  README.md          # المصدر، الترخيص، الهاش، حدود الاستخدام
```

- لا تضع ملفات في `client/public/models` (غير موجود حاليًا).
- لا تستخدم مسارات `K:\` داخل الكود أو JSON الإنتاج.
- أسماء الملفات النهائية يمكن أن تكون نظيفة، لكن الـmanifest يحتفظ بـ`sourceFile`
  والهاش الأصلي.

---

## 4. التحسين (Optimization)

استخدم `npx @gltf-transform/cli` بإصدار مثبّت (أو أضفه كـdevDependency مرة واحدة):

```bash
# مثال — لا تشغّله أعمى؛ قِس قبل/بعد
npx @gltf-transform/cli optimize input.glb output.glb \
  --compress meshopt \
  --texture-compress webp \
  --texture-size 1024 \
  --simplify false
```

**القواعد:**

1. لا تغيّر الشكل العام؛ الحيوان يبقى واضحًا.
2. `--texture-size 1024` للجوال، و2048 للديسكتوب إن لزم؛ لا 4K.
3. استخدم `meshopt` (أو Draco) مع decoder متوافق مع Three.js.
4. لا تضغط النخيل إلى درجة تفقد السعف؛ 27,875 triangles تحتاج LOD.
5. أنشئ LOD0 (كامل) وLOD1 (منخفض) للجوال؛ لا LOD إن كان الحجم ≤ 300KB.
6. اختبر كل ملف بعد التحسين: header، عدد meshes، materials، texture، لا أخطاء.
7. احتفظ بالنسخة الخام في staging؛ لا تدفعها إن لم تلزم.

**ميزانية مقترحة:**

| البند | الحد |
|---|---|
| كل مجسم بعد الضغط | ≤ 800KB (هدف 400KB) |
| مجموع 7 مجسمات | ≤ 4MB |
| مشهد واحد | ≤ 250KB gzip إضافي |
| textures | 1024px، WebP، ≤ 300KB |
| draw calls | ≤ 8 لكل مشهد إضافي |

---

## 5. المانيفست (Manifest)

```json
{
  "version": 1,
  "generatedAt": "2026-12-10T00:00:00Z",
  "source": "world-experience-staging",
  "assets": [
    {
      "id": "arabian-horse",
      "file": "/assets/3d/living-world/horses/arabian-horse.glb",
      "sourceFile": "04_HORSES_AND_EQUINES/assets/arabian_horse_generated.glb",
      "sha256": "<full>",
      "bytes": 0,
      "triangles": 8028,
      "animations": 0,
      "skins": 0,
      "static": true,
      "rights": "FULLY_CLEARED",
      "religiousSafety": "CLEAN_NO_DEPICTION",
      "license": "NVIDIA NIM output",
      "attribution": "Generated (NVIDIA TRELLIS)",
      "scale": 1,
      "rotationY": 0,
      "collider": { "type": "none" },
      "scenes": ["desert-camp", "madinah-walk"],
      "lod": ["full", "mobile"]
    }
  ]
}
```

**قواعد:**

- `id` ثابت لا يتغير.
- `sha256` إلزامي.
- `scenes` يجب أن تشير إلى IDs موجودة في `WorldSceneRegistry`.
- `static: true` يمنع أي كود يحاول `AnimationMixer`.
- لا `url` خارجي؛ مسار محلي فقط.

---

## 6. التحميل في الكود

أنشئ `client/src/visual-golden/services/world-assets.ts`:

```ts
export type WorldAsset = { id: string; file: string; /* ... */ };
let manifest: Promise<WorldAsset[]> | null = null;
export function loadWorldAssetManifest(): Promise<WorldAsset[]> { /* fetch /assets/3d/living-world/manifest.json */ }
export async function loadWorldProps(sceneId: string, opts: { mobile: boolean; signal?: AbortSignal }): Promise<THREE.Group | null> { /* lazy GLTFLoader + cache + abort */ }
```

**قواعد:**

- `GLTFLoader` يُستورد ديناميكيًا (`await import(...)`) حتى لا يدخل في الحزمة الأساسية.
- Cache بواسطة `id + lod`.
- `AbortController` عند الخروج من المشهد.
- حد أقصى 2 تحميل متزامن.
- لا تحمّل كل الأصول في `/kids` أو `/library`.
- استخدم `InstancedMesh` للنخيل/الشياه إن تكررت.
- لا shadows على mobile؛ `castShadow` فقط عند desktop عالي.
- لا تضع المجسمات في مسار `FirstPersonController` بلا collider؛ إما `collider:none`
  وتوضع بعيدًا عن المسار، أو أضف collider بسيطًا (cylinder/box).

**المكان المقترح:** `WorldImportedProps.ts` الحالي يحمّل `atlas-table` و
`oasis-palace`. أضف `WorldLivingProps.ts` منفصلًا حتى لا تكسر السلوك الحالي.

---

## 7. التوزيع في المشاهد (Placement)

| المشهد | الأصول | الملاحظة |
|---|---|---|
| `desert-camp` | camel, sheep, goat, date palm | ساحة القافلة؛ لا أشخاص |
| `hijrah-road` | camel, horse, date palm | طريق؛ ضعها على الجانب لا في المسار |
| `khaybar-oasis` | date palm (instanced), donkey, goat | واحة؛ نخيل كثيف |
| `madinah-walk` | date palm, sheep, horse | سوق/بيوت؛ حركة بطيئة |
| `makkah-lanes` | donkey, sheep, horse | أزقة؛ ضعها عند الحواف |
| `badr-valley` | horse, camel | خلفية بعيدة؛ لا قتال |
| `uhud-mountain` | horse (بعيد), goat | لا مجسمات قتال |
| `tabuk-plain` | camel, date palm | مسافة/ظل |
| `arafat-plain` | sheep, goat | رعي هادئ |
| `madinah-closing` | date palm, horse | خاتمة بصرية |

**قاعدة:** لا تضع أي مجسم في `hira-cave` أو المشاهد المقدسة إن كان قد يشتت
الخشوع؛ استخدم بيئة/ضوء فقط.

---

## 8. الاختبارات

أضف `scripts/world-assets.test.ts`:

1. المانيفست موجود وصالح (JSON schema).
2. كل ملف موجود، حجمه > 0، و`sha256` مطابق.
3. كل GLB يبدأ بـ`glTF` magic وversion 2.
4. `animations === 0` و`skins === 0` لكل الأصول (حتى تُضاف رسميًا).
5. كل `scenes[]` موجود في `WorldSceneRegistry`.
6. لا مسار يبدأ بـ`K:` أو `http`.
7. الحقوق `FULLY_CLEARED` و`CLEAN_NO_DEPICTION`.
8. مجموع الأحجام ≤ الميزانية.
9. لا أصل من `24_QUARANTINE_UNRESOLVED_RIGHTS`.

**CI:** أضف `npm run assets:verify` إلى `test:p0` أو workflow منفصل.

---

## 9. الأداء والـfallback

- `?worldProps=off` أو `localStorage` flag لإيقاف الأصول.
- `prefers-reduced-motion` لا يمنع الأصول، لكنه يوقف أي حركة زائدة.
- جهاز منخفض: LOD1 أو لا مجسمات؛ المشهد يبقى جميلًا بالإضاءة/التضاريس.
- WebGL غير متاح: لا تعرض canvas أسود؛ اعرض لوحة ثابتة + رسالة.
- لا `Suspense` يترك الشاشة فارغة؛ skeleton/لوحة.

---

## 10. معايير القبول النهائية

- [ ] 7 أصول في `client/public/assets/3d/living-world/` مع manifest + README.
- [ ] كل أصل مضغوط ومُختبر (header/parse/render).
- [ ] ≥ 5 مشاهد تستخدمها فعليًا.
- [ ] لا `AnimationMixer` على أصل static.
- [ ] لا زيادة وزن على `/kids` أو `/library`.
- [ ] لقطات قبل/بعد للمشاهد.
- [ ] `npm run check/lint/test:p0/build` خضراء.
- [ ] commit + push إلى `origin/main`.

---

## 11. Rollback

1. الأصول الأصلية باقية في staging؛ لا تحذفها.
2. إن سبب مشكلًا: `?worldProps=off` أو revert commit الأصول فقط.
3. إن كان الضغط سيئًا: أعد النسخة الخام من staging مع manifest جديد.
4. لا تحذف manifest/الأصول من Git بلا بديل.
