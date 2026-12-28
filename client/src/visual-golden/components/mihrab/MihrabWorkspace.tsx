import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen,
  HeartHandshake,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import styles from "./MihrabWorkspace.module.css";

/**
 * MihrabWorkspace - one contained block for every `/mihrab*` route.
 *
 * The owner asked for the Mihrab wing to be a single block that never scrolls
 * the page: moving to any section replaces the content inside this same block.
 * The block measures the real space the shell leaves between header, notice
 * and footer (the same measurement the Home workspace uses), owns its own
 * scroll region for long section content, and keeps a persistent section rail
 * so a reader can move between sections without leaving the block.
 */

interface SectionGroup {
  id: string;
  title: string;
  color: string;
  icon: LucideIcon;
  items: Array<{ label: string; href: string }>;
}

const GROUPS: SectionGroup[] = [
  {
    id: "hifz",
    title: "حفظ القرآن",
    color: "#1d6b4a",
    icon: BookOpen,
    items: [
      { label: "مدارج الحفظ", href: "/mihrab/hifz" },
      { label: "قلاع السور", href: "/mihrab/fortress" },
      { label: "نهر التكرار", href: "/mihrab/hifz/river" },
      { label: "أطلس المتشابهات", href: "/mihrab/hifz/atlas" },
      { label: "مختبر التجويد", href: "/mihrab/hifz/tajweed" },
      { label: "خريطة المعاني", href: "/mihrab/hifz/meaning" },
      { label: "مدار الختمة", href: "/mihrab/hifz/khatma" },
      { label: "حلقة العائلة", href: "/mihrab/hifz/circle" },
    ],
  },
  {
    id: "shield",
    title: "التحصين والأذكار",
    color: "#8a6a24",
    icon: ShieldCheck,
    items: [
      { label: "درع اليوم", href: "/mihrab/fortress/shield" },
      { label: "الرقية والأدعية", href: "/mihrab/fortress/ruqyah" },
      { label: "مصباح الليل", href: "/mihrab/fortress/night" },
    ],
  },
  {
    id: "audio",
    title: "الاستماع والتلاوة",
    color: "#2b8f84",
    icon: Volume2,
    items: [{ label: "مشغل التلاوة", href: "/mihrab/audio" }],
  },
  {
    id: "daily",
    title: "خدمات المحراب",
    color: "#1f5a72",
    icon: Sparkles,
    items: [
      { label: "مواقيت الصلاة", href: "/mihrab/service/times" },
      { label: "محاور الصلاة", href: "/mihrab/service/prayer" },
      { label: "التقويم الهجري", href: "/mihrab/service/calendar" },
      { label: "حاسبة الزكاة", href: "/mihrab/service/zakat" },
      { label: "مكتبة المحراب", href: "/mihrab/service/library" },
      { label: "الوصول الشامل", href: "/mihrab/service/accessibility" },
      { label: "ابدأ هنا", href: "/mihrab/service/begin" },
      { label: "بطاقات المحراب", href: "/mihrab/service/cards" },
      { label: "آية اليوم", href: "/daily-verse" },
      { label: "أذكار اليوم", href: "/daily" },
      { label: "الأذكار والمسبحة", href: "/digital-tasbih" },
      { label: "مرصد القبلة", href: "/qibla-compass" },
    ],
  },
];

const FLAT_LINKS = [
  { label: "الرئيسية", href: "/mihrab" },
  ...GROUPS.flatMap((group) => group.items),
];

function isActive(pathname: string, href: string) {
  return pathname === href;
}

export function MihrabWorkspace({ children }: { children: ReactNode }) {
  const [pathname] = useLocation();
  const pageRef = useRef<HTMLDivElement>(null);
  const isHub = pathname === "/mihrab";
  const activeGroup = GROUPS.find((group) => group.items.some((item) => item.href === pathname))?.id ?? null;

  // Occupy exactly the space the shell leaves between the rendered header,
  // language notice and footer; a static 100dvh calc drifts by a few pixels
  // once fonts wrap and brings document scroll back.
  useLayoutEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const main = el.closest("main");
    const area = main?.parentElement;
    if (!main || !area) return;
    const header = area.querySelector(":scope > header");
    const footer = area.querySelector(":scope > footer");
    const sibling = main.previousElementSibling;
    const notice = sibling instanceof HTMLElement && sibling !== header ? sibling : null;
    let raf = 0;
    const apply = () => {
      const fixedShell = window.matchMedia("(max-width: 1024px)").matches;
      const base = fixedShell ? area.getBoundingClientRect().height : window.innerHeight;
      const available = base
        - (header?.getBoundingClientRect().height ?? 0)
        - (footer?.getBoundingClientRect().height ?? 0)
        - (notice?.getBoundingClientRect().height ?? 0);
      if (available > 260) {
        el.style.setProperty("--mihrab-available", `${Math.floor(available) - 1}px`);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    };
    apply();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    [header, footer, notice].forEach((node) => node && observer?.observe(node));
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div
      className={styles.page}
      ref={pageRef}
      data-mihrab-workspace="1"
      data-mihrab=""
      dir="rtl"
      lang="ar"
    >
      <div className={styles.frame}>
        <aside className={styles.rail} aria-label="أقسام المحراب">
          <Link
            href="/mihrab"
            className={isHub ? `${styles.brand} ${styles.brandOn}` : styles.brand}
            aria-current={isHub ? "page" : undefined}
          >
            <span className={styles.brandMark} aria-hidden="true">✦</span>
            <span className={styles.brandText}>
              <strong>محراب النور</strong>
              <small>Mihrab Al-Noor</small>
            </span>
          </Link>

          <nav className={styles.railNav} aria-label="تنقل المحراب">
            <Link
              href="/mihrab"
              className={isHub ? `${styles.homeLink} ${styles.homeLinkOn}` : styles.homeLink}
              aria-current={isHub ? "page" : undefined}
            >
              <LayoutGrid size={17} aria-hidden="true" />
              <span>الرئيسية</span>
            </Link>
            {GROUPS.map((group) => {
              const open = activeGroup === group.id;
              const Icon = group.icon;
              return (
                <details
                  key={`${group.id}-${open ? "on" : "off"}`}
                  className={styles.group}
                  open={open || undefined}
                  style={{ "--mc": group.color } as CSSProperties}
                >
                  <summary className={styles.groupHead}>
                    <Icon size={16} aria-hidden="true" />
                    <span>{group.title}</span>
                    <b>{group.items.length}</b>
                  </summary>
                  <div className={styles.groupItems}>
                    {group.items.map((item) => {
                      const current = isActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={current ? `${styles.railItem} ${styles.railItemOn}` : styles.railItem}
                          aria-current={current ? "page" : undefined}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </nav>

          <div className={styles.railFoot}>
            <HeartHandshake size={15} aria-hidden="true" />
            <span>عالم واحد: حفظٌ، تحصينٌ، وخدمة</span>
          </div>
        </aside>

        <section className={styles.stage} aria-label="مساحة المحراب">
          <nav className={styles.mobileNav} aria-label="أقسام المحراب">
            {FLAT_LINKS.map((item) => {
              const current = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={current ? `${styles.mobileLink} ${styles.mobileLinkOn}` : styles.mobileLink}
                  aria-current={current ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className={styles.pane} key={pathname} data-mihrab-pane="1">
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}

export { GROUPS as MIHRAB_GROUPS };
