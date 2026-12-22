import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "wouter";
import { InstitutionSidebar } from "./InstitutionSidebar";
import { InstitutionHeader } from "./InstitutionHeader";
import { InstitutionFooter } from "./InstitutionFooter";
import { MobileNav } from "./MobileNav";
import { ShellDrawer } from "./ShellDrawer";
import { DiscoveryPalette } from "@/visual-golden/components/present/DiscoveryPalette";
import { PlatformAssistant } from "@/visual-golden/components/assistant/PlatformAssistant";
import { Spotlight } from "@/visual-golden/components/present/Spotlight";
import { ContentLanguageNotice } from "./ContentLanguageNotice";
import { SplashCeremony } from "@/visual-golden/components/ceremony/SplashCeremony";
import { useAuth } from "@/contexts/AuthContext";
import {
  DawnThreadSplash,
  isKidsCeremonyPath,
} from "@/visual-golden/kids-worlds/splash/DawnThreadSplash";
import { AmbientSound } from "@/visual-golden/audio/AmbientSound";
import { WorldBackdrop } from "./WorldBackdrop";
import { BodyPortal } from "@/visual-golden/components/shared/BodyPortal";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { workspaceContext } from "@/visual-golden/lib/institution/workspace";
import styles from "./shell.module.css";

const PORTAL_SEEN_KEY = "yra-portal-seen-v1";

function shouldShowSplash(): boolean {
  // The portal is a once-per-browser arrival, not a reload gate. Explicit
  // query parameters remain an intentional replay/escape hatch for QA and for
  // visitors who want to experience the ceremony again.
  if (typeof window === "undefined") return false;
  const query = new URLSearchParams(window.location.search);
  if (query.get("ceremony") === "0") return false;
  if (query.get("ceremony") === "1") return true;
  try {
    if (localStorage.getItem(PORTAL_SEEN_KEY) === "1") return false;
    return sessionStorage.getItem("yra-splash") !== "1";
  } catch {
    return true;
  }
}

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
  const [splashSettled, setSplashSettled] = useState(() => !shouldShowSplash());
  // Real readiness for the «فجر النور» splash: window load + first paint +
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
  // Kids routes get the Dawn Thread ceremony instead of the adult portal
  // ceremony; both share the `yra-splash` session key so they never stack (D-AUTO-4).
  // `?ceremony=0` remains the QA escape hatch for both ceremonies.
  const kidsCeremony = (() => {
    if (!isKidsCeremonyPath(pathname)) return false;
    try {
      return new URLSearchParams(window.location.search).get("ceremony") !== "0";
    } catch {
      return true;
    }
  })();
  const [kidsSplashSettled, setKidsSplashSettled] = useState(() => {
    try {
      return sessionStorage.getItem("yra-splash") === "1";
    } catch {
      return false;
    }
  });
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

  // Kids routes get the Dawn Thread ceremony; adult routes keep the portal
  // ceremony. They share the `yra-splash` session key, so exactly one arrival
  // ceremony plays per session and they never stack (D-AUTO-4). Each is mounted
  // in a body portal so the fixed layer is never clipped by the shell wrapper.
  const kidsCeremonyActive = kidsCeremony && !kidsSplashSettled;
  const adultCeremonyActive = !kidsCeremony && !splashSettled;
  const ceremonyActive = kidsCeremonyActive || adultCeremonyActive;

  const closeSplash = useCallback(() => {
    try {
      sessionStorage.setItem("yra-splash", "1");
      localStorage.setItem(PORTAL_SEEN_KEY, "1");
    } catch {
      // Storage can be unavailable; the ceremony may still close.
    }
    setSplashSettled(true);
  }, []);

  const closeKidsSplash = useCallback(() => {
    try {
      sessionStorage.setItem("yra-splash", "1");
    } catch {
      // Storage can be unavailable; the ceremony may still close.
    }
    setKidsSplashSettled(true);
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
    if (kidsCeremony) {
      setKidsSplashSettled(false);
    } else {
      setSplashSettled(false);
    }
  }, [setPanel, kidsCeremony]);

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
      dir={lang === "ar" || lang === "ur" ? "rtl" : "ltr"}
    >
      <WorldBackdrop wing={workspace.wing.id} />
      <Spotlight />
      <div className={styles.ambient} aria-hidden>
        {Array.from({ length: 18 }, (_, index) => <span key={index} style={{ "--i": index } as CSSProperties} />)}
      </div>
      <AmbientSound />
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
      <DiscoveryPalette open={discover} onClose={() => setDiscover(false)} />
      <ShellDrawer />
      {/* The companion never overlaps an entrance ceremony: the splash must
          remain an exclusive, uninterrupted light scene. */}
      {!ceremonyActive ? <PlatformAssistant /> : null}
      {kidsCeremonyActive ? (
        <BodyPortal lockScroll>
          <DawnThreadSplash appReady={kidsAppReady} onDone={closeKidsSplash} />
        </BodyPortal>
      ) : adultCeremonyActive ? (
        <BodyPortal lockScroll>
          <SplashCeremony onDone={closeSplash} ready={portalSplashReady} reducedMotion={reducedMotion} />
        </BodyPortal>
      ) : null}
    </div>
  );
}
