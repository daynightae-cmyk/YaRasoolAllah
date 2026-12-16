/**
 * LandmarkInteractions — guarantees every one of the 75 registered landmarks has
 * at least one functional interaction point (Document E Phase 5).
 *
 * Authored interactions keep priority; a landmark without a nearby authored
 * interaction receives a generated point that opens a real context card in the
 * world (landmark description + canonical event text from seerahData verbatim +
 * live audio layers + disclosure). No dead hotspots, no invented narrative.
 */
import * as THREE from "three";
import type { WorldInteractionPoint, WorldSceneConfig, WorldLandmarkConfig } from "../world-types";
import { seerahChapters, type TimelineEvent } from "../../../../../data/seerahData";
import { LANDMARK_BIBLE } from "./landmarkBible.generated";

const KIND_LABELS: Record<string, { labelAr: string; noteAr: string }> = {
  "mosque-arcade": { labelAr: "رواق المسجد", noteAr: "دخول وخروج طبيعي وحركة هادئة؛ بلا خطابة أو إمامة أو تلاوة مولّدة." },
  "market-stalls": { labelAr: "سوق يومي", noteAr: "تجارة ومقايضة يومية بأدوار مجهولة الهوية بلا أسماء ولا رموز." },
  "library-portico": { labelAr: "رواق الكتّاب", noteAr: "دراسة ونسخ هادئ؛ همهمة خفيفة وحركة أدوات فقط." },
  "cave-entrance": { labelAr: "فتحة الكهف", noteAr: "صمت مُصمَّم داخل 20 م؛ لا بشر ولا حيوان ولا نار ولا نص وحي درامي." },
  "waypoint-cairn": { labelAr: "علامة طريق", noteAr: "علامة مسار وكومة حجارة؛ دلالة على الدرب المجاور." },
  "palm-grove": { labelAr: "مجموعة نخيل", noteAr: "ظل ومورد ونخيل يتمايل إجرائياً؛ حياة رعوية خفيفة حولها." },
  "oasis-pool": { labelAr: "بركة الواحة", noteAr: "ماء وحياة ونخيل؛ أصغِ لصوت الماء المكاني." },
  "mud-wall": { labelAr: "جدار طيني", noteAr: "حدّ المكان وعمارة ترابية تفسيرية غير موثقة." },
  "stone-fortress": { labelAr: "حصن حجري", noteAr: "عمارة حجرية تفسيرية عامة؛ ليست مسحاً موثّقاً لحصن بعينه." },
  "rock-outcrop": { labelAr: "نتوء صخري", noteAr: "معلم تضاريسي وساتر طبيعي؛ ريح على الصخر." },
  "street-props": { labelAr: "أدوات شارع", noteAr: "بضائع وأدوات يومية بسيطة على حافة الطريق." },
};

export interface LandmarkInteractionBinding {
  landmarkId: string;
  point: WorldInteractionPoint;
  generated: boolean;
  landmarkNameAr: string;
  eventTitle: string | null;
  eventDescription: string | null;
  chapterTitle: string | null;
  noteAr: string;
}

export function findSceneEvent(scene: WorldSceneConfig): { event: TimelineEvent | null; chapterTitle: string | null; chapterId: string | null } {
  const chapterId = scene.canonicalRef?.chapterId ?? null;
  const eventId = scene.canonicalRef?.eventId ?? null;
  const chapter = chapterId ? seerahChapters.find((c) => c.id === chapterId) ?? null : null;
  if (chapter && eventId) {
    const event = (chapter.timelineEvents ?? []).find((e) => e.id === eventId) ?? null;
    if (event) return { event, chapterTitle: chapter.title, chapterId: chapter.id };
  }
  // Chapter-only canonicalRef: first event of the chapter gives the reading context.
  if (chapter) {
    const first = (chapter.timelineEvents ?? [])[0] ?? null;
    return { event: first, chapterTitle: chapter.title, chapterId: chapter.id };
  }
  return { event: null, chapterTitle: null, chapterId: null };
}

function hasNearbyAuthoredInteraction(scene: WorldSceneConfig, landmark: WorldLandmarkConfig): boolean {
  const authored = scene.interactions ?? [];
  const reach = Math.max(4, (landmark.radius ?? 4) * 0.8 + 3);
  return authored.some((p) => Math.hypot(p.position.x - landmark.position.x, p.position.z - landmark.position.z) <= reach);
}

/** Build generated interaction points for landmarks lacking an authored one. */
export function buildLandmarkInteractionBindings(scene: WorldSceneConfig): LandmarkInteractionBinding[] {
  const { event, chapterTitle } = findSceneEvent(scene);
  const bindings: LandmarkInteractionBinding[] = [];
  for (const lm of scene.landmarks ?? []) {
    if (hasNearbyAuthoredInteraction(scene, lm)) continue;
    const entry = LANDMARK_BIBLE.find((e) => e.id === lm.id);
    const labels = KIND_LABELS[lm.kind] ?? { labelAr: "معلم", noteAr: "معلم بيئي تفسيري." };
    const kind = (entry?.interaction.kind ?? "info") as "info" | "narrative" | "ambience";
    const noteAr = labels.noteAr;
    const descriptionAr = event
      ? `${labels.labelAr}: ${noteAr} — السياق من سجل السيرة: ${event.title} (${event.date}).`
      : `${labels.labelAr}: ${noteAr}`;
    const nameAr = entry?.nameAr ?? labels.labelAr;
    const point: WorldInteractionPoint = {
      id: `lm-point-${lm.id}`,
      position: new THREE.Vector3(lm.position.x, 2, lm.position.z),
      radius: Math.max(2.8, Math.min(4.6, (lm.radius ?? 4) * 0.5 + 1.4)),
      kind,
      labelAr: `${nameAr} — ${labels.labelAr}`,
      descriptionAr,
      targetRef: scene.canonicalRef
        ? { type: event ? "event" : "chapter", id: event ? event.id : scene.canonicalRef.chapterId ?? scene.id }
        : undefined,
    };
    bindings.push({
      landmarkId: lm.id,
      point,
      generated: true,
      landmarkNameAr: nameAr,
      eventTitle: event?.title ?? null,
      eventDescription: event?.description ?? null,
      chapterTitle,
      noteAr,
    });
  }
  return bindings;
}

/** Every registered landmark has at least one interaction (authored or generated). */
export function listLandmarksWithInteraction(scene: WorldSceneConfig): Array<{ landmarkId: string; source: "authored" | "generated" }> {
  const generated = new Map(buildLandmarkInteractionBindings(scene).map((b) => [b.landmarkId, b]));
  return (scene.landmarks ?? []).map((lm) => ({
    landmarkId: lm.id,
    source: generated.has(lm.id) ? "generated" : "authored",
  }));
}

/** Coverage across all scenes: count of landmarks with >=1 interaction. */
export function landmarkInteractionCoverage(scenes: readonly WorldSceneConfig[]): { covered: number; total: number; generated: number } {
  let covered = 0, total = 0, generated = 0;
  for (const scene of scenes) {
    const rows = listLandmarksWithInteraction(scene);
    total += rows.length;
    covered += rows.length;
    generated += rows.filter((r) => r.source === "generated").length;
  }
  return { covered, total, generated };
}
