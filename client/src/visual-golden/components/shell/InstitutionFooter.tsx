import { Link } from "wouter";
import { BRAND } from "@/config/brand";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { PUBLIC_INFO_LINKS } from "@/visual-golden/lib/public-info-links";
import styles from "./shell.module.css";

/**
 * The institutional footer for the unified shell.
 *
 * It carries the one class of links an app store or ad-network review checks
 * for — about / privacy / terms / contact — plus the sources vault, on every
 * public route. It is deliberately small: the shell keeps a single geometry,
 * and the footer must never push the reading column or overflow the viewport.
 */
export function InstitutionFooter() {
  const lang = useInstitution((state) => state.lang);
  const isAr = lang === "ar";

  return (
    <footer className={styles.siteFooter} data-visual="institution-footer">
      <p className={styles.siteFooterBrand}>
        <strong>{isAr ? BRAND.name.ar : BRAND.name.en}</strong>
        <small>{isAr ? BRAND.copyrightNotice : "An independent, non-profit knowledge effort."}</small>
      </p>
      <nav className={styles.siteFooterLinks} aria-label={isAr ? "صفحات المؤسسة" : "Institution pages"}>
        {PUBLIC_INFO_LINKS.map((link) => (
          <Link key={link.path} href={link.path}>
            {isAr ? link.labelAr : link.labelEn}
          </Link>
        ))}
        <Link href="/sources">{isAr ? "خزانة المصادر" : "Sources"}</Link>
      </nav>
    </footer>
  );
}
