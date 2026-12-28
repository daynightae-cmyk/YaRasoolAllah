import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen,
  Gamepad2,
  Heart,
  Home,
  Library,
  Map as MapIcon,
  Menu,
  Music,
  Palette,
  Sparkles,
  Trophy,
  Tv,
  X,
  type LucideIcon,
} from "lucide-react";
import { useArrival, settleArrival } from "@/visual-golden/lib/institution/arrival";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { BodyPortal } from "@/visual-golden/components/shared/BodyPortal";
import { DawnThreadSplash } from "@/visual-golden/kids-worlds/splash/DawnThreadSplash";
import { WORLDS, WORLD_LIST, type WorldId } from "@/visual-golden/kids-worlds/core/worlds.config";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { SoundToggle } from "@/visual-golden/kids-worlds/core/SoundToggle";
import { ParentGate } from "@/visual-golden/kids-worlds/core/ParentGate";
import { isKidsWorldPath } from "./kids-paths";
import styles from "./KidsShell.module.css";

/** Each children's world keeps its own icon in the kids sidebar. */
const WORLD_ICONS: Record<WorldId, LucideIcon> = {
  quran: BookOpen,
  prophets: Sparkles,
  seerah: MapIcon,
  games: Gamepad2,
  creative: Palette,
  values: Heart,
  sounds: Music,
  rewards: Trophy,
};

/**
 * KidsShell — the children's world owns its own chrome (T-004, SHL-01/02/06,
 * KID-03). No adult sidebar, header, footer, mobile nav, language notice or
 * floating companion is mounted here: `/kids*`, `/*-kids` and `/children-tv`
 * render inside this shell instead of the institution shell.
 *
 * For T-004 the shell is deliberately minimal: brand header (with the existing
 * sound toggle), the single `main#main-content` landmark, the parent-gated exit
 * back to the public gateway, and the single arrival ceremony from the shared
 * store. The children's world rail arrives with T-105.
 */
