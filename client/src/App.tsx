import { lazy, Suspense, useState, useEffect, useCallback, type ReactNode } from "react";
import { Switch, Route, Router, Redirect, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "./components/ThemeProvider";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ProgressProvider } from "./contexts/ProgressContext";
import { BabAlsamaaProvider, useBabAlsamaa } from "./hooks/useBabAlsamaa";
import { DepthProvider } from "./components/Institution/LearningDepthSelector";
import { InstitutionShell as VisualInstitutionShell } from "@/visual-golden/components/shell/InstitutionShell";
import { KidsShell } from "@/visual-golden/components/shell/KidsShell";
import { isKidsShellPath } from "@/visual-golden/components/shell/kids-paths";
import { MihrabWorkspace } from "@/visual-golden/components/mihrab/MihrabWorkspace";
import { isCanonicalVisualPath } from "@/visual-golden/lib/public-shell";
import "@/visual-golden/visual-base.css";
import "@/visual-golden/styles/mihrab-fonts.css";
import "@/visual-golden/styles/mihrab-tokens.css";
import "@/visual-golden/styles/mihrab-artwork.css";
import "@/visual-golden/styles/migration-motion.css";
import { MigrationLoader } from "@/visual-golden/components/motion/MigrationLoader";
import { NavigationThread } from "@/visual-golden/components/motion/NavigationThread";
import { RouteSweep } from "@/visual-golden/components/motion/RouteSweep";
import { RouteReady } from "@/visual-golden/components/motion/RouteReady";
import { OfflineTent } from "@/visual-golden/components/motion/OfflineTent";
import { useBootProgress } from "@/visual-golden/lib/boot-progress";
import { routeLoadStarted, routeLoadFinished } from "@/visual-golden/lib/route-progress";
import { useArrival } from "@/visual-golden/lib/institution/arrival";
import { useAccountSync } from "@/visual-golden/lib/account-sync";
import { useKidsCoreSync } from "@/core/kids-core-sync";
import { useMihrabHifzSync } from "@/visual-golden/lib/mihrab-hifz-sync";

