import { useEffect, useRef } from "react";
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

/**
 * The institutional entrance. Show/hide geometry lives entirely in CSS
 * (transform + visibility); this component owns focus management and the
 * Escape-to-close contract so the drawer behaves like a platform dialog on
 * every device (web, tablet, packaged iOS/Android).
 */
export function InstitutionSidebar({ open, onClose, onReplaySplash }: Props) {
  const [pathname] = useLocation();
  const lang = useInstitution((state) => state.lang);
  const setPanel = useInstitution((state) => state.setPanel);
  const sidebarRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Focus contract: remember the opener, focus the close button on open,
  // restore focus on close. No inline opacity — CSS owns the transition.
  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const closeBtn = sidebarRef.current?.querySelector<HTMLButtonElement>(`.${styles.closeBtn}`);
    closeBtn?.focus();
    return () => {
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [open, styles.closeBtn]);

  // Escape closes the drawer and Tab is trapped inside it while open (the
  // drawer is a modal dialog on small screens); the key never leaks to the
  // page behind it.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const sidebar = sidebarRef.current;
      if (!sidebar) return;
      const focusable = Array.from(
        sidebar.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((node) => node.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      <div
        className={`${styles.overlay} ${open ? styles.overlayOpen : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={sidebarRef}
        className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}
        aria-label={lang === "ar" ? "أجنحة المؤسسة" : "Institution wings"}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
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
