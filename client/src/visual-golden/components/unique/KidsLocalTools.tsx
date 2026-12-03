/**
 * Kids local tools — the five "أنشطة وتحديات / دليل الوالدين" cards that were
 * previously disabled "قيد الإعداد".
 *
 * Every tool here is a real, working, local-only surface (no network, no
 * server state), matching the "Activities — local tools only" framing of the
 * page. Content is platform-authored, safe for children, and never claims
 * scholarly approval or a safety certificate. It reuses the exact accessible
 * modal contract as ColoringStudio / KidsQuizGarden (focus entry, trap,
 * Escape, focus restoration). Local progress (a completed challenge, a
 * finished craft, copied template) persists to localStorage only and is
 * never presented as a religious measure.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  ListChecks,
  Palette,
  Scissors,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import styles from "./unique.module.css";

export type KidsLocalToolId =
  | "craft"
  | "challenge"
  | "tips"
  | "family"
  | "templates";

interface Props {
  tool: KidsLocalToolId;
  onClose: () => void;
  /** Report local completion events so the page footer can stay truthful. */
  onEvent?: (event: "craftDone" | "challengeDone" | "templateCopied") => void;
}

/* ---------------------------------------------------------------------------
 * Shared accessible modal shell (same contract as ColoringStudio / quiz).
 * ------------------------------------------------------------------------- */

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.hidden && element.getAttribute("aria-hidden") !== "true",
  );
}

function useDialogFocus(dialogRef: React.RefObject<HTMLDivElement | null>, closeDialog: () => void) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFrame = window.requestAnimationFrame(() => {
      const firstFocusable = getFocusableElements(dialog)[0];
      (firstFocusable ?? dialog).focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeDialog();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      const focusIsOutside = !(activeElement instanceof Node) || !dialog.contains(activeElement);
      if (event.shiftKey && (activeElement === first || focusIsOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeElement === last || focusIsOutside)) {
        event.preventDefault();
        first.focus();
      }
    };

    const keepFocusInside = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || dialog.contains(target)) return;
      const firstFocusable = getFocusableElements(dialog)[0];
      (firstFocusable ?? dialog).focus();
    };

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("focusin", keepFocusInside, true);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("focusin", keepFocusInside, true);
      if (opener?.isConnected) opener.focus();
    };
  }, [dialogRef, closeDialog]);
}

/* ---------------------------------------------------------------------------
 * Local persistence helpers (fail-closed, JSON, string-keyed).
 * ------------------------------------------------------------------------- */

const CRAFT_DONE_KEY = "kids-local-craft-done-v1";
const CHALLENGE_KEY = "kids-local-challenge-v1";
const TIPS_READ_KEY = "kids-local-tips-read-v1";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Local-only: storage may be unavailable (private mode). State stays in-memory.
  }
}

/**
 * Read-only access to local progress so the page footer can show measured
 * (not fabricated) counts. These mirror exactly what the tools persist.
 */
export function kidsCraftDoneCount(): number {
  const done = readJson<string[]>(CRAFT_DONE_KEY, []);
  return Array.isArray(done) ? done.length : 0;
}

export function kidsChallengeStreak(): number {
  const challenge = readJson<{ date: string; completed: boolean; streak: number }>(CHALLENGE_KEY, {
    date: "",
    completed: false,
    streak: 0,
  });
  return typeof challenge.streak === "number" && challenge.streak >= 0 ? challenge.streak : 0;
}

/** Deterministic "today" (YYYY-MM-DD) in the device's local timezone. */
function todayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Small stable hash → index, so the same challenge is chosen for the whole day. */
function hashIndex(key: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return h % mod;
}

/* ---------------------------------------------------------------------------
 * Content — platform-authored, safe, no depiction, no scholarly claim.
 * ------------------------------------------------------------------------- */

interface CraftCard {
  id: string;
  title: string;
  age: string;
  materials: string[];
  steps: string[];
}