const AppLayout = lazy(() => import("./components/Layout/AppLayout"));
const BabAlsamaa = lazy(() => import("./components/BabAlsamaa/BabAlsamaa"));
const BabAlsamaaFAB = lazy(() => import("./components/BabAlsamaa/BabAlsamaaFAB"));
const WelcomeModal = lazy(() => import("./components/WelcomeModal"));
const WhoIsMuhammadPage = lazy(() => import("@/visual-golden/pages/WhoIsMuhammadPage").then((m) => ({ default: m.WhoIsMuhammadPage })));
const SourcesPage = lazy(() => import("./pages/SourcesPage"));
const PropheticDayPage = lazy(() => import("@/visual-golden/pages/PropheticDayPage").then((m) => ({ default: m.PropheticDayPage })));
const PrayerGuidePage = lazy(() => import("@/visual-golden/pages/PrayerGuidePage").then((m) => ({ default: m.PrayerGuidePage })));
const IslamicKnowledgePage = lazy(() => import("@/visual-golden/pages/IslamicKnowledgePage").then((m) => ({ default: m.IslamicKnowledgePage })));
const FivePillarsPage = lazy(() => import("@/visual-golden/pages/FivePillarsPage").then((m) => ({ default: m.FivePillarsPage })));
const WomenInIslamPage = lazy(() => import("@/visual-golden/pages/WomenInIslamPage").then((m) => ({ default: m.WomenInIslamPage })));
const DailyVersePage = lazy(() => import("./pages/DailyVersePage"));
const BabAlsamaaSettingsPage = lazy(() => import("./pages/BabAlsamaaSettingsPage"));
const IslamicCalendarPage = lazy(() => import("./pages/IslamicCalendarPage"));
const DigitalTasbihPage = lazy(() => import("@/visual-golden/pages/DigitalTasbihPage").then((m) => ({ default: m.DigitalTasbihPage })));
const QiblaCompassPage = lazy(() => import("@/visual-golden/pages/QiblaCompassPage").then((m) => ({ default: m.QiblaCompassPage })));
const ContentManagementPage = lazy(() => import("./pages/ContentManagementPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const NotFound = lazy(() => import("@/pages/not-found"));

const VisualHomePage = lazy(() => import("@/visual-golden/pages/HomePage").then((m) => ({ default: m.HomePage })));
const AccessPage = lazy(() => import("@/visual-golden/pages/AccessPage"));
const VisualLibraryPage = lazy(() => import("@/visual-golden/pages/LibraryPage").then((m) => ({ default: m.LibraryPage })));
const VisualQuranPage = lazy(() => import("@/visual-golden/pages/QuranPage").then((m) => ({ default: m.QuranPage })));
const VisualTafsirPage = lazy(() => import("@/visual-golden/pages/TafsirPage").then((m) => ({ default: m.TafsirPage })));
const VisualSeerahPage = lazy(() => import("@/visual-golden/pages/SeerahPage").then((m) => ({ default: m.SeerahPage })));
const VisualSeerahDatabasePage = lazy(() => import("@/visual-golden/pages/SeerahDatabasePage").then((m) => ({ default: m.SeerahDatabasePage })));
const VisualSeerahAwsPage = lazy(() => import("@/visual-golden/pages/SeerahAwsPage").then((m) => ({ default: m.SeerahAwsPage })));
const VisualSeerahTerrainStudio = lazy(() => import("@/visual-golden/pages/SeerahTerrainStudio").then((m) => ({ default: m.SeerahTerrainStudio })));
const VisualSeerahWorldPage = lazy(() => import("@/visual-golden/pages/SeerahWorldPage").then((m) => ({ default: m.SeerahWorldPage })));
const VisualSeerahUniversePage = lazy(() => import("@/visual-golden/pages/SeerahUniversePage").then((m) => ({ default: m.SeerahUniversePage })));
const VisualAtlasPage = lazy(() => import("@/visual-golden/pages/AtlasPage").then((m) => ({ default: m.AtlasPage })));
const VisualHadithPage = lazy(() => import("@/visual-golden/pages/HadithPage").then((m) => ({ default: m.HadithPage })));
const VisualKidsPage = lazy(() => import("@/visual-golden/pages/KidsPage").then((m) => ({ default: m.KidsPage })));
const VisualQuranKidsPage = lazy(() => import("@/visual-golden/pages/QuranKidsPage").then((m) => ({ default: m.default })));
const VisualProphetsKidsPage = lazy(() => import("@/visual-golden/pages/ProphetsKidsPage").then((m) => ({ default: m.default })));
const VisualSeerahKidsPage = lazy(() => import("@/visual-golden/pages/SeerahKidsPage").then((m) => ({ default: m.default })));
const VisualGamesKidsPage = lazy(() => import("@/visual-golden/pages/GamesKidsPage").then((m) => ({ default: m.default })));
const VisualCreativeKidsPage = lazy(() => import("@/visual-golden/pages/CreativeKidsPage").then((m) => ({ default: m.default })));
const VisualValuesKidsPage = lazy(() => import("@/visual-golden/pages/ValuesKidsPage").then((m) => ({ default: m.default })));
const VisualSoundsKidsPage = lazy(() => import("@/visual-golden/pages/SoundsKidsPage").then((m) => ({ default: m.default })));
const VisualRewardsKidsPage = lazy(() => import("@/visual-golden/pages/RewardsKidsPage").then((m) => ({ default: m.default })));
const VisualKidsStoryGardenPage = lazy(() => import("@/visual-golden/pages/KidsStoryGardenPage").then((m) => ({ default: m.KidsStoryGardenPage })));
const VisualDailyPage = lazy(() => import("@/visual-golden/pages/DailyPage").then((m) => ({ default: m.DailyPage })));
const VisualAudioPage = lazy(() => import("@/visual-golden/pages/AudioPage").then((m) => ({ default: m.AudioPage })));
const VisualMihrabAudioPage = lazy(() => import("@/visual-golden/pages/MihrabAudioPage"));
const VisualMihrabHubPage = lazy(() => import("@/visual-golden/pages/MihrabHubPage"));
const VisualMihrabHifzPage = lazy(() => import("@/visual-golden/pages/MihrabHifzPage").then((m) => ({ default: m.MihrabHifzPage })));
const VisualMihrabFortressPage = lazy(() => import("@/visual-golden/pages/MihrabFortressPage"));
const VisualMihrabAtlasPage = lazy(() => import("@/visual-golden/pages/MihrabAtlasPage"));
const VisualMihrabShieldPage = lazy(() => import("@/visual-golden/pages/MihrabShieldPage"));
const VisualMihrabRiverPage = lazy(() => import("@/visual-golden/pages/MihrabRiverPage"));
const VisualMihrabTajweedPage = lazy(() => import("@/visual-golden/pages/MihrabTajweedPage"));
const VisualMihrabMeaningPage = lazy(() => import("@/visual-golden/pages/MihrabMeaningPage"));
const VisualMihrabKhatmaPage = lazy(() => import("@/visual-golden/pages/MihrabKhatmaPage"));
const VisualMihrabCirclePage = lazy(() => import("@/visual-golden/pages/MihrabCirclePage"));
const VisualMihrabRuqyahPage = lazy(() => import("@/visual-golden/pages/MihrabRuqyahPage"));
const VisualMihrabTimesPage = lazy(() => import("@/visual-golden/pages/MihrabTimesPage"));
const VisualMihrabPrayerPathPage = lazy(() => import("@/visual-golden/pages/MihrabPrayerPathPage"));
const VisualMihrabCalendarPage = lazy(() => import("@/visual-golden/pages/MihrabCalendarPage"));
const VisualMihrabZakatPage = lazy(() => import("@/visual-golden/pages/MihrabZakatPage"));
const VisualMihrabLibraryPage = lazy(() => import("@/visual-golden/pages/MihrabLibraryPage"));
const VisualMihrabNightPage = lazy(() => import("@/visual-golden/pages/MihrabNightPage"));
const VisualMihrabAccessPage = lazy(() => import("@/visual-golden/pages/MihrabAccessPage"));
const VisualMihrabBeginPage = lazy(() => import("@/visual-golden/pages/MihrabBeginPage"));
const VisualMihrabCardsPage = lazy(() => import("@/visual-golden/pages/MihrabCardsPage"));
const VisualBasirahPage = lazy(() => import("@/visual-golden/pages/BasirahPage").then((m) => ({ default: m.BasirahPage })));
const VisualRelationshipsPage = lazy(() => import("@/visual-golden/pages/RelationshipsPage").then((m) => ({ default: m.RelationshipsPage })));
const VisualMediaReviewPage = lazy(() => import("@/visual-golden/pages/MediaReviewPage").then((m) => ({ default: m.MediaReviewPage })));
const VisualNoorPage = lazy(() => import("@/visual-golden/pages/NoorPage").then((m) => ({ default: m.NoorPage })));
const VisualAboutPage = lazy(() => import("@/visual-golden/pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const VisualPrivacyPage = lazy(() => import("@/visual-golden/pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage })));
const VisualTermsPage = lazy(() => import("@/visual-golden/pages/TermsPage").then((m) => ({ default: m.TermsPage })));
const VisualContactPage = lazy(() => import("@/visual-golden/pages/ContactPage").then((m) => ({ default: m.ContactPage })));

