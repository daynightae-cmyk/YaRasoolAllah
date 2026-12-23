import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Home,
  BookOpen,
  BookMarked,
  ScrollText,
  Map,
  Library,
  Users,
  Moon,
  Headphones,
  X,
  Heart,
  StickyNote,
  Route,
  Search,
  Archive,
  Clapperboard,
  Landmark,
  Shield,
  type LucideIcon,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import {
  INSTITUTION_NAVIGATION_WINGS,
  INSTITUTION_WINGS,
  isNavigationWingActive,
  type InstitutionWingId,
} from "@/visual-golden/lib/institution/workspace";
import { t } from "@/visual-golden/lib/i18n";
import styles from "./shell.module.css";

const WING_ICONS: Record<InstitutionWingId, LucideIcon> = {
  home: Home,
  library: Library,
  seerah: BookOpen,
  hadith: Library,
  quran: BookMarked,
  atlas: Map,
  kids: Users,
  daily: Moon,
  audio: Headphones,
  mihrab: Landmark,
  media: Clapperboard,
  basirah: Search,
  sources: Archive,
  practice: ScrollText,
  reference: ScrollText,
  fortress: Shield,
};

interface Props {
  open: boolean;
  onClose: () => void;
  onReplaySplash?: () => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Platform-grade sidebar with elegant entrance fade, smooth close, glow accents, and no layout shift.
 * Uses pure React state/animations for maximum performance and accessibility.
 */
export function InstitutionSidebar({ open, onClose, onReplaySplash }: Props) {
  const [pathname] = useLocation();
  const lang = useInstitution((state) => state.lang);
  const setPanel = useInstitution((state) => state.setPanel);
  const sidebarRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [fadeOpacity, setFadeOpacity] = useState(open ? 0 : 1);
  useEffect(() => {
    const cancelled = false;
    if (open) {
      requestAnimationFrame(() => {
        if (!cancelled) {
          setFadeOpacity(1);
          previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          requestAnimationFrame(() => closeButtonRef.current?.focus());
          setTimeout(() => setFadeOpacity(1), 80);
        }
      });
    } else {
      setFadeOpacity(0);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    }
  }, [onClose, open]);

  return (
    <>
      <div className={`${styles.overlay} ${open ? styles.overlayOpen : ""}`} onClick={onClose} aria-hidden="true" />
      <aside
        ref={sidebarRef}
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}
        aria-label={lang === "ar" ? "أجنحة المؤسسة" : "Institution wings"}
        role="dialog"
        aria-modal={open ? true : undefined}
        style={{ opacity: fadeOpacity }}
      >
        <header className={styles.logoArea}>
          <button
            type="button"
            className={styles.logoBtn}
            onClick={onReplaySplash}
            aria-label={lang === "ar" ? "إعادة افتتاح المؤسسة" : "Replay the institution entrance"}
          >
            <img src="/visual-golden/art/logo.webp" alt="" className={styles.logoImg} />
          </button>
          <div className={styles.logoText}>
            <span className={styles.brandAr}>{lang === "ar" ? "يا رسول الله ﷺ" : "Ya Rasool Allah ﷺ"}</span>
            <span className={styles.brandEn}>THE LIVING SEERAH</span>
          </div>
          <button onClick={onClose} className={styles.closeBtn} aria-label={lang === "ar" ? "إغلاق القائمة" : "Close menu"}>
            <X size={20} strokeWidth={1.8} />
          </button>
        </header>

        <div className={styles.navSection} aria-hidden="true">
          <span>{lang === "ar" ? "أجنحة المؤسسة" : "Institution wings"}</span>
          <small className={styles.capsText}>WINGS</small>
        </div>

        <nav className={styles.nav} aria-label={lang === "ar" ? "التنقل بين الأجنحة" : "Wing navigation"}>
          {INSTITUTION_NAVIGATION_WINGS.map((wingId) => {
            const wing = INSTITUTION_WINGS[wingId];
            const Icon = WING_ICONS[wingId];
            const isActive = isNavigationWingActive(pathname, wing.id);
            return (
              <Link
                key={wing.id}
                href={wing.path}
                className={`${styles.navItem} ${isActive ? styles.navActive : ""}`}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={20} strokeWidth={1.8} aria-hidden="true" className={styles.navItemIcon} />
                <span className={styles.navLabel}>
                  <span className={styles.navAr}>{lang === "ar" ? wing.labelAr : wing.labelEn}</span>
                  <span className={styles.navEn}>{lang === "ar" ? wing.labelEn : wing.labelAr}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.navDivider} />

        <nav className={styles.navBottom} aria-label={lang === "ar" ? "المساحة الشخصية" : "Personal workspace"}>
          <button type="button" className={`${styles.navItem} ${styles.navItemBtn}`} onClick={() => { setPanel("favorites"); onClose(); }}>
            <Heart size={20} strokeWidth={1.8} aria-hidden="true" className={styles.navItemIcon} />
            <span className={styles.navLabel}>
              <span className={styles.navAr}>{t(lang, "favorites")}</span>
              <span className={styles.navEn}>Favorites</span>
            </span>
          </button>
          <button type="button" className={`${styles.navItem} ${styles.navItemBtn}`} onClick={() => { setPanel("notes"); onClose(); }}>
            <StickyNote size={20} strokeWidth={1.8} aria-hidden="true" className={styles.navItemIcon} />
            <span className={styles.navLabel}>
              <span className={styles.navAr}>{t(lang, "notes")}</span>
              <span className={styles.navEn}>My Notes</span>
            </span>
          </button>
          <button type="button" className={`${styles.navItem} ${styles.navItemBtn}`} onClick={() => { setPanel("journey"); onClose(); }}>
            <Route size={20} strokeWidth={1.8} aria-hidden="true" className={styles.navItemIcon} />
            <span className={styles.navLabel}>
              <span className={styles.navAr}>{t(lang, "journey")}</span>
              <span className={styles.navEn}>{t(lang, "journeyEn")}</span>
            </span>
          </button>
        </nav>

        <div className={styles.localScope} title={lang === "ar" ? "لا يوجد حساب أو مزامنة سحابية في هذه الجلسة" : "No account or cloud sync in this session"}>
          <span className={styles.noteText}>{lang === "ar" ? "حفظ محلي على هذا الجهاز" : "Saved locally on this device"}</span>
          <small className={styles.noteText}>{lang === "ar" ? "لا تُرسل المحفوظات إلى خادم" : "Saved items are not sent to a server"}</small>
        </div>

        <Link href="/" className={styles.journeyCard} onClick={onClose}>
          <span className={styles.journeyTitle}>{t(lang, "toLight")}</span>
          <span className={styles.journeySub}>Your Journey to Light</span>
        </Link>
      </aside>
    </>
  );
}
