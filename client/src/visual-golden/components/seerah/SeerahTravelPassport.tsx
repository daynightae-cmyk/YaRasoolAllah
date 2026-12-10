/**
 * SeerahTravelPassport — the "جواز المسافر" band on the /seerah gateway.
 *
 * Reads the visitor's persisted route through the living world
 * (`seerah.world.visited.v1`, owned by WorldTravel) and the read-chapters
 * ledger (`seerah-read-chapters-v1`, owned by SeerahPage) and surfaces it as
 * one honest progress card:
 *
 * - visited world scenes and read chapters, counted from local storage only;
 * - a "continue where you stopped" badge deep-linking to the last visited
 *   world scene (`/seerah/world?scene=<id>`), or a start-from-the-beginning
 *   CTA when the route is empty;
 * - the eight-chapter timeline with per-chapter enter links that reuse the
 *   page's own selection URL contract (`?chapter=<id>`).
 *
 * No server round-trip, no invented numbers: every count is measured from the
 * local ledgers, and the scene/chapter totals come from the registries.
 */
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Compass, Database, Map, BookOpen, Footprints } from "lucide-react";
import { CHAPTERS } from "@/visual-golden/services/seerah";
import { WORLD_SCENES } from "@/visual-golden/components/seerah/world/WorldSceneRegistry";
import { getVisitedScenes } from "@/visual-golden/components/seerah/world/WorldTravel";
import styles from "@/visual-golden/pages/SeerahPage.module.css";

const READ_KEY = "seerah-read-chapters-v1";

function readReadChapters(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function SeerahTravelPassport() {
  const [visitedScenes, setVisitedScenes] = useState<string[]>(() => getVisitedScenes());
  const [readChapters] = useState<string[]>(() => readReadChapters());

  const visitedChapters = useMemo(() => {
    const chapterIds = new Set<string>();
    for (const scene of WORLD_SCENES) {
      if (visitedScenes.includes(scene.id)) {
        const chapterId = scene.canonicalRef?.chapterId;
        if (chapterId) chapterIds.add(chapterId);
      }
    }
    return chapterIds;
  }, [visitedScenes]);

  const lastVisitedScene = useMemo(() => {
    for (const sceneId of visitedScenes) {
      const scene = WORLD_SCENES.find((item) => item.id === sceneId);
      if (scene) return scene;
    }
    return null;
  }, [visitedScenes]);

  const readSet = new Set(readChapters);

  const refresh = () => setVisitedScenes(getVisitedScenes());

  return (
    <section
      className={styles.passport}
      data-visual="seerah-travel-passport"
      aria-label="جواز المسافر — تقدم الرحلة"
      onFocus={refresh}
      onMouseEnter={refresh}
    >
      <div className={styles.passportHead}>
        <p className={styles.passportKicker}>
          <Footprints size={14} aria-hidden /> جواز المسافر
        </p>
        <h3 className={styles.passportTitle}>مسار واحد: ثمانية فصول، خمسة عشر مشهدًا</h3>
        <p className={styles.passportNote}>
          الأعداد من هذا الجهاز فقط: {visitedScenes.length} من {WORLD_SCENES.length} مشهدًا مُزارًا،
          و{readChapters.filter((id) => CHAPTERS.some((chapter) => chapter.id === id)).length} من{" "}
          {CHAPTERS.length} فصول مقروءة.
        </p>
      </div>

      <div className={styles.passportActions}>
        {lastVisitedScene ? (
          <Link className={styles.passportPrimary} href={`/seerah/world?scene=${lastVisitedScene.id}`}>
            <Compass size={15} aria-hidden /> واصل من حيث توقفت: {lastVisitedScene.nameAr}
          </Link>
        ) : (
          <Link className={styles.passportPrimary} href="/seerah/world">
            <Compass size={15} aria-hidden /> ابدأ من البداية — العالم الحي
          </Link>
        )}
        <Link className={styles.passportGhost} href="/seerah/database">
          <Database size={15} aria-hidden /> غرفة الأدلة
        </Link>
        <Link className={styles.passportGhost} href="/atlas">
          <Map size={15} aria-hidden /> الأطلس الحي
        </Link>
      </div>

      <ol className={styles.passportTimeline} aria-label="فصول الرحلة الثمانية">
        {CHAPTERS.map((chapter, order) => {
          const read = readSet.has(chapter.id);
          const toured = visitedChapters.has(chapter.id);
          return (
            <li key={chapter.id} className={styles.passportStop}>
              <span
                className={styles.passportOrder}
                data-read={read ? "true" : undefined}
                data-toured={toured ? "true" : undefined}
                aria-hidden
              >
                {order + 1}
              </span>
              <div className={styles.passportCopy}>
                <strong className={styles.passportChapter}>{chapter.title}</strong>
                <span className={styles.passportState}>
                  {read ? "مقروء" : toured ? "مُزار في العالم" : "لم تُقرأ بعد"}
                </span>
              </div>
              <Link
                className={styles.passportEnter}
                href={`/seerah?chapter=${encodeURIComponent(chapter.id)}`}
                aria-label={`ادخل فصل ${chapter.title}`}
              >
                <BookOpen size={14} aria-hidden /> ادخل
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
