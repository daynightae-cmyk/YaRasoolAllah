import { Link, useLocation } from "wouter";
import { Home, BookMarked, BookOpen, Users, Moon, Landmark, type LucideIcon } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import {
  INSTITUTION_WINGS,
  isNavigationWingActive,
  type InstitutionWingId,
} from "@/visual-golden/lib/institution/workspace";
import styles from "./shell.module.css";

const ITEMS: { wing: InstitutionWingId; icon: LucideIcon }[] = [
  { wing: "home", icon: Home },
  { wing: "mihrab", icon: Landmark },
  { wing: "quran", icon: BookMarked },
  { wing: "seerah", icon: BookOpen },
  { wing: "kids", icon: Users },
  { wing: "daily", icon: Moon },
];

export function MobileNav() {
  const [pathname] = useLocation();
  const lang = useInstitution((state) => state.lang);
  const setPanel = useInstitution((state) => state.setPanel);

  return (
    <nav
      className={styles.mobileNav}
      data-shell-dock="true"
      aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}
    >
      {ITEMS.map(({ wing, icon: Icon }) => {
        const definition = INSTITUTION_WINGS[wing];
        const isActive = isNavigationWingActive(pathname, wing);
        return (
          <Link
            key={definition.id}
            href={definition.path}
            className={`${styles.mobileNavItem} ${isActive ? styles.mobileNavActive : ""}`}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{lang === "ar" ? definition.shortLabelAr : definition.labelEn}</span>
          </Link>
        );
      })}
      <button
        type="button"
        className={styles.mobileNavItem}
        onClick={() => setPanel("favorites")}
        aria-label={lang === "ar" ? "المفضلة" : "Favorites"}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" strokeLinejoin="round" />
        </svg>
        <span>{lang === "ar" ? "المفضلة" : "Saved"}</span>
      </button>
    </nav>
  );
}
