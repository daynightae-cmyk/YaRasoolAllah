import { BookOpen, Clock, Sparkles } from "lucide-react";
import { ageBandLabel, type KidsStory } from "@/visual-golden/services/kids";
import styles from "./KidsFeaturedStories.module.css";

interface Props {
  /** The single spotlighted adaptation (a real governed-registry record). */
  featured: KidsStory;
  /** A short curated rail of more real registered adaptations. */
  highlights: KidsStory[];
  /** Open one real adaptation in the story theatre. */
  onOpen: (adaptationId: string) => void;
  /** Reveal the full governed shelf/drawer (the existing library). */
  onExploreAll: () => void;
  /** Unique heading id so the band can be mounted in both hub and world. */
  headingId?: string;
  /** Denser layout for the one-screen hub; the full band stays in its world. */
  compact?: boolean;
}

/**
 * Featured story band for the Children's oasis.
 *
 * Every card is a real record from the governed children-adaptation registry
 * (title, illustration plate, hook, age band, reading time): nothing here is
 * invented and no number is printed. The band surfaces the real stories that
 * the live page otherwise keeps behind the collapsed shelf drawer — it is a
 * curated highlight, not a second library.
 */
export function KidsFeaturedStories({
  featured,
  highlights,
  onOpen,
  onExploreAll,
  headingId = "kids-featured-stories-title",
  compact = false,
}: Props) {
  return (
    <section
      className={compact ? `${styles.band} ${styles.compact}` : styles.band}
      data-visual="kids-featured-stories"
      aria-labelledby={headingId}
    >
      <header className={styles.head}>
        <span className={styles.kicker}>
          <Sparkles size={15} aria-hidden="true" /> قصص الأنبياء والسيرة · إنتاج المنصة
        </span>
        <h2 id={headingId}>أبرز القصص للأطفال</h2>
        <p className={styles.hint}>
          حكايات مسجّلة في الفهرس المحكوم. كل بطاقة تفتح الحكاية كاملة في مسرح النور،
          والصور رسوم خاصة بكل قصة ولا تُنسب إلى أي قناة خارجية.
        </p>
      </header>

      <div className={styles.featured}>
        <div className={styles.featureArt}>
          <img src={featured.img} alt="" loading="lazy" decoding="async" />
          <span className={styles.featureBadge}>
            <BookOpen size={13} aria-hidden="true" /> قصة مميزة
          </span>
        </div>
        <div className={styles.featureBody}>
          <h3>{featured.titleAr}</h3>
          <p>{featured.hookAr}</p>
          <div className={styles.meta}>
            <span>{ageBandLabel(featured.ageBand)}</span>
            <span>
              <Clock size={13} aria-hidden="true" /> {featured.readingMinutesLabel}
            </span>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              onClick={() => onOpen(featured.adaptationId)}
              aria-label={`اقرأ الحكاية: ${featured.titleAr}`}
            >
              اقرأ الحكاية
            </button>
            <button
              type="button"
              className={styles.ghost}
              onClick={onExploreAll}
              aria-label="استكشف كل الحكايات المختارة"
            >
              استكشف كل الحكايات
            </button>
          </div>
        </div>
      </div>

      {highlights.length ? (
        <ul className={styles.rail} aria-label="حكايات مختارة">
          {highlights.map((story) => (
            <li key={story.adaptationId} className={styles.cell}>
              <button
                type="button"
                className={styles.card}
                onClick={() => onOpen(story.adaptationId)}
                aria-label={`اقرأ الحكاية: ${story.titleAr}`}
              >
                <span className={styles.poster}>
                  <img src={story.img} alt="" loading="lazy" decoding="async" />
                </span>
                <span className={styles.cardBody}>
                  <strong>{story.titleAr}</strong>
                  <small>
                    {ageBandLabel(story.ageBand)} · {story.readingMinutesLabel}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
