/**
 * SeerahWorldPage — Full-page entry point for the Living Seerah World.
 *
 * Route: /seerah/world?scene=<scene-id>
 *
 * This page hosts the LivingSeerahWorld component in immersive mode.
 * It handles scene selection, loading states, and exit navigation.
 */

import { Suspense, useCallback, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowRight, Compass, Mountain, RotateCcw } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { LivingSeerahWorld } from "@/visual-golden/components/seerah/world/LivingSeerahWorld";
import { SeerahStopStage } from "@/visual-golden/components/seerah/SeerahStopStage";
import { liveStageById } from "@/visual-golden/services/seerah-live";
import { getWorldScene, listWorldSceneIds, DEFAULT_WORLD_SCENE } from "@/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  WORLD_VIEWPOINT_LABELS_AR,
  getWorldViewpointIds,
  isWorldViewpointId,
  resolveWorldViewpoint,
  type WorldViewpointId,
} from "@/visual-golden/components/seerah/world/WorldViewpoints";
import {
  buildTravelUrl,
  markSceneVisited,
  resolveArrival,
} from "@/visual-golden/components/seerah/world/WorldTravel";
import { rewriteWorldNavigation } from "@/visual-golden/universe/navigation";
import type { WorldCore } from "@/visual-golden/universe/world-core";
import styles from "./SeerahWorldPage.module.css";

interface SeerahWorldPageProps {
  /** P01: reuse the working world under the opt-in universe shell. */
  basePath?: "/seerah/world" | "/seerah/universe";
  universeShell?: boolean;
  /** Eye P02: page-owned lifecycle core (universe shell only). */
  worldCore?: WorldCore;
}