function LibraryWorkRoute({ params }: { params: { workId: string } }) {
  return <VisualRoute><VisualLibraryPage initialWorkId={decodeURIComponent(params.workId)} /></VisualRoute>;
}

function VisualRoute({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  // T-004: children routes own a separate shell (no adult chrome, no floating
  // assistant). The route content stays identical; only the envelope changes.
  if (isKidsShellPath(location)) {
    return (
      <KidsShell pathname={location}>
        <Suspense fallback={<div className="vg-page-loading" role="status">جاري فتح الباب…</div>}>
          {children}
          <RouteReady />
        </Suspense>
      </KidsShell>
    );
  }
  // The whole Mihrab wing is one contained block: every `/mihrab*` section
  // renders inside the same frame, and moving between sections swaps the
  // content inside the block instead of loading a new scrolling page.
  const isMihrab = location === "/mihrab" || location.startsWith("/mihrab/");
  return (
    <VisualInstitutionShell>
      <Suspense fallback={<div className="vg-page-loading" role="status">جاري فتح الباب…</div>}>
        {isMihrab ? <MihrabWorkspace>{children}</MihrabWorkspace> : children}
        <RouteReady />
      </Suspense>
    </VisualInstitutionShell>
  );
}

function AppContent() {
  const { isOpen, closeBab, triggerContext } = useBabAlsamaa();
  const [location] = useLocation();
  // Mirror the signed-in user's personal state to their account (and recover
  // it on sign-in) without touching the device-only storage path.
  useAccountSync();
  // Signed-in bridge for the kids core store (child profile/progress/points/
  // badges server-backed; visitors keep the pure local store).
  useKidsCoreSync();
  // Mirrors the hifz ledger into the mh_hifz_* backend (child-scoped SRS
  // record) while signed in; the ledger itself rides the account blob.
  useMihrabHifzSync();
  const isVisualRoute = isCanonicalVisualPath(location);
  const isAccessRoute = location === "/access" || location === "/login";
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const { progress: bootProgress, done: bootDone } = useBootProgress();
  const arrival = useArrival();
  const [booted, setBooted] = useState(false);
  const finishBoot = useCallback(() => setBooted(true), []);

  // T-002: when an arrival ceremony is playing, the boot is covered by it, so
  // the boot loader is marked done instead of flashing after the splash.
  useEffect(() => {
    if (arrival.active) setBooted(true);
  }, [arrival.active]);

  useEffect(() => {
    // The rope thread reflects real route loading only; the destination's
    // RouteReady beacon completes it once the chunk has actually rendered.
    if (isVisualRoute) routeLoadStarted();
    else routeLoadFinished();
  }, [location, isVisualRoute]);

  useEffect(() => {
    // The admin console is a working tool, not a tour: it opens directly.
    if (typeof location === "string" && location.startsWith("/content-management")) {
      setShowWelcomeModal(false);
      return;
    }
    try {
      setShowWelcomeModal(
        localStorage.getItem("institution-welcome-seen") !== "true",
      );
    } catch {
      setShowWelcomeModal(false);
    }
    // Mount-only: route changes must never reopen a dismissed welcome dialog.
  }, []);

  const handleCloseWelcomeModal = () => {
    setShowWelcomeModal(false);
    try {
      localStorage.setItem("institution-welcome-seen", "true");
    } catch {
      // The dialog can still close when storage is unavailable.
    }
  };

  return (
    <>
      <Suspense fallback={<div className="min-h-screen grid place-items-center" role="status">جاري فتح الصفحة…</div>}>
      <Switch>
        <Route path="/access">
          {() => <AccessPage />}
        </Route>
        <Route path="/login">
          {() => <Redirect to="/access" />}
        </Route>
        <Route path="/">
          {() => <VisualRoute><VisualHomePage /></VisualRoute>}
        </Route>
        <Route path="/who-is-muhammad">
          {() => <VisualRoute><WhoIsMuhammadPage /></VisualRoute>}
        </Route>
        <Route path="/who-is-muhammad/:chapter">
          {() => <VisualRoute><WhoIsMuhammadPage /></VisualRoute>}
        </Route>
        <Route path="/sunnah">
          {() => <VisualRoute><VisualHadithPage /></VisualRoute>}
        </Route>
        <Route path="/hadith">
          {() => <VisualRoute><VisualHadithPage /></VisualRoute>}
        </Route>
        <Route path="/sources">
          {() => <VisualRoute><SourcesPage /></VisualRoute>}
        </Route>
        <Route path="/character">
          {() => <VisualRoute><WhoIsMuhammadPage defaultChapterId="family-and-personal-character" /></VisualRoute>}
        </Route>
        <Route path="/prophetic-day">
          {() => <VisualRoute><PropheticDayPage /></VisualRoute>}
        </Route>
        <Route path="/24-hours">
          {() => <VisualRoute><PropheticDayPage /></VisualRoute>}
        </Route>
        <Route path="/library/work/:workId" component={LibraryWorkRoute} />
        <Route path="/library">
          {() => <VisualRoute><VisualLibraryPage /></VisualRoute>}
        </Route>
        <Route path="/daily">
          {() => <VisualRoute><VisualDailyPage /></VisualRoute>}
        </Route>
        <Route path="/home">
          {() => <Redirect to="/" />}
        </Route>
        <Route path="/quran">
          {() => <VisualRoute><VisualQuranPage /></VisualRoute>}
        </Route>
        <Route path="/tafsir">
          {() => <VisualRoute><VisualTafsirPage /></VisualRoute>}
        </Route>
        <Route path="/quran-audio">
          {() => <VisualRoute><VisualAudioPage /></VisualRoute>}
        </Route>
        <Route path="/audio">
          {() => <VisualRoute><VisualAudioPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/audio">
          {() => <VisualRoute><VisualMihrabAudioPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab">
          {() => <VisualRoute><VisualMihrabHubPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz">
          {() => <VisualRoute><VisualMihrabHifzPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/fortress">
          {() => <VisualRoute><VisualMihrabFortressPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz/river">
          {() => <VisualRoute><VisualMihrabRiverPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz/atlas">
          {() => <VisualRoute><VisualMihrabAtlasPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/fortress/shield">
          {() => <VisualRoute><VisualMihrabShieldPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz/tajweed">
          {() => <VisualRoute><VisualMihrabTajweedPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz/meaning">
          {() => <VisualRoute><VisualMihrabMeaningPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz/khatma">
          {() => <VisualRoute><VisualMihrabKhatmaPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/hifz/circle">
          {() => <VisualRoute><VisualMihrabCirclePage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/fortress/ruqyah">
          {() => <VisualRoute><VisualMihrabRuqyahPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/times">
          {() => <VisualRoute><VisualMihrabTimesPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/prayer">
          {() => <VisualRoute><VisualMihrabPrayerPathPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/calendar">
          {() => <VisualRoute><VisualMihrabCalendarPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/zakat">
          {() => <VisualRoute><VisualMihrabZakatPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/library">
          {() => <VisualRoute><VisualMihrabLibraryPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/fortress/night">
          {() => <VisualRoute><VisualMihrabNightPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/accessibility">
          {() => <VisualRoute><VisualMihrabAccessPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/begin">
          {() => <VisualRoute><VisualMihrabBeginPage /></VisualRoute>}
        </Route>
        <Route path="/mihrab/service/cards">
          {() => <VisualRoute><VisualMihrabCardsPage /></VisualRoute>}
        </Route>
        <Route path="/daily-verse">
          {() => <VisualRoute><DailyVersePage /></VisualRoute>}
        </Route>
        <Route path="/bab-alsamaa-settings">
          {() => (
            <VisualRoute>
              <BabAlsamaaSettingsPage />
            </VisualRoute>
          )}
        </Route>
        <Route path="/islamic-ai-management">
          {() => <Redirect to="/basirah" />}
        </Route>
        <Route path="/al-mufti-al-mubeen">
          {() => <Redirect to="/basirah" />}
        </Route>
        <Route path="/basirah">
          {() => <VisualRoute><VisualBasirahPage /></VisualRoute>}
        </Route>
        <Route path="/digital-library">
          {() => <VisualRoute><VisualLibraryPage /></VisualRoute>}
        </Route>
        <Route path="/books">
          {() => <VisualRoute><VisualLibraryPage /></VisualRoute>}
        </Route>
        <Route path="/seerah/database">
          {() => <VisualRoute><VisualSeerahDatabasePage /></VisualRoute>}
        </Route>
        <Route path="/seerah/terrain">
          {() => <VisualRoute><VisualSeerahTerrainStudio /></VisualRoute>}
        </Route>
        <Route path="/seerah/universe">
          {() => <VisualRoute><VisualSeerahUniversePage /></VisualRoute>}
        </Route>
        <Route path="/seerah/world">
          {() => <VisualRoute><VisualSeerahWorldPage /></VisualRoute>}
        </Route>
        <Route path="/seerah/aws">
          {() => <VisualRoute><VisualSeerahAwsPage /></VisualRoute>}
        </Route>
        <Route path="/seerah">
          {() => <VisualRoute><VisualSeerahPage /></VisualRoute>}
        </Route>
        <Route path="/relationships">
          {() => <VisualRoute><VisualRelationshipsPage /></VisualRoute>}
        </Route>
        <Route path="/atlas">
          {() => <VisualRoute><VisualAtlasPage /></VisualRoute>}
        </Route>
        <Route path="/prayer-guide">
          {() => <VisualRoute><PrayerGuidePage /></VisualRoute>}
        </Route>
        <Route path="/daily-reminders">
          {() => <Redirect to="/daily" />}
        </Route>
        <Route path="/islamic-knowledge">
          {() => <VisualRoute><IslamicKnowledgePage /></VisualRoute>}
        </Route>
        <Route path="/five-pillars">
          {() => <VisualRoute><FivePillarsPage /></VisualRoute>}
        </Route>
        <Route path="/women-in-islam">
          {() => <VisualRoute><WomenInIslamPage /></VisualRoute>}
        </Route>
        <Route path="/kids/library">
          {() => <VisualRoute><VisualKidsStoryGardenPage /></VisualRoute>}
        </Route>
        <Route path="/kids">
          {() => <VisualRoute><VisualKidsPage /></VisualRoute>}
        </Route>
        <Route path="/quran-kids">
          {() => <VisualRoute><VisualQuranKidsPage /></VisualRoute>}
        </Route>
        <Route path="/prophets-kids">
          {() => <VisualRoute><VisualProphetsKidsPage /></VisualRoute>}
        </Route>
        <Route path="/seerah-kids">
          {() => <VisualRoute><VisualSeerahKidsPage /></VisualRoute>}
        </Route>
        <Route path="/games-kids">
          {() => <VisualRoute><VisualGamesKidsPage /></VisualRoute>}
        </Route>
        <Route path="/creative-kids">
          {() => <VisualRoute><VisualCreativeKidsPage /></VisualRoute>}
        </Route>
        <Route path="/values-kids">
          {() => <VisualRoute><VisualValuesKidsPage /></VisualRoute>}
        </Route>
        <Route path="/sounds-kids">
          {() => <VisualRoute><VisualSoundsKidsPage /></VisualRoute>}
        </Route>
        <Route path="/rewards-kids">
          {() => <VisualRoute><VisualRewardsKidsPage /></VisualRoute>}
        </Route>
        <Route path="/children-tv">
          {() => <VisualRoute><VisualKidsPage /></VisualRoute>}
        </Route>
        <Route path="/noor">
          {() => <VisualRoute><VisualNoorPage /></VisualRoute>}
        </Route>
        <Route path="/media-theater">
          {() => <Redirect to="/noor" />}
        </Route>
        <Route path="/media-review">
          {() => <VisualRoute><VisualMediaReviewPage /></VisualRoute>}
        </Route>
        <Route path="/ai-assistant">
          {() => <Redirect to="/basirah" />}
        </Route>
        <Route path="/calendar">
          {() => <VisualRoute><IslamicCalendarPage /></VisualRoute>}
        </Route>
        <Route path="/digital-tasbih">
          {() => <VisualRoute><DigitalTasbihPage /></VisualRoute>}
        </Route>
        <Route path="/qibla-compass">
          {() => <VisualRoute><QiblaCompassPage /></VisualRoute>}
        </Route>
        <Route path="/about">
          {() => <VisualRoute><VisualAboutPage /></VisualRoute>}
        </Route>
        <Route path="/privacy">
          {() => <VisualRoute><VisualPrivacyPage /></VisualRoute>}
        </Route>
        <Route path="/terms">
          {() => <VisualRoute><VisualTermsPage /></VisualRoute>}
        </Route>
        <Route path="/contact">
          {() => <VisualRoute><VisualContactPage /></VisualRoute>}
        </Route>
        <Route path="/dashboard">
          {() => (
            <AppLayout showSidebar={true}>
              <DashboardPage />
            </AppLayout>
          )}
        </Route>
        <Route path="/content-management">
          {() => <ContentManagementPage />}
        </Route>
        <Route component={NotFound} />
      </Switch>
      </Suspense>

      {!isVisualRoute && !isAccessRoute && (
        <Suspense fallback={null}>
        <>
          <BabAlsamaa
            isOpen={isOpen}
            onClose={closeBab}
            triggeredBy={triggerContext ? "auto" : "manual"}
          />
          <BabAlsamaaFAB />
          <WelcomeModal
            isOpen={showWelcomeModal}
            onClose={handleCloseWelcomeModal}
          />
        </>
        </Suspense>
      )}
      <RouteSweep location={location} />
      <NavigationThread />
      <OfflineTent />
      {/* SPL-04 / T-002: the boot loader is never stacked over an arrival
          ceremony. The splash is the exclusive first scene; the loader only
          appears if boot genuinely finishes after the ceremony has settled. */}
      {!booted && !arrival.active ? (
        <MigrationLoader progress={bootProgress} done={bootDone} onFinished={finishBoot} />
      ) : null}
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <ThemeProvider>
        <LanguageProvider>
          <ProgressProvider>
            <BabAlsamaaProvider>
              <DepthProvider>
                <TooltipProvider>
                  <div className="app font-cairo">
                    <a
                      href="#main-content"
                      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-[100] focus:rounded-lg focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
                    >
                      تخطَّ إلى المحتوى الرئيسي
                    </a>
                    <Router>
                      <AppContent />
                    </Router>
                    <Toaster />
                  </div>
                </TooltipProvider>
              </DepthProvider>
            </BabAlsamaaProvider>
          </ProgressProvider>
        </LanguageProvider>
      </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
