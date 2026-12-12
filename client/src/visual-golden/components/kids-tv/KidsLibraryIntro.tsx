import { Play, Sparkles, ShieldCheck, Youtube } from "lucide-react";
import {
  KIDS_ARABIC_FIRST_NOTE,
  KIDS_SOURCE_COPYRIGHT,
  type KidsLibraryLanguage,
} from "@/visual-golden/services/kids-media/attribution";
import type { KidsVideo } from "@/visual-golden/services/kids-media/types";
import styles from "./KidsTVRoom.module.css";

type Props = {
  language: KidsLibraryLanguage;
  libraryCount: number;
  topicCount: number;
  channelCount: number;
  picks: KidsVideo[];
  onPick: (video: KidsVideo) => void;
};

export function KidsLibraryIntro({
  language,
  libraryCount,
  topicCount,
  channelCount,
  picks,
  onPick,
}: Props) {
  const countLabel =
    language === "en" ? "حلقة إنجليزية" : language === "all" ? "حلقة في المكتبة" : "حلقة عربية";
  const heading =
    language === "en"
      ? "الرفّ الإنجليزي الاختياري"
      : language === "all"
        ? "المكتبة كاملة"
        : "عالم عربي يُحكى بالضوء";
  const note =
    language === "en"
      ? "هذا القسم الإنجليزي اختياري. المكتبة العربية هي الافتراضية، وكل حلقة تظل منشورة من قناتها الأصلية."
      : language === "all"
        ? "هذا العرض يجمع الرفّين. المكتبة العربية هي الافتراضية، وكل حلقة تظل منشورة من قناتها الأصلية."
        : KIDS_ARABIC_FIRST_NOTE;
  return (
    <section className={styles.libraryWorld} aria-labelledby="kids-library-world-title">
      <div className={styles.libraryWorldSky} aria-hidden="true">
        <span className={styles.skyStar} />
        <span className={styles.skyStar} />
        <span className={styles.skyStar} />
        <span className={styles.skyMoon} />
        <span className={styles.skyLantern} />
      </div>

      <div className={styles.libraryWorldHead}>
        <div>
          <p className={styles.libraryWorldEyebrow}>
            <Sparkles size={15} aria-hidden="true" /> مكتبة الحكايات
          </p>
          <h3 id="kids-library-world-title">{heading}</h3>
          <p className={styles.libraryWorldNote}>{note}</p>
        </div>

        <dl className={styles.libraryWorldStats}>
          <div>
            <dt>{libraryCount}</dt>
            <dd>{countLabel}</dd>
          </div>
          <div>
            <dt>{channelCount}</dt>
            <dd>قناة مصدر</dd>
          </div>
          <div>
            <dt>{topicCount}</dt>
            <dd>موضوعات مختارة</dd>
          </div>
        </dl>
      </div>

      <div className={styles.libraryWorldBadges}>
        <span><ShieldCheck size={14} aria-hidden="true" /> عرض من المصدر الأصلي</span>
        <span><Youtube size={14} aria-hidden="true" /> مشغّل يوتيوب الرسمي</span>
        <span>بلا تشغيل تلقائي</span>
      </div>

      {picks.length ? (
        <div className={styles.starterShelf}>
          <div className={styles.starterShelfHead}>
            <h4>ابدأ من هنا</h4>
            <span>ثلاث حلقات مختارة لوقت الحكاية</span>
          </div>
          <div className={styles.starterRail}>
            {picks.map((video, index) => (
              <button
                key={video.id}
                type="button"
                className={styles.starterCard}
                onClick={() => onPick(video)}
                aria-label={`اختر ${video.titleAr} من قناة ${video.publisherName}`}
              >
                <span className={styles.starterThumb}>
                  <img src={video.thumbnailUrl} alt="" loading="lazy" />
                  <span className={styles.starterOrder}>{index + 1}</span>
                  <span className={styles.starterPlay} aria-hidden="true">
                    <Play size={18} fill="currentColor" />
                  </span>
                </span>
                <span className={styles.starterBody}>
                  <strong>{video.titleAr}</strong>
                  <small>من قناة {video.publisherName}</small>
                  <span className={styles.starterCredit}>{KIDS_SOURCE_COPYRIGHT}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