export function SeerahWorldPage({
  basePath = "/seerah/world",
  universeShell = false,
  worldCore,
}: SeerahWorldPageProps) {
  const search = useSearch();
  const [, navigate] = useLocation();
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);

  /**
   * Travel URLs are authored against the legacy route. Inside the universe
   * shell they must keep both the route and the explicit opt-in flag, or the
   * visitor silently falls back to `/seerah/world` on the first gate.
   */
  const navigationContext = useMemo(() => ({ basePath, universeShell }), [basePath, universeShell]);
  const navigateWorld = useCallback(
    (url: string) => {
      navigate(rewriteWorldNavigation(url, navigationContext));
    },
    [navigate, navigationContext],
  );

  // Expose the dock clearance to portaled content (WorldTouchControls lookZone).
  // The worldLayer is portaled to document.body, so we set the variable on :root.
  useEffect(() => {
    const isHandset = typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches &&
      window.innerHeight > window.innerWidth &&
      window.innerHeight <= 844; // phone-sized portrait
    const value = isHandset ? "208px" : "0px";
    document.documentElement.style.setProperty("--world-bottom-space", value);
    return () => {
      document.documentElement.style.setProperty("--world-bottom-space", "0px");
    };
  }, []);

  const requestedSceneId = useMemo(
    () => new URLSearchParams(search).get("scene") ?? DEFAULT_WORLD_SCENE.id,
    [search],
  );

  /** The scene the traveller arrived from (travel gate → destination). */
  const fromSceneId = useMemo(() => {
    const raw = new URLSearchParams(search).get("from") ?? "";
    return getWorldScene(raw) ? raw : "";
  }, [search]);

  const scene = useMemo(() => getWorldScene(requestedSceneId) ?? DEFAULT_WORLD_SCENE, [requestedSceneId]);
  const allSceneIds = useMemo(() => listWorldSceneIds(), []);

  /**
   * The requested vantage point. Every world can be entered from four
   * authored places — the arrival, the road, the landmark and the open
   * landscape — and the choice is part of the address so a viewpoint can be
   * shared, revisited and captured as evidence.
   */
  const requestedView = useMemo<WorldViewpointId>(() => {
    const raw = new URLSearchParams(search).get("view");
    return isWorldViewpointId(raw, scene) ? raw : "entry";
  }, [search, scene]);

  const availableViewpoints = useMemo(() => getWorldViewpointIds(scene), [scene]);

  /** The resolved pose for the requested vantage point. */
  const viewpoint = useMemo(
    () => resolveWorldViewpoint(scene, requestedView),
    [scene, requestedView],
  );

  // The exact arrival pose for this journey — position + derived heading.
  const arrival = useMemo(() => {
    if (!fromSceneId) return null;
    return resolveArrival(fromSceneId, scene.id);
  }, [fromSceneId, scene.id]);

  const fromScene = useMemo(
    () => (fromSceneId ? getWorldScene(fromSceneId) : null),
    [fromSceneId],
  );

  /**
   * Some worlds have a matching battle-terrain studio. When one does, the
   * same station can be observed from the terrain rather than walked, so the
   * two Seerah surfaces are never dead ends.
   */
  const terrainEventId = useMemo(() => {
    const map: Record<string, string> = {
      "badr-valley": "badr",
      "uhud-mountain": "uhud",
      "khandaq-trench": "khandaq",
    };
    return map[scene.id] ?? "";
  }, [scene.id]);

  const backToReading = useCallback(() => {
    if (new URLSearchParams(search).get("return") === "atlas") {
      navigate("/atlas?table=open");
      return;
    }
    if (scene.canonicalRef?.chapterId) {
      const params = new URLSearchParams();
      params.set("chapter", scene.canonicalRef.chapterId);
      if (scene.canonicalRef.eventId) params.set("event", scene.canonicalRef.eventId);
      navigate(`/seerah?${params.toString()}`);
    } else {
      navigate("/seerah");
    }
  }, [navigate, scene, search]);

  const handleUnavailable = useCallback(() => {
    backToReading();
  }, [backToReading]);

  // Track reading progress
  useEffect(() => {
    recordReadingProgress({
      id: "seerah",
      surface: "seerah",
      path: `${basePath}?scene=${encodeURIComponent(scene.id)}`,
      titleAr: "السيرة النبوية",
      titleEn: "Prophetic Biography",
      locationAr: `العالم الحي: ${scene.nameAr}`,
      locationEn: `Living World: ${scene.id}`,
      completed: 0,
      total: scene.interactions.length + scene.exits.length,
      unitAr: "نقطة تفاعل",
      unitEn: "interaction points",
    });
  }, [basePath, recordReadingProgress, scene]);

  const switchScene = (sceneId: string) => {
    // Prefer the authored travel network so the traveller lands with a
    // real pose; scenes without a direct edge open on their entry point.
    const travel = buildTravelUrl(scene.id, sceneId);
    if (travel) {
      navigate(rewriteWorldNavigation(travel, navigationContext));
      return;
    }
    const params = new URLSearchParams(search);
    params.set("scene", sceneId);
    params.delete("from");
    navigate(rewriteWorldNavigation(`${basePath}?${params.toString()}`, navigationContext), { replace: true });
  };

  /** Move the traveller to another authored vantage point of this world. */
  const selectView = (viewId: WorldViewpointId) => {
    const params = new URLSearchParams(search);
    params.set("scene", scene.id);
    params.set("view", viewId);
    // An arrival pose belongs to the journey that brought the traveller in;
    // choosing a vantage point explicitly releases it.
    params.delete("from");
    navigate(rewriteWorldNavigation(`${basePath}?${params.toString()}`, navigationContext));
  };

  /** Persist the visit locally so the station log can show the route. */
  const handleSceneVisited = useCallback((sceneId: string) => {
    markSceneVisited(sceneId);
  }, []);

  /**
   * Curated journey stop: /seerah/world?stop=<id>. It opens the stop's real
   * scene with the stage presentation and cinematic chrome, reusing the same
   * engine and the existing deep-link route instead of a competing surface.
   */
  const stage = useMemo(() => liveStageById(new URLSearchParams(search).get("stop")), [search]);
  if (stage) {
    const stageLayer = (
      <main className={styles.worldLayer} data-visual="seerah-world-layer" role="main" aria-label={`العالم الحي: ${stage.sceneId}`}>
        <h1 className={styles.srOnly}>المحطة الحية — {stage.stop.titleAr}</h1>
        <SeerahStopStage stage={stage} />
      </main>
    );
    return (
      <div
        className={styles.page}
        data-visual="seerah-world-page"
        data-scene={stage.sceneId}
        data-stage={stage.stop.id}
        dir="rtl"
        lang="ar"
      >
        <div className={styles.stage} aria-hidden="true" />
        {createPortal(stageLayer, document.body)}
      </div>
    );
  }

  // The world's canvas + HUD are a fixed viewport layer; the page chrome
  // (dock, exit) must share that layer so it stacks ABOVE the world instead
  // of being buried under it. Portaled to <body> — no ancestor transform can
  // trap the fixed children, and the shell stays mounted underneath.
  // A <main> landmark is required for accessibility; the stage branch above
  // already has one, so we mirror it here for the regular world view.
  const stageLayer = (
    <main className={styles.worldLayer} data-visual="seerah-world-layer" role="main" aria-label={`العالم الحي: ${scene.nameAr}`}>
      <h1 className={styles.srOnly}>العالم الحي — {scene.nameAr}</h1>
      <Suspense
        fallback={
          <div className={styles.loading} data-visual="seerah-world-loading" role="status">
            <Compass size={24} aria-hidden />
            <span>يُبنى العالم الحي…</span>
          </div>
        }
      >
        <LivingSeerahWorld
          key={`${scene.id}:${requestedView}`}
          sceneId={scene.id}
          immersive
          initialPosition={arrival?.position ?? viewpoint.position}
          initialYaw={arrival?.yaw ?? viewpoint.yaw}
          viewpointId={arrival ? "arrival" : requestedView}
          travelFromAr={fromScene?.nameAr}
          onSceneVisited={handleSceneVisited}
          onExit={backToReading}
          onUnavailable={handleUnavailable}
          onNavigate={navigateWorld}
          observer={worldCore}
        />
      </Suspense>

      {/* Scene selector dock */}
      <nav className={styles.dock} aria-label="بيئات العالم الحي" data-world-dock="true">
        <div className={styles.dockScenes} data-world-rail="scenes">
          {allSceneIds.map((sceneId) => {
            const s = getWorldScene(sceneId);
            if (!s) return null;
            const isActive = sceneId === scene.id;
            return (
              <button
                key={sceneId}
                type="button"
                className={`${styles.dockScene} ${isActive ? styles.dockSceneActive : ""}`}
                onClick={() => switchScene(sceneId)}
                aria-current={isActive ? "true" : undefined}
                aria-label={isActive ? `${s.nameAr} (الحالي)` : s.nameAr}
                title={s.nameAr}
              >
                <span className={styles.dockSceneLabel}>{s.nameAr}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.dockViews} role="group" aria-label="مشاهد العالم الحي" data-world-rail="views">
          {availableViewpoints.map((viewId) => (
            <button
              key={viewId}
              type="button"
              className={`${styles.dockView} ${viewId === requestedView ? styles.dockViewActive : ""}`}
              onClick={() => selectView(viewId)}
              aria-current={viewId === requestedView ? "true" : undefined}
              aria-label={`${WORLD_VIEWPOINT_LABELS_AR[viewId]} — ${scene.nameAr}`}
              data-visual="world-viewpoint"
              data-viewpoint={viewId}
            >
              {WORLD_VIEWPOINT_LABELS_AR[viewId]}
            </button>
          ))}
        </div>

        <div className={styles.dockLinks} data-world-rail="links">
          {universeShell ? (
            <>
              <Link
                href={`${basePath}?${new URLSearchParams(search).toString()}`}
                className={`${styles.dockLink} ${styles.dockLinkActive}`}
                aria-current="page"
                data-visual="universe-mode-scene"
              >
                <Mountain size={13} aria-hidden /> المشهد
              </Link>
              <Link
                href={scene.canonicalRef?.eventId ? `/atlas?event=${encodeURIComponent(scene.canonicalRef.eventId)}` : "/atlas"}
                className={styles.dockLink}
                data-visual="universe-mode-map"
              >
                <Compass size={13} aria-hidden /> الخريطة
              </Link>
              <Link
                href={scene.canonicalRef?.chapterId
                  ? `/seerah?chapter=${encodeURIComponent(scene.canonicalRef.chapterId)}${scene.canonicalRef.eventId ? `&event=${encodeURIComponent(scene.canonicalRef.eventId)}` : ""}`
                  : "/seerah"
                }
                className={styles.dockLink}
                data-visual="universe-mode-record"
              >
                <RotateCcw size={13} aria-hidden /> السجل
              </Link>
            </>
          ) : (
            <>
              <Link
                href={scene.canonicalRef?.chapterId
                  ? `/seerah?chapter=${encodeURIComponent(scene.canonicalRef.chapterId)}${scene.canonicalRef.eventId ? `&event=${encodeURIComponent(scene.canonicalRef.eventId)}` : ""}`
                  : "/seerah"
                }
                className={styles.dockLink}
              >
                <RotateCcw size={13} aria-hidden /> سجل الحدث
              </Link>
              <Link href="/seerah" className={styles.dockLink}>
                <ArrowRight size={13} aria-hidden /> درب السيرة
              </Link>
              {terrainEventId ? (
                <Link
                  href={`/seerah/terrain?event=${encodeURIComponent(terrainEventId)}`}
                  className={styles.dockLink}
                  data-visual="world-to-terrain"
                >
                  <Mountain size={13} aria-hidden /> أرضية المراقبة
                </Link>
              ) : null}
              <Link href="/atlas" className={styles.dockLink}>
                <Compass size={13} aria-hidden /> الأطلس
              </Link>
            </>
          )}
        </div>

        {/* Handset plaque: the chrome carries the reconstruction label, so it
            can never be buried under the thumb controls. */}
        <p className={styles.dockDisclosure} data-visual="world-disclosure-dock">
          <span>{scene.disclosureAr}</span>
          <span className={styles.dockAttribution}>
            الشخصيات البيئية المعروضة: تمثيلات إجرائية بسيطة، دون ملامح أو هوية، وليست صورًا لأشخاص بعينهم.
          </span>
        </p>
      </nav>
    </main>
  );

  return (
    <div
      className={styles.page}
      data-visual="seerah-world-page"
      data-scene={scene.id}
      dir="rtl"
      lang="ar"
    >
      {/* In-flow placeholder keeps the route's layout height while the
          fixed world layer owns the viewport. */}
      <div className={styles.stage} aria-hidden="true" />
      {createPortal(stageLayer, document.body)}
    </div>
  );
}

SeerahWorldPage.displayName = "SeerahWorldPage";
