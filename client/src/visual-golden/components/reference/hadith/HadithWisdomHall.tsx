import { useMemo, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import {
  BadgeCheck,
  Bell,
  BookMarked,
  BookOpen,
  Compass,
  Download,
  GitBranch,
  Home,
  Layers,
  Library,
  LibraryBig,
  MoonStar,
  NotebookPen,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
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

const navItems = [
  { labelAr: "الرئيسية", labelEn: "Home", href: "/", Icon: Home },
  { labelAr: "المكتبة", labelEn: "Library", href: "/library", Icon: Library },
  { labelAr: "الحديث الشريف", labelEn: "Hadith Wisdom Hall", href: "/hadith", Icon: BookOpen, active: true },
  { labelAr: "المخطوطات", labelEn: "Manuscripts", href: "/digital-library", Icon: BookMarked },
  { labelAr: "خزانة المصادر", labelEn: "Source Archive", href: "/sources", Icon: LibraryBig },
  { labelAr: "التحقق والتوثيق", labelEn: "Verification", href: "/sources", Icon: ShieldCheck },
];

const sideItems = [
  { labelAr: "الرئيسية", labelEn: "Home", href: "/", Icon: Home },
  { labelAr: "السيرة النبوية", labelEn: "The Seerah", href: "/seerah", Icon: Sparkles },
  { labelAr: "القرآن الكريم", labelEn: "The Quran", href: "/quran", Icon: BookOpen },
  { labelAr: "الحديث الشريف", labelEn: "Hadith", href: "/hadith", Icon: BookMarked, active: true },
  { labelAr: "الأطلس التفاعلي", labelEn: "Interactive Atlas", href: "/atlas", Icon: Compass },
  { labelAr: "الغزوات", labelEn: "The Battles", href: "/seerah/database", Icon: ShieldCheck },
  { labelAr: "الخط الزمني", labelEn: "Timeline", href: "/seerah/database", Icon: Layers },
  { labelAr: "الشخصيات", labelEn: "Personalities", href: "/relationships", Icon: Users },
  { labelAr: "المكتبة", labelEn: "The Library", href: "/library", Icon: Library },
  { labelAr: "خزانة المصادر", labelEn: "Source Archive", href: "/sources", Icon: LibraryBig },
  { labelAr: "عالم الأطفال", labelEn: "Islamic Kids", href: "/kids", Icon: Sparkles },
  { labelAr: "رحلة اليوم", labelEn: "Today's Journey", href: "/daily", Icon: MoonStar },
];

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
  const setLang = useInstitution((state) => state.setLang);
  const theme = useInstitution((state) => state.theme);
  const setTheme = useInstitution((state) => state.setTheme);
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

        <header className={styles.topbar}>
          <Link href="/" className={styles.brand} aria-label="YaRasoolAllah — The Living Seerah">
            <span className={styles.crest} aria-hidden="true">
              <svg viewBox="0 0 40 46" role="presentation">
                <defs>
                  <linearGradient id="hadith-crest-gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffe8ae" />
                    <stop offset="0.55" stopColor="#d8a838" />
                    <stop offset="1" stopColor="#8a5f18" />
                  </linearGradient>
                </defs>
                <path d="M20 2 36 12v22L20 44 4 34V12Z" fill="rgba(6,32,27,0.85)" stroke="url(#hadith-crest-gold)" strokeWidth="1.6" />
                <path d="M20 12c-4.4 0-8 3.4-8 7.6 0 2.4 1.1 4.5 2.9 5.9-1.9 0.8-3.3 2.6-3.6 4.8h17.4c-0.3-2.2-1.7-4-3.6-4.8A7.6 7.6 0 0 0 28 19.6C28 15.4 24.4 12 20 12Z" fill="url(#hadith-crest-gold)" />
                <path d="M25.4 8.2a3.1 3.1 0 1 0 0.5 5.2 2.5 2.5 0 1 1 0-5.2Z" fill="#f5dc9a" />
              </svg>
            </span>
            <span className={styles.brandText}>
              <strong>YA RASOOL ALLAH</strong>
              <span className={styles.sallallahu}>ﷺ</span>
              <small>The Living Seerah</small>
            </span>
          </Link>

          <nav className={styles.topNav} aria-label={ar ? "التنقل العلوي" : "Primary navigation"}>
            {navItems.map((item) => {
              const Icon = item.Icon;
              return (
                <Link
                  key={`${item.labelEn}-${item.href}`}
                  href={item.href}
                  className={item.active ? styles.topLinkOn : styles.topLink}
                  aria-current={item.active ? "page" : undefined}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>
                    {ar ? item.labelAr : item.labelEn}
                    {item.active ? <small>{ar ? "دار الحديث" : "Hadith Wisdom Hall"}</small> : null}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.iconButton}
              aria-label={ar ? "بحث في المتن" : "Search the corpus"}
              onClick={() => { scrollToCorpus(); fire("yra:hadith-search"); }}
            >
              <Search size={17} aria-hidden="true" />
            </button>
            <Link href="/daily-reminders" className={styles.iconButton} aria-label={ar ? "التنبيهات" : "Reminders"}>
              <Bell size={17} aria-hidden="true" />
            </Link>
            <Link href="/dashboard" className={styles.avatar} aria-label={ar ? "حسابي" : "My account"}>
              <UserRound size={17} aria-hidden="true" />
            </Link>
            <button type="button" className={styles.langButton} onClick={() => setLang(ar ? "en" : "ar")} aria-label={ar ? "Switch to English" : "التبديل إلى العربية"}>
              {ar ? "EN" : "ع"}
            </button>
            <button type="button" className={styles.iconButton} onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={ar ? "تبديل السمة" : "Toggle theme"}>
              <MoonStar size={17} aria-hidden="true" />
            </button>
          </div>
        </header>

        <aside className={styles.sidebar} aria-label={ar ? "أقسام الحديث" : "Hadith sections"}>
          <nav>
            {sideItems.map((item) => {
              const Icon = item.Icon;
              return (
                <Link
                  key={`${item.labelEn}-${item.href}`}
                  href={item.href}
                  className={item.active ? styles.sideLinkOn : styles.sideLink}
                  aria-current={item.active ? "page" : undefined}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{ar ? item.labelAr : item.labelEn}</span>
                </Link>
              );
            })}
          </nav>
          <span className={styles.sideOrnament} aria-hidden="true">
            <svg viewBox="0 0 60 60" role="presentation">
              <path d="M6 52c0-16 10-30 24-38 14 8 24 22 24 38Z" fill="none" stroke="rgba(216,168,56,0.45)" strokeWidth="1.4" />
              <path d="M14 52c0-12 7-23 16-30 9 7 16 18 16 30Z" fill="none" stroke="rgba(216,168,56,0.3)" strokeWidth="1" />
              <circle cx="30" cy="34" r="3" fill="rgba(216,168,56,0.6)" />
            </svg>
          </span>
        </aside>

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