const CRAFT_CARDS: CraftCard[] = [
  {
    id: "lantern",
    title: "فانوس ورقي للزينة",
    age: "6-8",
    materials: ["ورق ملوّن", "قصّاص", "شريط لاصق", "قلم"],
    steps: [
      "ارسم شكل الفانوس على الورق ثم قصّه.",
      "اطوِ الجوانب لعمل شكل أسطواني وبلّغ الأطراف.",
      "لصق الأطراف بشريط لاصق وافتح فتحة صغيرة في الأسفل.",
    ],
  },
  {
    id: "crescent",
    title: "حبل من هلال ورقي",
    age: "6-8",
    materials: ["ورق ملوّن", "قصّاص", "غراء", "خيط"],
    steps: [
      "قصّ خمسة أشكال هلال بألوان مختلفة.",
      "اربط خيطًا عبر الهلال الأول ثم غيره بالترتيب.",
      "اعلقها لتزيين غرفة المعيشة.",
    ],
  },
  {
    id: "adhkar-bookmark",
    title: "علامة كتاب للأذكار",
    age: "9-12",
    materials: ["ورق مقوّى", "قلم", "ملصقات"],
    steps: [
      "اعمل شريطًا رفيعًا من الورق المقوّى.",
      "اكتب عليه ذكرك المفضّل أو دعاءً تحبه.",
      "زيّنه بالملصقات وحافظ عليه في كتابك.",
    ],
  },
  {
    id: "calligraphy",
    title: "اسمي بالخط العربي",
    age: "9-12",
    materials: ["ورق", "قلم", "قلم حبر"],
    steps: [
      "ارسم شبكة خطوط خفيفة على الورق.",
      "اكتب اسمك حرفًا حرفًا على الشبكة.",
      "ارسم الجملة كاملة ثم زيّن الحواف.",
    ],
  },
  {
    id: "mobile",
    title: "نجمة معلقة",
    age: "13-15",
    materials: ["ورق ملوّن", "قصّاص", "خيط", "سلك رفيع"],
    steps: [
      "قصّ نجومًا بأحجام مختلفة.",
      "علّق النجوم على أسلاك بأطوال متباينة.",
      "اعلقها لتزيين نافذة أو حائط.",
    ],
  },
  {
    id: "frame",
    title: "إطار تذكّري",
    age: "13-15",
    materials: ["صندوق كرتوني", "قلم", "ورق ملوّن"],
    steps: [
      "اعمل إطارًا من الصندوق الكرتوني.",
      "اكتب داخله اسمًا أو جملة تحبّها.",
      "زيّن الحواف وارفعه على الحائط.",
    ],
  },
];

interface Challenge {
  id: string;
  text: string;
}

const CHALLENGES: Challenge[] = [
  { id: "smile", text: "ابتسم وقل سلامًا لعشرة أشخاص اليوم." },
  { id: "help-home", text: "ساعد في مهمة داخل البيت دون أن يُطلب منك." },
  { id: "dua", text: "قل دعاء الطعام قبل كل وجبة اليوم." },
  { id: "arabic-word", text: "تعلّم كلمة عربية جديدة واستخدمها مرة." },
  { id: "thank", text: "عبّر عن شكرك لشخص ساعدك اليوم." },
  { id: "read", text: "اقرأ صفحة واحدة من كتاب تحبه." },
  { id: "patience", text: "تذكّر أن تكون صبورًا في موقف واحد اليوم." },
  { id: "help-friend", text: "ساعد أخًا أو صديقًا في أمر صغير." },
  { id: "tidy", text: "رتّب غرفتك أو مكان عملك." },
  { id: "kind", text: "اطلب مشورة شخص أكبر منك في شيء لم تفهمه." },
];

interface Tip {
  id: string;
  title: string;
  body: string;
}

