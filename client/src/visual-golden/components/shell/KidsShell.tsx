import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useArrival, settleArrival } from "@/visual-golden/lib/institution/arrival";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { BodyPortal } from "@/visual-golden/components/shared/BodyPortal";
import { DawnThreadSplash } from "@/visual-golden/kids-worlds/splash/DawnThreadSplash";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { SoundToggle } from "@/visual-golden/kids-worlds/core/SoundToggle";
import { ParentGate } from "@/visual-golden/kids-worlds/core/ParentGate";
import { isKidsWorldPath } from "./kids-paths";
import styles from "./KidsShell.module.css";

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
  const currentWorld = isKidsWorldPath(pathname);
  const world = currentWorld ? WORLDS[currentWorld] : null;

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
      <header className={styles.top} data-kids-shell-header="true">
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
