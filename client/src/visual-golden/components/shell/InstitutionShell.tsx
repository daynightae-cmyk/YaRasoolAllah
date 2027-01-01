import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "wouter";
import { isKidsShellPath } from "./kids-paths";
import { InstitutionSidebar } from "./InstitutionSidebar";
import { InstitutionHeader } from "./InstitutionHeader";
import { InstitutionFooter } from "./InstitutionFooter";
import { MobileNav } from "./MobileNav";
import { ShellCommandRail } from "./ShellCommandRail";
import { ShellDrawer } from "./ShellDrawer";
import { DiscoveryPalette } from "@/visual-golden/components/present/DiscoveryPalette";
import { PlatformAssistant } from "@/visual-golden/components/assistant/PlatformAssistant";
import { Spotlight } from "@/visual-golden/components/present/Spotlight";
import { ContentLanguageNotice } from "./ContentLanguageNotice";
import { SplashCeremony } from "@/visual-golden/components/ceremony/SplashCeremony";
import { useAuth } from "@/contexts/AuthContext";
import { DawnThreadSplash } from "@/visual-golden/kids-worlds/splash/DawnThreadSplash";
import { AmbientSound } from "@/visual-golden/audio/AmbientSound";
import { WorldBackdrop } from "./WorldBackdrop";
import { WingArrival } from "./WingArrival";
import { BodyPortal } from "@/visual-golden/components/shared/BodyPortal";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { useShellPlatform } from "@/visual-golden/lib/institution/use-shell-platform";
import { workspaceContext } from "@/visual-golden/lib/institution/workspace";
import {
  replayArrival,
  settleArrival,
  useArrival,
} from "@/visual-golden/lib/institution/arrival";
import styles from "./shell.module.css";

function isEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.closest(
      'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [role="textbox"]',
    ) !== null
  );
}

