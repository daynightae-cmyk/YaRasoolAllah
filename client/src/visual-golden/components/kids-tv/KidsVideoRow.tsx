import type { KeyboardEvent } from "react";
import type { KidsVideo } from "@/visual-golden/services/kids-media/types";
import { KIDS_SOURCE_COPYRIGHT, kidsVideoLanguage } from "@/visual-golden/services/kids-media/attribution";
import styles from "./KidsTVRoom.module.css";

type Props = {
  title: string;
  videos: KidsVideo[];
  selectedId: string;
  onSelect: (video: KidsVideo) => void;
  /**
   * When true the caller renders the row heading itself and only the scroll
   * rail is drawn. Used by the room, which wraps each topic row with its own
   * expandable heading + «عرض المزيد» control.
   */
  bare?: boolean;
};

function formatDuration(seconds?: number) {
  if (!seconds || seconds <= 0) return "";
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function KidsVideoRow({ title, videos, selectedId, onSelect, bare = false }: Props) {
  const onCardKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();

    const direction = event.key === "ArrowRight" ? -1 : 1;
    const nextIndex = (index + direction + videos.length) % videos.length;
    const row = event.currentTarget.parentElement;
    const buttons = row?.querySelectorAll<HTMLButtonElement>("button[data-video-card]");
    buttons?.[nextIndex]?.focus();
  };

  // A scrollable row of labeled video buttons. It is intentionally a plain
  // group (not an ARIA grid): a grid requires gridcell>row structure and the
  // buttons carry their own accessible names + arrow-key navigation, so a
  // grid role here would only produce invalid-structure violations.
  const rail = (
    <div className={styles.videoRail} aria-label={title}>
      {videos.map((video, index) => {
        const duration = formatDuration(video.durationSeconds);
        const language = kidsVideoLanguage(video);
        return (
          <button
            key={video.id}
            type="button"
            data-video-card
            data-topic={video.topic}
            data-language={language}
            className={video.id === selectedId ? styles.videoCardSelected : styles.videoCard}
            onClick={() => onSelect(video)}
            onKeyDown={(event) => onCardKeyDown(event, index)}
            aria-pressed={video.id === selectedId}
            aria-label={`تشغيل ${video.titleAr} من قناة ${video.publisherName}`}
          >
            <span className={styles.videoThumb}>
              <img src={video.thumbnailUrl} alt="" loading="lazy" />
              <span className={styles.thumbGlow} aria-hidden="true" />
              <span className={styles.thumbBadges}>
                {video.episode ? <b>الحلقة {video.episode}</b> : null}
                {duration ? <em>{duration}</em> : null}
              </span>
              <span className={styles.thumbLanguage} data-language={language}>
                {language === "ar" ? "عربي" : "EN"}
              </span>
              <span className={styles.cardPlay} aria-hidden="true">
                ▶
              </span>
            </span>
            <span className={styles.videoCardBody}>
              <strong>{video.titleAr}</strong>
              <small>{video.series ? `${video.series} · ` : ""}من قناة {video.publisherName}</small>
              <span className={styles.videoCredit}>{KIDS_SOURCE_COPYRIGHT}</span>
            </span>
          </button>
        );
      })}
    </div>
  );

  if (bare) return rail;

  return (
    <section className={styles.videoRow} aria-label={title}>
      <div className={styles.rowHeading}>
        <h3>{title}</h3>
        <span>{videos.length} حلقات</span>
      </div>
      {rail}
    </section>
  );
}
