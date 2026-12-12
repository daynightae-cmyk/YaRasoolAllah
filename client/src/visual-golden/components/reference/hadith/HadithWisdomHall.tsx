import { useMemo, type CSSProperties, type ReactNode } from "react";
import {
  BadgeCheck,  BookMarked,
  BookOpen,  Download,
  GitBranch,  Layers,  LibraryBig,  NotebookPen,
  Scale,
  Search,
  Users,  type LucideIcon,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import styles from "./HadithWisdomHall.module.css";

interface Props {
  onArchive: () => void;
  onStudyTools: () => void;
  onNotes: () => void;
  /** The governed archive continues under the hall. */
  children?: ReactNode;
}

interface Gate {
  id: string;
  labelAr: string;
  labelEn: string;
  Icon: LucideIcon;
  art?: string;
  href?: string;
  run?: () => void;
  event?: string;
}

const SCROLL_TARGET = "hadith-corpus-shelf";

function scrollToCorpus(event?: { preventDefault: () => void }) {
  const target = document.getElementById(SCROLL_TARGET);
  if (!target) return;
  event?.preventDefault();
  target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function fire(name: string) {
  window.dispatchEvent(new Event(name));
}

const bottomActions: Array<{
  id: string;
  labelAr: string;
  labelEn: string;
  Icon: LucideIcon;
  href?: string;
  event?: string;
  kind?: "study" | "notes";
}> = [
  { id: "browse", labelAr: "استعراض الأحاديث", labelEn: "Browse Hadiths", Icon: BookOpen, href: "#hadith-corpus-shelf" },
  { id: "search", labelAr: "بحث متقدم", labelEn: "Advanced Search", Icon: Search, event: "yra:hadith-search" },
  { id: "themes", labelAr: "تصفية حسب الموضوع", labelEn: "Filter by Theme", Icon: Layers, event: "yra:hadith-books" },
  { id: "isnad", labelAr: "دراسة الإسناد", labelEn: "Analyze Isnad", Icon: GitBranch, event: "yra:hadith-isnad" },
  { id: "compare", labelAr: "مقارنة الروايات", labelEn: "Compare Narrations", Icon: Scale, kind: "study" },
  { id: "collection", labelAr: "قائمة المفضلة", labelEn: "My Collection", Icon: BookMarked, event: "yra:hadith-bookmarks" },
  { id: "notes", labelAr: "ملاحظات ودراسات", labelEn: "Notes & Studies", Icon: NotebookPen, kind: "notes" },
  { id: "download", labelAr: "تنزيل المصادر الموثقة", labelEn: "Download Authentic Sources", Icon: Download, href: "/data/hadith/index.json" },
];

export function HadithWisdomHall({ onArchive, onStudyTools, onNotes, children }: Props) {
  const lang = useInstitution((state) => state.lang);
  const ar = lang !== "en";

  const gates: Gate[] = useMemo(
    () => [
      { id: "collections", labelAr: "كتب الحديث والمجموعات", labelEn: "Hadith Collections", Icon: LibraryBig, art: "/hadith/ref/gate-collections.jpg", href: "#hadith-corpus-shelf" },
      { id: "narrators", labelAr: "الرواة وسيرهم", labelEn: "Narrators & Biographies", Icon: Users, art: "/hadith/ref/gate-narrators.jpg", href: "/relationships" },
      { id: "verification", labelAr: "التوثيق وصحة الحديث", labelEn: "Authenticity & Verification", Icon: BadgeCheck, art: "/hadith/ref/gate-verification.jpg", run: onArchive },
      { id: "isnad", labelAr: "أسانيد الحديث وسلاسل الرواية", labelEn: "Chains of Narration", Icon: GitBranch, art: "/hadith/ref/gate-isnad.jpg", event: "yra:hadith-isnad" },
      { id: "themes", labelAr: "موضوعات الحديث والأبواب", labelEn: "Topical Themes & Chapters", Icon: Layers, art: "/hadith/ref/gate-themes.jpg", event: "yra:hadith-books" },
      { id: "compare", labelAr: "مقارنة الروايات والاختلافات", labelEn: "Comparison of Narrations", Icon: Scale, art: "/hadith/ref/gate-compare.jpg", run: onStudyTools },
    ],
    [onArchive, onStudyTools],
  );

  return (
    <div className={styles.hall} data-hadith-reference="04-HADITH-HALL" data-lang={ar ? "ar" : "en"} dir={ar ? "rtl" : "ltr"}>
      <div className={styles.scene}>
        <img className={styles.artLeft} src="/hadith/ref/left.jpg" alt="" aria-hidden="true" />
        <img className={styles.artRight} src="/hadith/ref/right.jpg" alt="" aria-hidden="true" />
        <img className={styles.artDesk} src="/hadith/ref/desk.jpg" alt="" aria-hidden="true" />
        <span className={styles.roomArch} aria-hidden="true" />

        <div className={styles.hero}>
          <div className={styles.arch}>
            <span className={styles.archEyebrow}><BookOpen size={16} aria-hidden="true" /> دار الحديث النبوي</span>
            <h1>الحديث الشريف</h1>
            <span className={styles.archSubtitle} lang="en">Hadith Wisdom Hall</span>
            <p className={styles.archTagline}>
              <span>دراسة الحديث النبوي الشريف · رواية · توثيق · فهم · تطبيق</span>
              <span lang="en">Study of the Prophetic Hadith · Narration · Verification · Understanding · Application</span>
            </p>
          </div>

          <ul className={styles.gateRow} aria-label={ar ? "بوابات دار الحديث" : "Hadith hall gates"}>
            {gates.map((gate, index) => {
              const Icon = gate.Icon;
              const style = { "--gate": index } as CSSProperties;
              const body = (
                <>
                  <span
                    className={styles.gateArt}
                    style={gate.art ? { backgroundImage: `url(${gate.art})` } : undefined}
                    aria-hidden="true"
                  />
                  <span className={styles.gateCopy}>
                    <span className={styles.gateIcon} aria-hidden="true"><Icon size={22} /></span>
                    <strong>{gate.labelAr}</strong>
                    <small lang="en">{gate.labelEn}</small>
                  </span>
                </>
              );
              if (gate.href) {
                return (
                  <li key={gate.id} className={styles.gateItem} style={style}>
                    <a
                      href={gate.href}
                      className={styles.gate}
                      data-hadith-gate={gate.id}
                      onClick={gate.href.startsWith("#") ? scrollToCorpus : undefined}
                    >
                      {body}
                    </a>
                  </li>
                );
              }
              return (
                <li key={gate.id} className={styles.gateItem} style={style}>
                  <button
                    type="button"
                    className={styles.gate}
                    data-hadith-gate={gate.id}
                    onClick={() => {
                      gate.run?.();
                      if (gate.event) {
                        scrollToCorpus();
                        fire(gate.event);
                      }
                    }}
                  >
                    {body}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <nav className={styles.actionBar} aria-label={ar ? "أدوات دار الحديث" : "Hadith hall tools"}>
          {bottomActions.map((action) => {
            const Icon = action.Icon;
            const content = (
              <>
                <Icon size={19} aria-hidden="true" />
                <span>
                  <strong>{ar ? action.labelAr : action.labelEn}</strong>
                  <small>{ar ? action.labelEn : action.labelAr}</small>
                </span>
              </>
            );
            if (action.href) {
              return (
                <a
                  key={action.id}
                  href={action.href}
                  className={styles.action}
                  data-hadith-action={action.id}
                  onClick={action.href.startsWith("#") ? scrollToCorpus : undefined}
                  {...(action.id === "download" ? { download: "hadith-corpus-index.json" } : {})}
                >
                  {content}
                </a>
              );
            }
            const event = action.event;
            return (
              <button
                key={action.id}
                type="button"
                className={styles.action}
                data-hadith-action={action.id}
                onClick={() => {
                  if (event) {
                    scrollToCorpus();
                    fire(event);
                    return;
                  }
                  if (action.kind === "study") onStudyTools();
                  else onNotes();
                }}
              >
                {content}
              </button>
            );
          })}
        </nav>
      </div>

      {children ? <div className={styles.stage}>{children}</div> : null}
    </div>
  );
}

export { scrollToCorpus };