const TIPS: Tip[] = [
  {
    id: "story",
    title: "ابدأ بيوم القصة",
    body: "خصص وقتًا قصيرًا قبل النوم لقصّة أو حوار هادئ. هذا يربط القيم اليومية بلحظة آمنة يحبّها الطفل.",
  },
  {
    id: "model",
    title: "كن قدوة لا مُجبرًا",
    body: "الأطفال يتعلمون ما يرونه أكثر مما يُقال لهم. أظهر العادات التي تحبّها دون أن تُفرَض بالقوّة.",
  },
  {
    id: "praise-effort",
    title: "مدح الجهد لا النتيجة",
    body: "عندما يكمل طفلك مهمة، مدح مجهوده وصبره لا النتيجة وحدها. هذا يبني دافعية داخلية.",
  },
  {
    id: "screen",
    title: "اتفاق على الشاشة",
    body: "حددوا معًا وقت الشاشة بدل أن يُفرَض من طرف واحد. الطفل المشارك في القرار يلتزم به أفضل.",
  },
  {
    id: "question",
    title: "سؤال اليوم",
    body: "انهِ كل يوم بسؤال بسيط: «ماذا تعلّمت اليوم؟». يعوّد الطفل على التأمل والتعبير.",
  },
  {
    id: "mistakes",
    title: "اجعل الأخطاء فرصة",
    body: "عندما يخطئ الطفل، انتبه لما تعلّمه بدل أن تعاقبه. خطأ صغير متكرر أقل ضررًا من خوف كبير.",
  },
  {
    id: "routine",
    title: "روتين ثابت",
    body: "روتين بسيط متكرر (صلاة، وضوء، أذكار) يطمئن الطفل أكثر من قواعد كثيرة متغيّرة.",
  },
];

interface FamilyActivity {
  id: string;
  title: string;
  time: string;
  description: string;
}

const FAMILY_ACTIVITIES: FamilyActivity[] = [
  {
    id: "story-circle",
    title: "حلقة قصة عائلية",
    time: "10 دقائق",
    description: "اجلسوا في حلقة ودوروا بحيث يروي كل شخص جزءًا. يعلّم الترتيب والإصغاء.",
  },
  {
    id: "dua-meal",
    title: "دعاء الطعام معًا",
    time: "دقيقتان",
    description: "قبل الأكل، دعوا معًا ليقرأ كل واحد دعاء. يربط الألفة بذكر الله.",
  },
  {
    id: "letter-race",
    title: "سباق حروف",
    time: "15 دقيقة",
    description: "اكتبوا حرفًا عربيًا على ورقة، ومن يجمع الكلمات المرتبطة به يسبق.",
  },
  {
    id: "outing",
    title: "نزهة نهاية الأسبوع",
    time: "نصف يوم",
    description: "اختر مكانًا (حديقة، سوق، مكتبة) واسألوا الأطفال ماذا تعلّموا هناك.",
  },
  {
    id: "cook",
    title: "نطبخ معًا",
    time: "30 دقيقة",
    description: "مهمة بسيطة (غسل، تقطيع) وكل واحد على جزء. تعلّمون التعاون والصبر.",
  },
  {
    id: "adhkar-night",
    title: "أذكار خفيفة",
    time: "خمس دقائق",
    description: "قبل النوم، رتّلوا معًا ذكركم المفضّل بصوت هادئ. لحظة هدوء مشتركة.",
  },
];

interface Template {
  id: string;
  title: string;
  description: string;
  text: string;
}

