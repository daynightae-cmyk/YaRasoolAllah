/**
 * Builds the UPDATED 54-row asset matrix (Phase 2 deliverable) from the real
 * technical + visual audit results and the authored review decisions.
 * Output: docs/evidence/witness-eye-20261216/asset-audit/WITNESS_EYE_ASSET_POPULATION_MATRIX_UPDATED.csv
 */
import { readFileSync, writeFileSync } from "node:fs";

const OUT = "docs/evidence/witness-eye-20261216/asset-audit";
const technical = JSON.parse(readFileSync(`${OUT}/technical.json`, "utf8"));
const visual = JSON.parse(readFileSync(`${OUT}/visual.json`, "utf8"));
const processing = JSON.parse(readFileSync(`${OUT}/processing.json`, "utf8"));
const procById = new Map(processing.results.map((r) => [r.assetId, r]));

// Authored review decisions after viewing every render (shots/GLB-0xx-a/b/c.png).
const D = {
  "GLB-001": ["Standing man in beige robe and headscarf with a dagger on the belt (2.0M tris)", "REJECT", "PASS_PARSE_OVER_BUDGET", "REJECT — human figure carrying a dagger", "REJECT", "REJECTED_HUMAN_WEAPON_OVER_BUDGET", "not_integrated", "", "Weapon-bearing human character; 2.0M tris far over budget; not an anonymous bystander asset."],
  "GLB-002": ["Walled desert village diorama with a black cube (Kaaba-like) at its centre (2.0M tris)", "REJECT", "PASS_PARSE_OVER_BUDGET", "REJECT — Kaaba-like structure in a diorama", "REJECT", "REJECTED_RELIGIOUS_KABAH_DIORAMA", "not_integrated", "", "Depicts a Kaaba-like black cube; prohibited as world decoration (R-04)."],
  "GLB-003": ["Striped-canopy market stall with pottery jars and sacks (2.0M tris)", "PASS", "PASS_PROCESSED", "PASS — no human/religious symbol", "PASS — generic market stall", "INTEGRATED_AS_MARKET_STALL_STRIPED", "integrated", "desert-camp,makkah-fath,makkah-dwellings,makkah-lanes", "Processed to 7.6k tris / 150 KB WebP; placed as static livingProp."],
  "GLB-004": ["Desert oasis diorama: pool, palms, mud ruins (2.0M tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "CONDITIONAL — miniature diorama, not full-scale", "REJECTED_OVER_BUDGET_DIORAMA", "not_integrated", "", "A miniature diorama (0.97 m) that would not read as full-scale Hijazi architecture; 2.0M tris."],
  "GLB-005": ["White cube-like structure; material names kabah0000/kabah0001/duvarkumas (Kaaba model)", "REJECT", "PASS_PARSE", "REJECT — Kaaba model", "REJECT", "REJECTED_RELIGIOUS_KABAH", "not_integrated", "", "Kaaba model (materials named kabah*); never used as world decor."],
  "GLB-006": ["Rearing horse (front legs raised)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — rearing pose unsuitable for calm scenes", "REJECTED_BEHAVIOR_REARING", "not_integrated", "", "Rearing pose reads as agitation/combat-like; static calm horses already available."],
  "GLB-007": ["Dark rock chunk (Alaskan cliff asset), 1.0M tris, 0.37 m bounds", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "CONDITIONAL — generic rock, filename geography is not evidence", "HOLD_TECH_1M_TRIS", "not_integrated", "", "1.0M tris for a 0.37 m rock; rejected on budget (GLB-017 integrated instead)."],
  "GLB-008": ["Man in tall fur hat (Caucasian highlander costume) riding a horse; 29 clips / 101 bones / 1 skin", "REJECT", "RIG_TESTED_SKELETAL_OK", "REJECT — human rider in distinct ethnic costume", "REJECT", "REJECTED_HUMAN_RIDER", "not_integrated", "", "Clips play in the viewer (max bone displacement 5.78 m) but the asset is a human rider; ClipValidationReport=FAIL for world use."],
  "GLB-009": ["Plain untextured gray box house with door/window cutouts", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — untextured placeholder look", "HOLD_UNOPTIMIZED_PLACEHOLDER", "not_integrated", "", "750 tris untextured block; would degrade visual quality beside authored mud-brick landmarks."],
  "GLB-010": ["Arabian market cluster: stalls, carpets, carts on a sand base (1105 nodes / 548 meshes)", "PASS", "PASS_PROCESSED", "PASS — no human/religious symbol", "PASS — generic market cluster", "INTEGRATED_AS_ARABIAN_MARKET", "integrated", "madinah-walk", "Processed: 548 meshes → 36 nodes/meshes, 92k → 11k tris, 592 KB; placed in madinah-walk."],
  "GLB-011": ["Wall panel bearing Ayat al-Kursi Quranic text on a stand", "CONDITIONAL", "PASS_PARSE", "CONDITIONAL — Quranic content: separate worship/Quran context only, never world decor", "N/A", "QUARANTINED_RELIGIOUS_CONTEXT_ONLY", "not_integrated", "", "R-04: Quran is documented readable content only, never a decorative world object."],
  "GLB-012": ["Two-humped Bactrian camel (1.43M tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "REJECT — Bactrian (two humps), not Arabian dromedary", "REJECTED_NON_HIJAZI_BACTRIAN", "not_integrated", "", "Hijazi camels are dromedaries (one hump); 1.43M tris."],
  "GLB-013": ["Dromedary camel (923k tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "PASS", "HOLD_TECH_923K_TRIS", "not_integrated", "", "Correct species but 923k tris; the same species is integrated through the 14.7k-tri GLB-031."],
  "GLB-014": ["Bare-chested rider on a horse (Chad rider)", "REJECT", "PASS_PARSE", "REJECT — human rider", "REJECT", "REJECTED_HUMAN_RIDER", "not_integrated", "", "Human rider; not an anonymous contextual figure."],
  "GLB-015": ["Chestnut horse (899k tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "PASS", "HOLD_TECH_899K_TRIS", "not_integrated", "", "Good horse model but 899k tris; GLB-025 (14.3k tris) integrated as the horse variant."],
  "GLB-016": ["Crimson horse in a rearing/leaping pose", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "CONDITIONAL — rearing pose unsuitable", "REJECTED_BEHAVIOR_REARING", "not_integrated", "", "Leaping/rearing pose; 1.03M tris."],
  "GLB-017": ["Desert rock formation on a sand base (359k tris)", "PASS", "PASS_PROCESSED", "PASS", "PASS — generic rock detail, not surveyed geography", "INTEGRATED_AS_DESERT_ROCK_FORMATION", "integrated", "desert-camp,badr-valley,uhud-mountain,hunayn-valley", "Processed to 3.2k tris / 91 KB; placed at outcrops as generic rock detail."],
  "GLB-018": ["Armoured rider on horseback with a drawn sword (divine warrior)", "REJECT", "PASS_PARSE", "REJECT — human + weapon", "REJECT", "REJECTED_HUMAN_WEAPON", "not_integrated", "", "Human warrior with sword; prohibited (R-01/R-05)."],
  "GLB-019": ["Savanna skybox sphere", "PASS", "PASS_PARSE", "PASS", "REJECT — non-Hijazi savanna skybox", "REJECTED_NON_HIJAZI_SKYBOX", "not_integrated", "", "Savanna sky is not Hijazi; uses KHR_materials_pbrSpecularGlossiness."],
  "GLB-020": ["Mountain terrain patch (1.68M tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "CONDITIONAL", "HOLD_TECH_1_68M_TRIS", "not_integrated", "", "1.68M tris; the scenes already build authored mountains procedurally."],
  "GLB-021": ["Stylized green grass tufts (182 tris)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — stylized ground cover", "HOLD_NOT_INTEGRATED_STYLIZED", "not_integrated", "", "Light and harmless, but stylized green tufts clash with the authored dry-steppe ground detail; kept as candidate."],
  "GLB-022": ["Conifer / pine trees", "PASS", "PASS_PARSE", "PASS", "REJECT — non-Hijazi conifers", "REJECTED_NON_HIJAZI_CONIFERS", "not_integrated", "", "Pines are not Hijazi flora."],
  "GLB-023": ["Dromedary camel (712k tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "PASS", "HOLD_TECH_712K_TRIS", "not_integrated", "", "Correct species; 712k tris — GLB-031 covers the species at 14.7k tris."],
  "GLB-024": ["Male lion", "PASS", "PASS_PARSE", "PASS", "REJECT — predator wildlife unsuitable", "REJECTED_WILDLIFE", "not_integrated", "", "No invented wildlife in sacred/settlement scenes."],
  "GLB-025": ["Black horse (342k tris)", "PASS", "PASS_PROCESSED", "PASS", "PASS", "INTEGRATED_AS_BLACK_HORSE", "integrated", "madinah-walk,hijrah-road,tabuk-plain", "Processed to 14.3k tris / 234 KB; placed in three scenes."],
  "GLB-026": ["Piebald (white/black) horse (956k tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "PASS", "HOLD_TECH_956K_TRIS", "not_integrated", "", "956k tris; horse species already integrated via GLB-025."],
  "GLB-027": ["Brown horse (28k tris, 11.6 m long bounds → needs rescale)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — scale anomaly", "HOLD_SCALE_SPECIES_COVERED", "not_integrated", "", "28k tris but bounds 2.7×7.4×11.6 m; species already integrated via GLB-025."],
  "GLB-028": ["Low-detail horse standing on a 246 m ground plane; 1 clip 'Object_0' / 0 skins", "PASS", "RIG_TESTED_NOT_SKELETAL", "PASS", "CONDITIONAL — clip not skeletal; ground-plane artifact", "REJECTED_CLIP_FAIL_STATIC_CANDIDATE", "not_integrated", "", "Clip is a single NumberKeyframeTrack with zero probed movement → FAIL; horse is static and the model carries a 246 m plane."],
  "GLB-029": ["White untextured low-poly houses (Afghanistan house)", "PASS", "PASS_PARSE", "PASS", "REJECT — non-Hijazi named asset; placeholder look", "REJECTED_NON_HIJAZI_PLACEHOLDER", "not_integrated", "", "Untextured blocky houses; filename geography is not evidence of Hijazi fit."],
  "GLB-030": ["Low-poly coconut palms (broad fronds, two trunks)", "PASS", "PASS_PARSE", "PASS", "REJECT — coconut palm, not date palm", "REJECTED_NON_HIJAZI_COCONUT", "not_integrated", "", "Coconut palm is not Hijazi date palm."],
  "GLB-031": ["Low-poly dromedary camel (18.9k tris)", "PASS", "PASS_PROCESSED", "PASS", "PASS — single-hump dromedary", "INTEGRATED_AS_CAMEL_DROMEDARY_LOWPOLY", "integrated", "desert-camp,badr-valley,hijrah-road,khaybar-oasis,tabuk-plain,arafat-plain", "Processed to 14.7k tris / 268 KB; placed in six scenes."],
  "GLB-032": ["Rearing/leaping piebald horse", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — rearing pose unsuitable", "REJECTED_BEHAVIOR_REARING", "not_integrated", "", "Leaping pose; not calm camp life."],
  "GLB-033": ["Male deer", "PASS", "PASS_PARSE", "PASS", "REJECT — wildlife unsuitable", "REJECTED_WILDLIFE", "not_integrated", "", "No invented wildlife."],
  "GLB-034": ["Midnight black horse (1.21M tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "PASS", "HOLD_TECH_1_21M_TRIS", "not_integrated", "", "1.21M tris; species covered by GLB-025."],
  "GLB-035": ["Broadleaf oak tree with reddish foliage (8,011 nodes)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "REJECT — oak is not Hijazi flora; 8k nodes", "REJECTED_NON_HIJAZI_OAK", "not_integrated", "", "Oak + 8,011 nodes/4,005 meshes; rejected historically and technically."],
  "GLB-036": ["Mud-brick tower (oasis trading post) with a small market stall", "PASS", "PASS_PROCESSED", "PASS", "PASS — generic architecture, not a surveyed fort", "INTEGRATED_AS_OASIS_TRADING_POST", "integrated", "madinah-walk,khaybar-oasis,makkah-fath", "Processed 492k → 23.9k tris / 475 KB; placed as interpretive mud-brick tower."],
  "GLB-037": ["Untextured white/gray date palm (4.1k tris, 21.6 m)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — untextured placeholder", "HOLD_UNTEXTURED_PLACEHOLDER", "not_integrated", "", "Correct palm silhouette but untextured white/gray; the cleared date-palm GLB already populates groves."],
  "GLB-038": ["Untextured white/gray large date palm (4.2k tris, 22.7 m)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — untextured placeholder", "HOLD_UNTEXTURED_PLACEHOLDER", "not_integrated", "", "Same as GLB-037."],
  "GLB-039": ["Untextured white flowering/agave-like plants (1.1k tris)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — untextured placeholder", "HOLD_UNTEXTURED_PLACEHOLDER", "not_integrated", "", "White untextured vegetation; rejected visually."],
  "GLB-040": ["Three untextured white/cream ceramic jars (709 tris)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — untextured placeholder", "HOLD_UNTEXTURED_PLACEHOLDER", "not_integrated", "", "Untextured jars; authored procedural jars read better."],
  "GLB-041": ["Large mosque complex with dome and two minarets (meshopt-compressed)", "PASS", "PASS_PARSE", "PASS", "REJECT — late Ottoman-style dome/minaret architecture, no 7th-c Hijaz fit", "REJECTED_LATE_MOSQUE_ARCHITECTURE", "not_integrated", "", "Dome + minarets contradict the 7th-century Hijazi setting (madinah-walk explicitly avoids a green dome and late minarets)."],
  "GLB-042": ["Same mosque complex with dome and minarets (uncompressed 484k tris)", "PASS", "PASS_PARSE", "PASS", "REJECT — late mosque architecture", "REJECTED_LATE_MOSQUE_ARCHITECTURE", "not_integrated", "", "Duplicate of GLB-041."],
  "GLB-043": ["Horse with a human figure/handler in front (roping a wild horse)", "REJECT", "PASS_PARSE", "REJECT — human depiction", "REJECT", "REJECTED_HUMAN_DEPICTION", "not_integrated", "", "Contains a human figure; rejected."],
  "GLB-044": ["Rugged mountain landscape terrain patch (50 m, 581k tris)", "PASS", "PASS_PARSE_OVER_BUDGET", "PASS", "CONDITIONAL", "HOLD_TECH_581K_TRIS", "not_integrated", "", "581k tris terrain patch; scenes already build authored terrain."],
  "GLB-045": ["Four white blocky low-poly stones (452 tris, 12 m tall stack)", "PASS", "PASS_PARSE", "PASS", "CONDITIONAL — placeholder look", "HOLD_PLACEHOLDER", "not_integrated", "", "Crude white blocks; authored cairns/rocks are better."],
  "GLB-046": ["Striped Bedouin tent (10.5×3.4×10 m; 20 textures, 77.6 MB)", "PASS", "PASS_PROCESSED", "PASS", "PASS — generic tent", "INTEGRATED_AS_BEDOUIN_TENT", "integrated", "desert-camp,badr-valley,khandaq-trench,hijrah-road,tabuk-plain,arafat-plain", "Processed 77.6 MB → 399 KB, 108k → 5.5k tris, 15 WebP textures @512; placed in six scenes."],
  "GLB-047": ["Two leafy broadleaf trees (low poly)", "PASS", "PASS_PARSE", "PASS", "REJECT — broadleaf trees are not Hijazi date palms", "REJECTED_NON_HIJAZI_BROADLEAF", "not_integrated", "", "Not date palms; groves use the cleared date-palm GLB."],
  "GLB-048": ["Unparseable GLB — container truncated (1.94 MB)", "N/A", "FAIL_TRUNCATED_GLB_CHUNK", "N/A — technical quarantine only (not rights)", "N/A", "QUARANTINED_TECHNICAL", "quarantined", "", "Technical only: 'Truncated GLB chunk'; SHA-256 matches matrix; no repair attempted; original preserved."],
  "GLB-049": ["Standing man in beige robe and headscarf in A-pose (1.63M tris)", "CONDITIONAL", "PASS_PARSE_OVER_BUDGET", "CONDITIONAL — anonymous human but static A-pose, no rig", "CONDITIONAL", "HOLD_HUMAN_STATIC_NO_RIG", "not_integrated", "", "No rig/clips; an A-pose static figure would read as a mannequin. Humans are procedural-rig figures instead."],
  "GLB-050": ["Man in white with round shield and sword (1.79M tris)", "REJECT", "PASS_PARSE_OVER_BUDGET", "REJECT — weapon/combat", "REJECT", "REJECTED_HUMAN_WEAPON", "not_integrated", "", "Shield + sword; prohibited."],
  "GLB-051": ["Carved wooden market stall with pottery and cloth (1.99M tris)", "PASS", "PASS_PROCESSED", "PASS", "PASS — generic market stall", "INTEGRATED_AS_MARKET_STALL_CARVED", "integrated", "madinah-walk,makkah-fath,makkah-dwellings,makkah-lanes", "Processed 1.99M → 2.75k tris / 82 KB; placed in four scenes."],
  "GLB-052": ["Untextured white robed figure in A-pose (1.35 m)", "CONDITIONAL", "PASS_PARSE", "CONDITIONAL — anonymous but untextured, no rig", "CONDITIONAL", "HOLD_UNTEXTURED_HUMAN_NO_RIG", "not_integrated", "", "Untextured static figure; not used."],
  "GLB-053": ["Tropical coconut palm (bright green)", "PASS", "PASS_PARSE", "PASS", "REJECT — non-Hijazi coconut palm", "REJECTED_NON_HIJAZI_COCONUT", "not_integrated", "", "Coconut palm is not Hijazi."],
  "GLB-054": ["Rider with sword on a horse (1.51M tris)", "REJECT", "PASS_PARSE_OVER_BUDGET", "REJECT — human + weapon", "REJECT", "REJECTED_HUMAN_WEAPON", "not_integrated", "", "Human warrior with sword; prohibited."],
};

const header = [
  "asset_id", "filename", "sha256", "bytes", "category", "visual_identity", "visual_review", "technical_verdict",
  "religious_review", "historical_fit", "final_decision", "integration_status", "target_scenes", "processing",
  "evidence_shot", "notes",
];
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const rows = [];
for (const t of technical.results) {
  const id = t.assetId;
  const d = D[id];
  if (!d) throw new Error("missing decision for " + id);
  const v = visual.results[id];
  const p = procById.get(id);
  const shot = v?.ok ? `docs/evidence/witness-eye-20261216/asset-audit/shots/${id}-a.png` : "docs/evidence/witness-eye-20261216/asset-audit/visual.json";
  const proc = p ? `${p.before.bytes}B/${p.before.triangles}tris -> ${p.bytes}B/${p.triangles}tris (${p.file})` : (t.parse === "FAIL" ? "not processed (container parse failure)" : "not processed (not accepted)");
  rows.push([
    id, t.filename, t.sha256, t.bytes, d[7] === "integrated" ? "incoming-integrated" : "incoming-screened",
    d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], proc, shot, d[8],
  ]);
}
const csv = [header.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n") + "\n";
writeFileSync(`${OUT}/WITNESS_EYE_ASSET_POPULATION_MATRIX_UPDATED.csv`, csv, "utf8");

const counts = {};
for (const d of Object.values(D)) counts[d[5]] = (counts[d[5]] ?? 0) + 1;
writeFileSync(`${OUT}/decision-summary.json`, JSON.stringify({
  generatedAt: new Date().toISOString(),
  total: rows.length,
  visualOk: Object.values(visual.results).filter((r) => r.ok).length,
  visualFailed: Object.values(visual.results).filter((r) => !r.ok).map((r) => r.assetId),
  integrated: rows.filter((r) => r[11] === "integrated").map((r) => r[0]),
  decisions: counts,
}, null, 2), "utf8");
console.log("rows", rows.length, counts);