export function KidsShell({ children, pathname }: { children: ReactNode; pathname: string }) {
  const [, navigate] = useLocation();
  const arrival = useArrival();
  const kidsCeremonyActive = arrival.active === "kids";
  const lang = useInstitution((state) => state.lang);
  const theme = useInstitution((state) => state.theme);
  const recordVisit = useInstitution((state) => state.recordVisit);
  const effectiveMotion = useEffectiveMotion();
  const reducedMotion = effectiveMotion === "reduced";
  const { pick, dir, isAr } = useKidsText();
  const contentRef = useRef<HTMLElement>(null);
  const [kidsAppReady, setKidsAppReady] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const currentWorld = isKidsWorldPath(pathname);
  const world = currentWorld ? WORLDS[currentWorld] : null;

  // The drawer closes on navigation (including browser back/forward) and on
  // Escape, so it never traps a child on top of the page they navigated to.
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.lang = lang;
    document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";
  }, [lang, reducedMotion, theme]);

  // Real readiness for the Dawn Thread: fonts settled (or a 2.5s backstop).
  useEffect(() => {
    if (!kidsCeremonyActive || kidsAppReady) return;
    let cancelled = false;
    const markReady = () => {
      if (!cancelled) setKidsAppReady(true);
    };
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.ready) fonts.ready.then(markReady).catch(markReady);
    else markReady();
    const fallback = window.setTimeout(markReady, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [kidsCeremonyActive, kidsAppReady]);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    recordVisit(pathname, world ? pick(world.titleAr, world.titleEn) : "Story Garden");
  }, [pathname, recordVisit, world, pick]);

  const openExit = useCallback(() => {
    if (kidsCeremonyActive) return;
    setExitOpen(true);
  }, [kidsCeremonyActive]);

  const closeSplash = useCallback(() => {
    settleArrival();
  }, []);

  const exitToGateway = useCallback(() => {
    setExitOpen(false);
    navigate("/");
  }, [navigate]);

  return (
    <div
      className={`${styles.shell} kids-shell`}
      data-theme={theme}
      data-lang={lang}
      data-motion={reducedMotion ? "reduced" : "full"}
      dir={dir}
      lang={isAr ? "ar" : undefined}
      data-kids-shell="true"
      data-wing="kids"
    >
      <a href="#main-content" className={styles.skip}>
        {pick("تخطَّ إلى المحتوى", "Skip to content")}
      </a>

      <aside
        id="kids-sidebar"
        className={`${styles.kidsSidebar} ${sidebarOpen ? styles.kidsSidebarOpen : ""}`}
        aria-label={pick("تنقّل الأطفال", "Children's navigation")}
        data-kids-sidebar="true"
      >
        <div className={styles.sidebarHead}>
          <Link href="/kids" className={styles.sidebarBrand} onClick={() => setSidebarOpen(false)}>
            <span className={styles.brandMark} aria-hidden="true">✦</span>
            <span>{pick("واحة الأطفال", "Children's Oasis")}</span>
          </Link>
          <button
            type="button"
            className={styles.sidebarClose}
            onClick={() => setSidebarOpen(false)}
            aria-label={pick("إغلاق القائمة", "Close menu")}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className={styles.sidebarNav} aria-label={pick("عوالم الأطفال", "Children's worlds")}>
          <Link
            href="/kids"
            className={pathname === "/kids" ? `${styles.sidebarLink} ${styles.sidebarLinkOn}` : styles.sidebarLink}
            aria-current={pathname === "/kids" ? "page" : undefined}
            onClick={() => setSidebarOpen(false)}
          >
            <Home size={18} aria-hidden="true" />
            <span>{pick("حديقة الحكايات", "Story Garden")}</span>
          </Link>
          {WORLD_LIST.map((item) => {
            const Icon = WORLD_ICONS[item.id];
            const active = currentWorld === item.id;
            return (
              <Link
                key={item.id}
                href={item.route}
                className={active ? `${styles.sidebarLink} ${styles.sidebarLinkOn}` : styles.sidebarLink}
                style={{ "--kc": item.theme.accent } as CSSProperties}
                aria-current={active ? "page" : undefined}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{pick(item.titleAr, item.titleEn)}</span>
              </Link>
            );
          })}
          <Link
            href="/kids/library"
            className={pathname === "/kids/library" ? `${styles.sidebarLink} ${styles.sidebarLinkOn}` : styles.sidebarLink}
            aria-current={pathname === "/kids/library" ? "page" : undefined}
            onClick={() => setSidebarOpen(false)}
          >
            <Library size={18} aria-hidden="true" />
            <span>{pick("مكتبة الحكايات", "Story Library")}</span>
          </Link>
          <Link
            href="/children-tv"
            className={pathname === "/children-tv" ? `${styles.sidebarLink} ${styles.sidebarLinkOn}` : styles.sidebarLink}
            aria-current={pathname === "/children-tv" ? "page" : undefined}
            onClick={() => setSidebarOpen(false)}
          >
            <Tv size={18} aria-hidden="true" />
            <span>{pick("قناة الأطفال", "Children's TV")}</span>
          </Link>
        </nav>

        <div className={styles.sidebarFoot}>
          <button
            type="button"
            className={styles.sidebarExit}
            onClick={() => {
              setSidebarOpen(false);
              openExit();
            }}
          >
            {pick("بوابة ولي الأمر", "Parent gate")}
          </button>
        </div>
      </aside>

      {sidebarOpen ? (
        <button
          type="button"
          className={styles.sidebarScrim}
          aria-label={pick("إغلاق القائمة", "Close menu")}
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <header className={styles.top} data-kids-shell-header="true">
        <button
          type="button"
          className={styles.menuBtn}
          onClick={() => setSidebarOpen(true)}
          aria-label={pick("فتح قائمة العوالم", "Open worlds menu")}
          aria-controls="kids-sidebar"
          aria-expanded={sidebarOpen}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <Link
          href="/kids"
          className={styles.brand}
          aria-label={pick("يا رسول الله ﷺ — واحة الأطفال", "Ya Rasool Allah — Children's Oasis")}
        >
          <span className={styles.brandMark} aria-hidden="true">✦</span>
          <span className={styles.brandText}>{pick("واحة الأطفال", "Children's Oasis")}</span>
        </Link>
        <span className={styles.worldChip}>
          {world ? pick(world.titleAr, world.titleEn) : pick("حديقة الحكايات", "Story Garden")}
        </span>
        <div className={styles.actions}>
          <SoundToggle />
          <button
            type="button"
            className={styles.exitBtn}
            onClick={openExit}
            data-kids-exit="true"
          >
            {pick("بوابة ولي الأمر", "Parent gate")}
          </button>
        </div>
      </header>

      <main ref={contentRef} id="main-content" className={styles.main}>
        <div key={pathname} className={styles.page}>{children}</div>
      </main>

      {exitOpen ? (
        <BodyPortal>
          <div className={styles.exitOverlay} role="presentation">
            <ParentGate onCancel={() => setExitOpen(false)} onPass={exitToGateway} />
          </div>
        </BodyPortal>
      ) : null}

      {kidsCeremonyActive ? (
        <BodyPortal lockScroll>
          <DawnThreadSplash appReady={kidsAppReady} onDone={closeSplash} />
        </BodyPortal>
      ) : null}
    </div>
  );
}