export function InstitutionShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [discover, setDiscover] = useState(false);
  // One arrival store owns both ceremonies (adult + kids). Its decision is
  // taken once per full page load from the initial URL and storage, and never
  // re-runs on SPA navigation — so crossing between `/` and `/kids` cannot
  // replay a second splash (T-001, SPL-01, D-AUTO-4).
  const arrival = useArrival();
  const arrivalCeremony = arrival.active;
  // Real readiness for the «رحمة للعالمين» splash: window load + first paint +
  // settled fonts + the session check (AuthProvider query) resolved. The
  // splash never fakes loading and never finishes before the app is usable.
  const { loading: authLoading } = useAuth();
  const [splashReady, setSplashReady] = useState(false);
  useEffect(() => {
    if (splashReady) return;
    let cancelled = false;
    const mark = () => {
      if (!cancelled) setSplashReady(true);
    };
    const afterPaint = () => {
      const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
      if (fonts?.ready) fonts.ready.then(mark).catch(mark);
      else mark();
    };
    const run = () => {
      if (document.readyState === "complete") {
        requestAnimationFrame(() => requestAnimationFrame(afterPaint));
      } else {
        window.addEventListener("load", () => requestAnimationFrame(() => requestAnimationFrame(afterPaint)), { once: true });
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [splashReady]);
  const portalSplashReady = splashReady && !authLoading;
  const [pathname] = useLocation();
  // Which ceremony plays is decided by the arrival store for the route the
  // visitor actually landed on — the adult portal on adult routes, the Dawn
  // Thread on kids routes. SPA hops never re-arm either of them.
  const kidsCeremony = arrivalCeremony === "kids";
  const [kidsAppReady, setKidsAppReady] = useState(false);
  const contentRef = useRef<HTMLElement>(null);
  const theme = useInstitution((state) => state.theme);
  const lang = useInstitution((state) => state.lang);
  const panel = useInstitution((state) => state.panel);
  const hydrate = useInstitution((state) => state.hydrate);
  const recordVisit = useInstitution((state) => state.recordVisit);
  const setPanel = useInstitution((state) => state.setPanel);
  const workspace = workspaceContext(pathname);
  const effectiveMotion = useEffectiveMotion();
  const reducedMotion = effectiveMotion === "reduced";
  // T-006: the shell adapts to the device's real capabilities — the desktop
  // command rail mounts on wide fine-pointer screens (exe/desktop), the bottom
  // dock stays on touch. One shell, one DOM, capability-driven.
  const platform = useShellPlatform();

  // Exactly one arrival ceremony plays per page load: the Dawn Thread for the
  // route the visitor landed on when it is a kids route, the adult portal
  // otherwise. Finishing or skipping either one settles the single store, so
  // the other can never appear later in the same session (D-AUTO-4). Each is
  // mounted in a body portal so the fixed layer is never clipped by the shell.
  const kidsCeremonyActive = kidsCeremony;
  const adultCeremonyActive = arrivalCeremony === "adult";
  const ceremonyActive = kidsCeremonyActive || adultCeremonyActive;

  const closeSplash = useCallback(() => {
    settleArrival();
  }, []);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  const openMenu = useCallback(() => {
    if (ceremonyActive) return;
    setDiscover(false);
    setPanel(null);
    setSidebarOpen(true);
  }, [setPanel, ceremonyActive]);

  const openDiscover = useCallback(() => {
    if (ceremonyActive) return;
    setSidebarOpen(false);
    setPanel(null);
    setDiscover(true);
  }, [setPanel, ceremonyActive]);

  const closeDiscover = useCallback(() => setDiscover(false), []);

  const openSplash = useCallback(() => {
    setSidebarOpen(false);
    setDiscover(false);
    setPanel(null);
    // A replay from the adult shell always plays the adult ceremony; a kids
    // route belongs to KidsShell and has its own entry (T-004).
    replayArrival(isKidsShellPath(pathname) ? "/" : pathname);
  }, [setPanel, pathname]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    recordVisit(pathname, lang === "ar" ? workspace.titleAr : workspace.titleEn);
  }, [lang, pathname, recordVisit, workspace.titleAr, workspace.titleEn]);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.lang = lang;
    document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";
    const themeColor = theme === "light" ? "#fffaf0" : theme === "contrast" ? "#000000" : "#0b1f1a";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  }, [lang, reducedMotion, theme]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (ceremonyActive || isEditingTarget(event.target)) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (discover) {
          closeDiscover();
        } else {
          openDiscover();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeDiscover, discover, openDiscover, ceremonyActive]);

  // The Dawn Thread waits for the core fonts before it may finish; the shell's
  // own first paint is the readiness signal. The component's 6s valve (D10) is
  // the backstop if fonts never settle.
  useEffect(() => {
    if (!kidsCeremony || kidsAppReady) return;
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
  }, [kidsCeremony, kidsAppReady]);

  useEffect(() => {
    if (!panel) return;
    setDiscover(false);
    setSidebarOpen(false);
  }, [panel]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // One institution shell owns every route. The sidebar, header and main
  // boundary never change with the pathname: a wing may style its own content,
  // but the institutional entrance stays exactly where the reader left it.
  // Immersive stages (/seerah/world, /seerah/terrain) fill the content area
  // instead of hiding the navigation, so the reader is never trapped.

  return (
    <div
      className={`${styles.shell} vg-shell`}
      data-theme={theme}
      data-wing={workspace.wing.id}
      data-lang={lang}
      data-motion={reducedMotion ? "reduced" : "full"}
      data-platform={platform.desktop ? "desktop" : "touch"}
      data-standalone={platform.standalone ? "true" : "false"}
      dir={lang === "ar" || lang === "ur" ? "rtl" : "ltr"}
    >
      <WorldBackdrop wing={workspace.wing.id} />
      <Spotlight />
      <div className={styles.ambient} aria-hidden>
        {Array.from({ length: 18 }, (_, index) => <span key={index} style={{ "--i": index } as CSSProperties} />)}
      </div>
      <AmbientSound />
      {platform.desktop ? <ShellCommandRail /> : null}
      <InstitutionSidebar open={sidebarOpen} onClose={closeSidebar} onReplaySplash={openSplash} />
      <div className={styles.mainArea}>
        <InstitutionHeader onMenuClick={openMenu} onSearch={openDiscover} />
        <ContentLanguageNotice pathname={pathname}/>
        <main ref={contentRef} id="main-content" className={styles.content}>
          <div key={pathname} className="vg-page-enter">{children}</div>
        </main>
        <InstitutionFooter />
      </div>
      <MobileNav />
      {/* «وصول الجناح»: crossing into a wing reads as arriving at a place — the
          wing's facade, its name, one door. Never over the home hall (the home
          route IS the arrival surface) and never over a ceremony. */}
      {!ceremonyActive && !kidsCeremonyActive && workspace.wing.id !== "home" ? (
        <WingArrival key={workspace.wing.id} wing={workspace.wing} />
      ) : null}
      <DiscoveryPalette open={discover} onClose={() => setDiscover(false)} />
      <ShellDrawer />
      {/* The companion never overlaps an entrance ceremony: the splash must
          remain an exclusive, uninterrupted light scene. */}
      {!ceremonyActive ? <PlatformAssistant /> : null}
      {kidsCeremonyActive ? (
        <BodyPortal lockScroll>
          <DawnThreadSplash appReady={kidsAppReady} onDone={closeSplash} />
        </BodyPortal>
      ) : adultCeremonyActive ? (
        <BodyPortal lockScroll>
          <SplashCeremony onDone={closeSplash} ready={portalSplashReady} reducedMotion={reducedMotion} />
        </BodyPortal>
      ) : null}
    </div>
  );
}