const TEMPLATES: Template[] = [
  {
    id: "adhkar-checklist",
    title: "قائمة أذكار الصباح والمساء",
    description: "قائمة مختصرة تُملى على ورقة وتتتبّع يوميًا.",
    text: [
      "أذكار الصباح والمساء",
      "",
      "صباحًا ☐  مساءً ☐",
      "سبحان الله (33)        ☐        ☐",
      "الحمد لله (33)          ☐        ☐",
      "الله أكبر (34)          ☐        ☐",
      "لا إله إلا الله وحده لا شريك له   ☐  ☐",
      "أستغفر الله (10)         ☐        ☐",
      "",
      "نسخة من المنصة — مراجعة ولي الأمر قبل الحفظ.",
    ].join("\n"),
  },
  {
    id: "ayah-tracker",
    title: "جدول حفظ آية يوميًا",
    description: "سجلّ بسيط لتتبّع آية واحدة في اليوم.",
    text: [
      "حفظ آية كل يوم",
      "",
      "اليوم      | الآية   | مرّات التكرار",
      "__________  | ______  | ☐ ☐ ☐",
      "__________  | ______  | ☐ ☐ ☐",
      "__________  | ______  | ☐ ☐ ☐",
      "__________  | ______  | ☐ ☐ ☐",
      "",
      "نسخة من المنصة — مراجعة ولي الأمر.",
    ].join("\n"),
  },
  {
    id: "home-dua",
    title: "قائمة دعاء المنزل",
    description: "أدعية مختصرة لذكرها في مواقف البيت.",
    text: [
      "دعاء المنزل",
      "",
      "عند الدخول:   ☐",
      "عند الخروج:    ☐",
      "قبل النوم:     ☐",
      "عند الاستيقاظ:  ☐",
      "",
      "نسخة من المنصة — مراجعة ولي الأمر قبل الحفظ.",
    ].join("\n"),
  },
  {
    id: "goals-card",
    title: "بطاقة أهداف الشهر",
    description: "أهداف شخصية يختارها الطفل ويسعى إليها.",
    text: [
      "أهدافي هذا الشهر",
      "",
      "هدف 1: ______________",
      "هدف 2: ______________",
      "هدف 3: ______________",
      "",
      "سبب اختياري: ______________",
      "نسخة من المنصة — مراجعة ولي الأمر.",
    ].join("\n"),
  },
];

const TOOL_META: Record<
  KidsLocalToolId,
  { title: string; subtitle: string; Icon: typeof Palette }
> = {
  craft: { title: "اصنعها بنفسك", subtitle: "أفكار يدوية محليّة — بدون إنترنت", Icon: Scissors },
  challenge: { title: "تحدي اليوم", subtitle: "تحدٍّ واحد يومي — محلي فقط", Icon: Star },
  tips: { title: "نصائح للأهل", subtitle: "إرشاد عام — ليس شهادة", Icon: Sparkles },
  family: { title: "أنشطة للعائلة", subtitle: "أفكار لوقت مشترك", Icon: Users },
  templates: { title: "قوالب مفيدة", subtitle: "انسخها وطبعها أو استخدمها", Icon: ListChecks },
};

/* ---------------------------------------------------------------------------
 * Tool views
 * ------------------------------------------------------------------------- */

function CraftView({
  onEvent,
}: {
  onEvent?: (e: "craftDone" | "challengeDone" | "templateCopied") => void;
}) {
  const [done, setDone] = useState<string[]>(() => readJson<string[]>(CRAFT_DONE_KEY, []));
  const [active, setActive] = useState<string>(CRAFT_CARDS[0].id);
  const card = CRAFT_CARDS.find((c) => c.id === active) ?? CRAFT_CARDS[0];
  const isDone = done.includes(card.id);

  const toggleDone = () => {
    setDone((prev) => {
      const next = prev.includes(card.id)
        ? prev.filter((id) => id !== card.id)
        : [...prev, card.id];
      writeJson(CRAFT_DONE_KEY, next);
      return next;
    });
    if (!isDone) onEvent?.("craftDone");
  };

  return (
    <div className={styles.toolList}>
      <div className={styles.toolChips} role="group" aria-label="اختر فكرة">
        {CRAFT_CARDS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`${styles.toolChip} ${c.id === active ? styles.toolChipOn : ""}`}
            aria-pressed={c.id === active}
            onClick={() => setActive(c.id)}
          >
            {done.includes(c.id) ? <Check size={13} aria-hidden="true" /> : null}
            {c.title}
          </button>
        ))}
      </div>

      <div className={styles.toolBody} data-visual="kids-local-craft">
        <p className={styles.toolMeta}>
          {card.age} سنوات · {card.materials.length} أدوات
        </p>
        <h3>المواد</h3>
        <ul className={styles.toolUl}>
          {card.materials.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <h3>الخطوات</h3>
        <ol className={styles.toolOl}>
          {card.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
        <button
          type="button"
          className={isDone ? "btn-gold" : "btn-outline"}
          onClick={toggleDone}
          aria-pressed={isDone}
        >
          {isDone ? (
            <>
              <Check size={15} aria-hidden="true" /> أكملتها — اضغط للإلغاء
            </>
          ) : (
            "أنا أكملتُها"
          )}
        </button>
      </div>
      <p className={styles.toolFootnote}>
        {done.length} من {CRAFT_CARDS.length} أفكار مكتملة محليًا · بدون إنترنت
      </p>
    </div>
  );
}

