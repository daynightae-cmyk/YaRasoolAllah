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
import styles from "./shell.module.css";

const RAIL_ICONS: Record<InstitutionWingId, LucideIcon> = {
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
  media: Landmark,
  basirah: Landmark,
  sources: ScrollText,
  practice: ScrollText,
  reference: ScrollText,
  fortress: Shield,
};

/**
 * The desktop command rail (T-006) — the always-visible wing launcher for
 * packaged desktop (exe webview) and wide fine-pointer screens. It makes the
 * shell read as a real application: every wing is one click away without
 * opening the drawer, and the current wing is unmistakable.
 *
 * Mounts only when `useShellPlatform().desktop` is true; the mobile dock and
 * the drawer never disappear — they simply stay hidden on this platform.
 */
export function ShellCommandRail() {
  const [pathname] = useLocation();
  const lang = useInstitution((state) => state.lang);
  const setPanel = useInstitution((state) => state.setPanel);

  return (
    <nav
      className={styles.commandRail}
      data-shell-rail="true"
      aria-label={lang === "ar" ? "أجنحة المؤسسة" : "Institution wings"}
    >
      <Link
        href="/"
        className={`${styles.railItem} ${pathname === "/" ? styles.railActive : ""}`}
        aria-current={pathname === "/" ? "page" : undefined}
        aria-label={lang === "ar" ? "بوابة النور" : "Gateway of Light"}
      >
        <Home size={20} strokeWidth={1.8} aria-hidden="true" />
      </Link>

      <span className={styles.railDivider} aria-hidden="true" />

      {INSTITUTION_NAVIGATION_WINGS.map((wingId) => {
        const wing = INSTITUTION_WINGS[wingId];
        const Icon = RAIL_ICONS[wingId];
        const isActive = isNavigationWingActive(pathname, wing.id);
        return (
          <Link
            key={wing.id}
            href={wing.path}
            className={`${styles.railItem} ${isActive ? styles.railActive : ""}`}
            aria-current={isActive ? "page" : undefined}
            aria-label={lang === "ar" ? wing.labelAr : wing.labelEn}
          >
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
            <span className={styles.railTip} aria-hidden="true">
              {lang === "ar" ? wing.labelAr : wing.labelEn}
            </span>
          </Link>
        );
      })}

      <span className={styles.railDivider} aria-hidden="true" />

      <button
        type="button"
        className={styles.railItem}
        onClick={() => setPanel("favorites")}
        aria-label={lang === "ar" ? "المفضلة" : "Favorites"}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        className={styles.railItem}
        onClick={() => setPanel("notes")}
        aria-label={lang === "ar" ? "ملاحظاتي" : "My notes"}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z" strokeLinejoin="round" />
          <path d="M15 3v4a2 2 0 0 0 2 2h4" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        className={styles.railItem}
        onClick={() => setPanel("journey")}
        aria-label={lang === "ar" ? "رحلتي" : "My journey"}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="6" cy="19" r="3" />
          <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" strokeLinecap="round" />
          <circle cx="18" cy="5" r="3" />
        </svg>
      </button>
    </nav>
  );
}