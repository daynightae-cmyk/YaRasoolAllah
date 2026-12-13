import { Link } from "wouter";
import { ArrowUpRight, ShieldCheck, type LucideIcon } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { PUBLIC_INFO_LINKS } from "@/visual-golden/lib/public-info-links";
import styles from "./public-info.module.css";

/** A link a page surfaces directly (for example the contact address). */
export interface PublicInfoAction {
  href: string;
  labelAr: string;
  labelEn: string;
  /** Shown as monospace after the label, e.g. the raw mailto address. */
  detail?: string;
}

export interface PublicInfoSection {
  id: string;
  headingAr: string;
  headingEn: string;
  bodyAr: readonly string[];
  bodyEn: readonly string[];
  itemsAr?: readonly string[];
  itemsEn?: readonly string[];
  actions?: readonly PublicInfoAction[];
}

export interface PublicInfoContent {
  eyebrowAr: string;
  eyebrowEn: string;
  titleAr: string;
  titleEn: string;
  ledeAr: string;
  ledeEn: string;
  sections: readonly PublicInfoSection[];
  closingAr: string;
  closingEn: string;
}

interface Props {
  content: PublicInfoContent;
  icon: LucideIcon;
  /** Evidence hook, e.g. "about-page". */
  visual: string;
}

function isExternal(href: string): boolean {
  return /^(https?:|mailto:|tel:)/.test(href);
}

/**
 * One layout for the four institutional reference pages. The page chooses the
 * words; the layout owns the hero, the numbered reading panels, the closing
 * note and the cross-links, so about / privacy / terms / contact stay a single
 * hand-built family rather than four drifting templates.
 */
export function PublicInfoPage({ content, icon: Icon, visual }: Props) {
  const lang = useInstitution((state) => state.lang);
  const isAr = lang === "ar";

  return (
    <article className={styles.page} dir={isAr ? "rtl" : "ltr"} data-visual={visual}>
      <header className={styles.hero}>
        <span className={styles.seal} aria-hidden="true">
          ﷺ
        </span>
        <p className={styles.eyebrow}>
          <Icon size={15} aria-hidden="true" />
          {isAr ? content.eyebrowAr : content.eyebrowEn}
        </p>
        <h1 className={styles.title}>{isAr ? content.titleAr : content.titleEn}</h1>
        <p className={styles.lede}>{isAr ? content.ledeAr : content.ledeEn}</p>
      </header>

      <div className={styles.sections}>
        {content.sections.map((section, index) => {
          const body = isAr ? section.bodyAr : section.bodyEn;
          const items = isAr ? section.itemsAr : section.itemsEn;
          return (
            <section key={section.id} id={section.id} className={styles.section} aria-labelledby={`${section.id}-heading`}>
              <span className={styles.sectionIndex} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 id={`${section.id}-heading`} className={styles.sectionHead}>
                {isAr ? section.headingAr : section.headingEn}
              </h2>
              <div className={styles.prose}>
                {body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {items && items.length > 0 ? (
                  <ul className={styles.items}>
                    {items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {section.actions && section.actions.length > 0 ? (
                <div className={styles.actions}>
                  {section.actions.map((action) => {
                    const label = isAr ? action.labelAr : action.labelEn;
                    if (isExternal(action.href)) {
                      return (
                        <a key={action.href} className={styles.action} href={action.href}>
                          <span>{label}</span>
                          {action.detail ? <code dir="ltr">{action.detail}</code> : null}
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      );
                    }
                    return (
                      <Link key={action.href} className={styles.action} href={action.href}>
                        <span>{label}</span>
                        {action.detail ? <code dir="ltr">{action.detail}</code> : null}
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <footer className={styles.closing}>
        <ShieldCheck size={17} aria-hidden="true" />
        <p>{isAr ? content.closingAr : content.closingEn}</p>
      </footer>

      <nav className={styles.crossLinks} aria-label={isAr ? "صفحات المؤسسة" : "Institution pages"}>
        {PUBLIC_INFO_LINKS.map((link) => (
          <Link key={link.path} href={link.path}>
            {isAr ? link.labelAr : link.labelEn}
          </Link>
        ))}
      </nav>
    </article>
  );
}