function ChallengeView({
  onEvent,
}: {
  onEvent?: (e: "craftDone" | "challengeDone" | "templateCopied") => void;
}) {
  const today = todayKey();
  const [saved, setSaved] = useState<{ date: string; completed: boolean; streak: number }>(() =>
    readJson<{ date: string; completed: boolean; streak: number }>(CHALLENGE_KEY, {
      date: "",
      completed: false,
      streak: 0,
    }),
  );

  // New day → reset completion, keep streak.
  const effective = useMemo(() => {
    if (saved.date === today) return { completed: saved.completed, streak: saved.streak };
    return { completed: false, streak: saved.streak };
  }, [saved, today]);

  const challenge = CHALLENGES[hashIndex(today, CHALLENGES.length)];

  const toggleComplete = () => {
    const nowCompleted = !effective.completed;
    const nextStreak = nowCompleted
      ? effective.streak + (saved.date === "" ? 1 : 0)
      : effective.streak;
    setSaved({ date: today, completed: nowCompleted, streak: nextStreak });
    writeJson(CHALLENGE_KEY, { date: today, completed: nowCompleted, streak: nextStreak });
    if (nowCompleted) onEvent?.("challengeDone");
  };

  return (
    <div className={styles.toolList} data-visual="kids-local-challenge">
      <p className={styles.toolMeta}>التاريخ: {today}</p>
      <div className={styles.challengeCard}>
        <p className={styles.challengeText}>{challenge.text}</p>
        <button
          type="button"
          className={effective.completed ? "btn-gold" : "btn-outline"}
          onClick={toggleComplete}
          aria-pressed={effective.completed}
        >
          {effective.completed ? (
            <>
              <Check size={15} aria-hidden="true" /> اكتمل — اضغط للإلغاء
            </>
          ) : (
            "أنجزته اليوم"
          )}
        </button>
      </div>
      <p className={styles.toolFootnote} aria-live="polite">
        {effective.streak > 0 ? `يوم متتابع: ${effective.streak}` : "يومك الأول على هذا الجهاز"} · محلي فقط
      </p>
    </div>
  );
}

