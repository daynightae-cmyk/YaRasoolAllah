import { BookOpen, Sparkles, Users, Utensils } from "lucide-react";
import styles from "./KidsFamilyActivities.module.css";

interface Props {
  /** Open the existing «أنشطة للعائلة» local tool (the interactive version). */
  onOpenFamily: () => void;
  /** Unique heading id so the band can be mounted in both hub and world. */
  headingId?: string;
  /** Denser layout for the one-screen hub; the full band stays in its world. */
  compact?: boolean;
}

interface FamilyPrompt {
  id: string;
  title: string;
  hint: string;
  Icon: typeof BookOpen;
}

/**
 * Weekly family-activity suggestions.
 *
 * Plain, non-claiming editorial copy: generic shared-time prompts only — no
 * scripture, no hadith, no attribution and no invented counts. The interactive
 * version of these ideas already lives in the local «أنشطة للعائلة» tool, which
 * this row links to; the row therefore adds a visible editorial surface without
 * duplicating any data or making a factual claim.
 */
const WEEKLY_ACTIVITIES: FamilyPrompt[] = [
  {
    id: "reading-hour",
    title: "ساعة القراءة العائلية",
    hint: "اختاروا كتابًا مناسبًا واقرؤوا معًا بصوت هادئ، ثم تحدّثوا عمّا أعجبكم.",
    Icon: BookOpen,
  },
  {
    id: "cook-together",
    title: "نطبخ معًا",
    hint: "وزّعوا مهمة بسيطة على كل فرد، ليتعلّم الأطفال التعاون والصبر.",
    Icon: Utensils,
  },
  {
    id: "weekend-walk",
    title: "نزهة نهاية الأسبوع",
    hint: "اخرجوا لمكان مفتوح واسألوا الأطفال عمّا لاحظوه وتعلّموه.",
    Icon: Sparkles,
  },
  {
    id: "table-talk",
    title: "مائدة الحوار",
    hint: "اجعلوا للجلسة سؤالًا واحدًا يجيب عنه الجميع بهدوء واحترام.",
    Icon: Users,
  },
];

export function KidsFamilyActivities({
  onOpenFamily,
  headingId = "kids-family-activities-title",
  compact = false,
}: Props) {
  return (
    <section
      className={compact ? `${styles.band} ${styles.compact}` : styles.band}
      data-visual="kids-family-activities"
      aria-labelledby={headingId}
    >
      <header className={styles.head}>
        <div>
          <span className={styles.kicker}>
            <Users size={15} aria-hidden="true" /> أفكار لوقت مشترك
          </span>
          <h2 id={headingId}>أنشطة عائلية مقترحة</h2>
        </div>
        <button type="button" className={styles.cta} onClick={onOpenFamily}>
          افتح أنشطة العائلة
        </button>
      </header>

      <ul className={styles.grid} aria-label="أنشطة عائلية مقترحة">
        {WEEKLY_ACTIVITIES.map(({ id, title, hint, Icon }) => (
          <li key={id} className={styles.card}>
            <span className={styles.icon} aria-hidden="true">
              <Icon size={18} />
            </span>
            <strong>{title}</strong>
            <p>{hint}</p>
          </li>
        ))}
      </ul>

      <p className={styles.note}>
        أفكار عامة اختيارية للوقت المشترك — بدون إنترنت. النسخة التفاعلية داخل «أنشطة للعائلة»،
        والإرشاد الديني يبقى بمراجعة الوالدين.
      </p>
    </section>
  );
}