function TipsView() {
  const [read, setRead] = useState<string[]>(() => readJson<string[]>(TIPS_READ_KEY, []));
  const [active, setActive] = useState<string>(TIPS[0].id);
  const tip = TIPS.find((t) => t.id === active) ?? TIPS[0];
  const isRead = read.includes(tip.id);

  const markRead = () => {
    if (isRead) return;
    const next = [...read, tip.id];
    setRead(next);
    writeJson(TIPS_READ_KEY, next);
  };

  return (
    <div className={styles.toolList}>
      <div className={styles.toolChips} role="group" aria-label="اختر نصيحة">
        {TIPS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.toolChip} ${t.id === active ? styles.toolChipOn : ""}`}
            aria-pressed={t.id === active}
            onClick={() => setActive(t.id)}
          >
            {read.includes(t.id) ? <Check size={13} aria-hidden="true" /> : null}
            {t.title}
          </button>
        ))}
      </div>
      <div className={styles.toolBody} data-visual="kids-local-tips">
        <h3>{tip.title}</h3>
        <p>{tip.body}</p>
        <button type="button" className={isRead ? "btn-gold" : "btn-outline"} onClick={markRead}>
          {isRead ? (
            <>
              <Check size={15} aria-hidden="true" /> تمت قراءتها
            </>
          ) : (
            "قرأتُها"
          )}
        </button>
      </div>
      <p className={styles.toolFootnote}>
        {read.length} من {TIPS.length} نصائح مقروءة محليًا · إرشاد عام وليس شهادة علمية
      </p>
    </div>
  );
}

function FamilyView() {
  const [active, setActive] = useState<string>(FAMILY_ACTIVITIES[0].id);
  const item = FAMILY_ACTIVITIES.find((a) => a.id === active) ?? FAMILY_ACTIVITIES[0];
  return (
    <div className={styles.toolList} data-visual="kids-local-family">
      <div className={styles.toolChips} role="group" aria-label="اختر نشاطًا">
        {FAMILY_ACTIVITIES.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`${styles.toolChip} ${a.id === active ? styles.toolChipOn : ""}`}
            aria-pressed={a.id === active}
            onClick={() => setActive(a.id)}
          >
            {a.title}
          </button>
        ))}
      </div>
      <div className={styles.toolBody}>
        <p className={styles.toolMeta}>
          {item.title} · {item.time}
        </p>
        <h3>كيفية التنفيذ</h3>
        <p>{item.description}</p>
      </div>
      <p className={styles.toolFootnote}>أفكار اختيارية لوقت مشترك — بدون إنترنت</p>
    </div>
  );
}

function TemplatesView({
  onEvent,
}: {
  onEvent?: (e: "craftDone" | "challengeDone" | "templateCopied") => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [active, setActive] = useState<string>(TEMPLATES[0].id);
  const template = TEMPLATES.find((t) => t.id === active) ?? TEMPLATES[0];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(template.text);
      setCopied(template.id);
      onEvent?.("templateCopied");
      window.setTimeout(() => setCopied((cur) => (cur === template.id ? null : cur)), 1800);
    } catch {
      // Clipboard may be blocked; user can select + copy manually.
      setCopied(null);
    }
  };

  return (
    <div className={styles.toolList} data-visual="kids-local-templates">
      <div className={styles.toolChips} role="group" aria-label="اختر قالبًا">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.toolChip} ${t.id === active ? styles.toolChipOn : ""}`}
            aria-pressed={t.id === active}
            onClick={() => setActive(t.id)}
          >
            {t.title}
          </button>
        ))}
      </div>
      <div className={styles.toolBody}>
        <h3>{template.title}</h3>
        <p>{template.description}</p>
        <pre className={styles.toolPre} dir="rtl">
          {template.text}
        </pre>
        <button type="button" className={copied === template.id ? "btn-gold" : "btn-outline"} onClick={copy}>
          {copied === template.id ? (
            <>
              <Check size={15} aria-hidden="true" /> تم النسخ
            </>
          ) : (
            <>
              <Copy size={15} aria-hidden="true" /> انسخ القالب
            </>
          )}
        </button>
      </div>
      <p className={styles.toolFootnote}>انسخه وطبعه أو استخدمه على جهازك · نسخة من المنصة</p>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Public component
 * ------------------------------------------------------------------------- */

export function KidsLocalTool({ tool, onClose, onEvent }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const closeDialog = useCallback(() => closeRef.current(), []);

  useDialogFocus(dialogRef, closeDialog);

  const { title, subtitle, Icon } = TOOL_META[tool];

  return (
    <div className={styles.studio}>
      <div
        ref={dialogRef}
        className={`${styles.board} ${styles.toolBoard}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kids-local-tool-title"
        tabIndex={-1}
      >
        <div className={styles.studioHead}>
          <h2 id="kids-local-tool-title" className="gold-text">
            <Icon size={18} aria-hidden="true" /> {title}
          </h2>
          <button type="button" className="btn-outline" onClick={closeDialog} aria-label={`إغلاق ${title}`}>
            <X size={16} /> إغلاق
          </button>
        </div>
        <p className={styles.toolSubtitle}>{subtitle}</p>

        {tool === "craft" ? <CraftView onEvent={onEvent} /> : null}
        {tool === "challenge" ? <ChallengeView onEvent={onEvent} /> : null}
        {tool === "tips" ? <TipsView /> : null}
        {tool === "family" ? <FamilyView /> : null}
        {tool === "templates" ? <TemplatesView onEvent={onEvent} /> : null}
      </div>
    </div>
  );
}
