import {
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link } from "wouter";
import {
  ArrowUpLeft,
  BookOpen,
  Check,
  Compass,
  Globe2,
  Layers,
  MapPin,
  Maximize2,
  Mountain,
  RotateCcw,
  Route as RouteIcon,
  Users,
  Waves,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ATLAS_NODES, type AtlasNode } from "@/visual-golden/services/atlas";
import {
  atlasPlaceDatabaseHref,
  seerahEventsForAtlasNode,
  seerahPlaceForAtlasNode,
} from "@/visual-golden/services/atlas-seerah";
import { art } from "@/visual-golden/mock/art";
import styles from "./AtlasReferenceStage.module.css";

const ASSET_ROOT = "/visual-golden/art/atlas-reference";

type LayerId = "places" | "routes" | "tribes" | "regions" | "features";

interface ReferencePlace {
  key: string;
  name: string;
  en: string;
  x: number;
  y: number;
  blurbAr: string;
  image: string;
}

/**
 * Fixed illustration slots on the approved atlas plate. These are *not*
 * geographic coordinates: they are percentage positions on the artwork.
 */
const REFERENCE_PLACES: ReferencePlace[] = [
  {
    key: "makkah",
    name: "مكة المكرمة",
    en: "Makkah",
    x: 34.5,
    y: 66,
    blurbAr: "مولد النبي ﷺ ومسقط رأس الرسالة، وفيها المسجد الحرام والكعبة.",
    image: art.sceneMakkah,
  },
  {
    key: "madinah",
    name: "المدينة المنورة",
    en: "Madinah",
    x: 37.4,
    y: 47,
    blurbAr:
      "دار الهجرة، ومركز الدولة الإسلامية الأولى، ومنطلق نشر الرسالة في الجزيرة العربية.",
    image: `${ASSET_ROOT}/madinah-explore.webp`,
  },
  {
    key: "badr",
    name: "بدر",
    en: "Badr",
    x: 23.5,
    y: 54.5,
    blurbAr: "موقع أول غزوة كبرى، في رمضان من السنة الثانية للهجرة.",
    image: art.sceneBadr,
  },
  {
    key: "uhud",
    name: "جبل أحد",
    en: "Uhud",
    x: 35.5,
    y: 42.5,
    blurbAr: "جبل عند المدينة المنورة، شهد غزوة أحد في السنة الثالثة للهجرة.",
    image: art.sceneUhud,
  },
  {
    key: "hira",
    name: "غار حراء",
    en: "Hira",
    x: 35.2,
    y: 63,
    blurbAr: "غار في جبل النور، نزل فيه الوحي أول مرة.",
    image: art.sceneHira,
  },
  {
    key: "thawr",
    name: "غار ثور",
    en: "Thawr",
    x: 31.4,
    y: 73,
    blurbAr: "غار اختبأ فيه النبي ﷺ وأبو بكر الصديق أثناء الهجرة.",
    image: art.sceneHijrah,
  },
  {
    key: "quba",
    name: "قباء",
    en: "Quba",
    x: 39.2,
    y: 50.5,
    blurbAr: "موضع أول مسجد أسسه النبي ﷺ عند وصوله إلى المدينة.",
    image: art.sceneMadinah,
  },
  {
    key: "abwa",
    name: "الأبواء",
    en: "al-Abwa",
    x: 29.5,
    y: 58,
    blurbAr: "موضع بين مكة والمدينة، توفيت فيه آمنة بنت وهب أم النبي ﷺ.",
    image: art.sceneHijrah,
  },
  {
    key: "safa",
    name: "جبل الصفا",
    en: "Safa",
    x: 36.2,
    y: 68,
    blurbAr: "جبل في المسجد الحرام، عنده بدأ النبي ﷺ الدعوة العلنية.",
    image: art.sceneMakkah,
  },
];

const PLACE_ENTRIES = REFERENCE_PLACES.flatMap((place) => {
  const node = ATLAS_NODES.find((item) => item.name === place.name);
  return node ? [{ ...place, node }] : [];
});

const PLACE_BY_KEY = new Map(PLACE_ENTRIES.map((place) => [place.key, place]));

const firstMentionOrder = (node: AtlasNode) =>
  Math.min(...node.mentions.map((mention) => mention.chapterOrder));

const ROUTE_PLACES = [...PLACE_ENTRIES].sort(
  (a, b) => firstMentionOrder(a.node) - firstMentionOrder(b.node),
);

const ROUTE_PATH = ROUTE_PLACES.map(
  (place, index) => `${index === 0 ? "M" : "L"} ${place.x} ${place.y}`,
).join(" ");

const TRADE_PATHS = [
  "M 34.5 66 C 29 52 21 34 16 22",
  "M 34.5 66 C 37 76 42 82 48 88",
];

const LAYERS: Array<{
  id: LayerId;
  ar: string;
  en: string;
  hint: string;
  icon: typeof MapPin;
}> = [
  { id: "places", ar: "المواقع والمدن", en: "Places & Cities", hint: "مواضع مسجلة", icon: MapPin },
  { id: "routes", ar: "طرق الرحلات والغزوات", en: "Routes & Campaigns", hint: "مسار سردي", icon: RouteIcon },
  { id: "tribes", ar: "القبائل", en: "Tribes", hint: "نطاقات تقريبية", icon: Users },
  { id: "regions", ar: "الحدود والمناطق", en: "Regions & Territories", hint: "مناطق عامة", icon: Layers },
  { id: "features", ar: "المظاهر الجغرافية", en: "Geographic Features", hint: "بحار وجبال", icon: Mountain },
];

const CATEGORY_CARDS = [
  { id: "places", layer: "places", image: "card-full-places.webp", ar: "الأماكن", en: "Places" },
  { id: "routes", layer: "routes", image: "card-full-routes.webp", ar: "الطرق", en: "Routes" },
  { id: "tribes", layer: "tribes", image: "card-full-tribes.webp", ar: "القبائل", en: "Tribes" },
  { id: "regions", layer: "regions", image: "card-full-regions.webp", ar: "المناطق", en: "Regions" },
  { id: "trade", layer: "routes", image: "card-full-trade.webp", ar: "طرق التجارة", en: "Trade Paths" },
  { id: "landscapes", layer: "features", image: "card-full-landscapes.webp", ar: "المظاهر التاريخية", en: "Historic Landscapes" },
] as const;

const CATEGORY_HINTS: Record<string, string> = {
  places: "مواضع السيرة المسجلة — اضغط أي علامة لقراءة بطاقتها.",
  routes: "مسار سردي تخطيطي يربط المواضع بحسب ورودها في فصول السيرة.",
  tribes: "أسماء قبائل واردة في السيرة ونطاقاتها التقريبية للعرض — بلا حدود مرسومة.",
  regions: "مناطق جغرافية عامة للعرض — ليست حدودًا سياسية ولا مساحية.",
  trade: "طرق التجارة إلى الشام واليمن — خطوط تخطيطية لا مسارات مساحية.",
  landscapes: "بحار وجبال ومواضع طبيعية في الجزيرة العربية — طبقة للعرض.",
};

const TRIBE_MARKERS = [
  { name: "قريش", x: 32.5, y: 67 },
  { name: "الأنصار", x: 38.5, y: 46 },
  { name: "ثقيف", x: 46, y: 70.5 },
  { name: "هوازن", x: 44, y: 61 },
  { name: "غطفان", x: 45, y: 38 },
  { name: "بنو حنيفة", x: 72.5, y: 53 },
];

const REGION_MARKERS = [
  { name: "الحجاز", x: 30, y: 44 },
  { name: "نجد", x: 55, y: 45 },
  { name: "تهامة", x: 25, y: 67 },
  { name: "اليمن", x: 48, y: 84 },
  { name: "الشام", x: 18, y: 12 },
  { name: "العراق", x: 42, y: 8 },
  { name: "فارس", x: 84, y: 17 },
  { name: "البحرين", x: 68, y: 38 },
];

const FEATURE_MARKERS = [
  { name: "البحر الأحمر", x: 17.5, y: 59, icon: Waves },
  { name: "الخليج الفارسي", x: 70, y: 42, icon: Waves },
  { name: "بحر العرب", x: 88, y: 76, icon: Waves },
  { name: "جبال الحجاز", x: 27, y: 50, icon: Mountain },
];

interface Props {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  onOpenPlace?: (nodeId: string) => void;
}

export function AtlasReferenceStage({ eyebrow, title, subtitle, onOpenPlace }: Props) {
  const archId = `atlas-card-arch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [selectedKey, setSelectedKey] = useState(() =>
    PLACE_BY_KEY.has("madinah") ? "madinah" : PLACE_ENTRIES[0]?.key ?? "",
  );
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({
    places: true,
    routes: true,
    tribes: true,
    regions: false,
    features: true,
  });

  const selected = PLACE_BY_KEY.get(selectedKey) ?? PLACE_ENTRIES[0];
  const selectedSeerah = useMemo(
    () => (selected ? seerahPlaceForAtlasNode(selected.node) : null),
    [selected],
  );
  const selectedEvents = useMemo(
    () => (selected ? seerahEventsForAtlasNode(selected.node) : []),
    [selected],
  );
  const selectedDbHref = selectedSeerah
    ? atlasPlaceDatabaseHref(selectedSeerah)
    : "/seerah/database";

  const hint = activeCategory
    ? CATEGORY_HINTS[activeCategory]
    : "اختر طبقة أو موضعًا على اللوحة لاستكشافه.";

  const placeLayerOn = layers.places;
  const routesOn = layers.routes;
  const tradeEmphasis = activeCategory === "trade";

  const toggleLayer = (id: LayerId) => {
    const turningOff = layers[id];
    setLayers((current) => ({ ...current, [id]: !current[id] }));
    if (turningOff) {
      setActiveCategory((current) => {
        if (!current) return current;
        const card = CATEGORY_CARDS.find((item) => item.id === current);
        return card?.layer === id ? null : current;
      });
    }
  };

  const activateCategory = (card: (typeof CATEGORY_CARDS)[number]) => {
    const same = activeCategory === card.id;
    setActiveCategory(same ? null : card.id);
    setLayers((current) => ({ ...current, [card.layer]: !same }));
    if (!same) {
      const focusKey =
        card.id === "places"
          ? "makkah"
          : card.id === "routes"
            ? "badr"
            : card.id === "trade"
              ? "makkah"
              : card.id === "landscapes"
                ? "uhud"
                : "madinah";
      if (PLACE_BY_KEY.has(focusKey)) setSelectedKey(focusKey);
    }
  };

  const openSelected = () => {
    if (selected && onOpenPlace) onOpenPlace(selected.node.id);
  };

  return (
    <div className={styles.stage} data-visual="atlas-reference-stage">
      <svg className={styles.clipDefs} width="0" height="0" aria-hidden="true">
        <defs>
          <clipPath id={archId} clipPathUnits="objectBoundingBox">
            <path d="M0.025,0.965 L0.025,0.35 C0.025,0.285 0.07,0.245 0.13,0.195 C0.255,0.09 0.4,0.018 0.5,0.004 C0.6,0.018 0.745,0.09 0.87,0.195 C0.93,0.245 0.975,0.285 0.975,0.35 L0.975,0.965 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className={styles.ambient} aria-hidden="true">
        <span className={styles.speck} style={{ left: "12%", top: "22%", animationDelay: "-2s" }} />
        <span className={styles.speck} style={{ left: "71%", top: "16%", animationDelay: "-5s" }} />
        <span className={styles.speck} style={{ left: "84%", top: "48%", animationDelay: "-8s" }} />
        <span className={styles.speck} style={{ left: "22%", top: "62%", animationDelay: "-3.5s" }} />
        <span className={styles.speck} style={{ left: "55%", top: "71%", animationDelay: "-6.5s" }} />
      </div>

      <header className={styles.plaque}>
        <span className={styles.crest} aria-hidden="true">
          <Globe2 size={17} />
        </span>
        {eyebrow ? <p className={styles.plaqueEyebrow}>{eyebrow}</p> : null}
        <div className={styles.plaqueTitle}>{title}</div>
        {subtitle ? <div className={styles.plaqueSub}>{subtitle}</div> : null}
        <span className={styles.plaqueRule} aria-hidden="true" />
      </header>

      <div className={styles.ribbon}>
        <span>خرائط تفاعلية للبلاد والطرق والمواقع في السيرة النبوية</span>
        <i aria-hidden="true" />
        <small>Interactive Maps of Lands, Routes, and Key Locations in the Seerah</small>
      </div>

      <div className={styles.layout}>
        <div className={styles.mapColumn}>
          <div className={styles.mapFrame}>
            <div className={styles.mapViewport}>
              <div
                className={styles.mapScroll}
                style={{ "--map-zoom": zoom } as CSSProperties}
              >
                <img
                  className={styles.mapPlate}
                  src={`${ASSET_ROOT}/map-plate.webp`}
                  alt="لوحة فنية لشبه الجزيرة العربية تحمل أسماء المواضع ومسارات ذهبية تخطيطية — ليست خريطة مساحية."
                />
                <div className={styles.mapGrade} aria-hidden="true" />

                <div className={styles.mapOverlay}>
                  {routesOn ? (
                    <svg
                      className={styles.routeSvg}
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path className={styles.routeGlow} d={ROUTE_PATH} />
                      <path className={styles.routeLine} d={ROUTE_PATH} />
                      {tradeEmphasis
                        ? TRADE_PATHS.map((path) => (
                            <path key={path} className={styles.tradeLine} d={path} />
                          ))
                        : null}
                      {ROUTE_PLACES.map((place) => (
                        <circle
                          key={place.key}
                          className={styles.routeDot}
                          cx={place.x}
                          cy={place.y}
                          r="0.34"
                        />
                      ))}
                    </svg>
                  ) : null}

                  {layers.regions
                    ? REGION_MARKERS.map((region) => (
                        <span
                          key={region.name}
                          className={styles.regionChip}
                          style={{ left: `${region.x}%`, top: `${region.y}%` }}
                        >
                          {region.name}
                        </span>
                      ))
                    : null}

                  {layers.tribes
                    ? TRIBE_MARKERS.map((tribe) => (
                        <span
                          key={tribe.name}
                          className={styles.tribeChip}
                          style={{ left: `${tribe.x}%`, top: `${tribe.y}%` }}
                        >
                          <Users size={10} aria-hidden="true" />
                          {tribe.name}
                        </span>
                      ))
                    : null}

                  {layers.features
                    ? FEATURE_MARKERS.map((feature) => {
                        const Icon = feature.icon;
                        return (
                          <span
                            key={feature.name}
                            className={styles.featureChip}
                            style={{ left: `${feature.x}%`, top: `${feature.y}%` }}
                          >
                            <Icon size={10} aria-hidden="true" />
                            {feature.name}
                          </span>
                        );
                      })
                    : null}

                  {placeLayerOn
                    ? PLACE_ENTRIES.map((place) => {
                        const active = place.key === selected?.key;
                        return (
                          <button
                            key={place.key}
                            type="button"
                            className={active ? `${styles.pin} ${styles.pinOn}` : styles.pin}
                            style={{ left: `${place.x}%`, top: `${place.y}%` }}
                            onClick={() => setSelectedKey(place.key)}
                            aria-pressed={active}
                            aria-label={`${place.name} — ${place.en}`}
                          >
                            <span className={styles.pinCore} aria-hidden="true" />
                            <span className={styles.pinTip} aria-hidden="true">
                              {place.name}
                            </span>
                          </button>
                        );
                      })
                    : null}
                </div>
              </div>
            </div>

            <div className={styles.mapControls} aria-label="أدوات الخريطة">
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(1.6, Number((value + 0.12).toFixed(2))))}
                disabled={zoom >= 1.6}
                aria-label="تكبير الخريطة"
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.max(1, Number((value - 0.12).toFixed(2))))}
                disabled={zoom <= 1}
                aria-label="تصغير الخريطة"
              >
                <ZoomOut size={15} />
              </button>
              <button type="button" onClick={() => setZoom(1)} aria-label="إعادة ضبط تكبير الخريطة">
                <RotateCcw size={14} />
              </button>
            </div>

            <span className={styles.mapBadge}>
              <Compass size={12} aria-hidden="true" />
              لوحة فنية · تخطيطية
            </span>
          </div>

          <div
            className={styles.categoryRow}
            role="group"
            aria-label="طبقات الأطلس المصوّرة"
          >
            {CATEGORY_CARDS.map((card) => {
              const active = activeCategory === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  className={active ? `${styles.categoryCard} ${styles.categoryOn}` : styles.categoryCard}
                  onClick={() => activateCategory(card)}
                  aria-pressed={active}
                  aria-label={`${card.ar} — ${card.en}`}
                  title={`${card.ar} · ${card.en}`}
                >
                  <img
                    src={`${ASSET_ROOT}/${card.image}`}
                    alt=""
                    style={{ clipPath: `url(#${archId})` }}
                  />
                </button>
              );
            })}
          </div>

          <div className={styles.deskBand} aria-hidden="true">
            <img className={styles.deskLeft} src={`${ASSET_ROOT}/desk-left.webp`} alt="" />
            <img className={styles.deskRight} src={`${ASSET_ROOT}/desk-right.webp`} alt="" />
          </div>

          <p className={styles.mapNote} aria-live="polite">
            <span className={styles.noteDot} aria-hidden="true" />
            {hint}
            <span className={styles.mapNoteEn}>Illustration slots · not survey coordinates</span>
          </p>
        </div>

        <aside className={styles.rail}>
          <section className={styles.panel} aria-labelledby="atlas-layers-title">
            <header className={styles.panelHead}>
              <span className={styles.panelIcon} aria-hidden="true">
                <Layers size={16} />
              </span>
              <div>
                <h3 id="atlas-layers-title">طبقات الخريطة</h3>
                <span>Map Layers</span>
              </div>
            </header>

            <ul className={styles.layerList}>
              {LAYERS.map((layer) => {
                const Icon = layer.icon;
                const on = layers[layer.id];
                return (
                  <li key={layer.id}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      className={styles.layerButton}
                      onClick={() => toggleLayer(layer.id)}
                    >
                      <span className={styles.layerIcon} aria-hidden="true">
                        <Icon size={14} />
                      </span>
                      <span className={styles.layerText}>
                        <strong>{layer.ar}</strong>
                        <span>
                          {layer.en} · {layer.hint}
                        </span>
                      </span>
                      <span className={styles.layerSwitch} data-on={on ? "true" : "false"} aria-hidden="true">
                        <Check size={12} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <p className={styles.layerNote}>
              اللوحة الفنية ثابتة، وهذه الطبقات تتحكم في العلامات والمسارات التفاعلية فوقها.
              المواضع تخطيطية، والقبائل والمناطق نطاقات عامة للعرض بلا حدود سياسية.
            </p>
          </section>

          <section className={styles.panel} aria-labelledby="atlas-explore-title" aria-live="polite">
            <header className={styles.panelHead}>
              <span className={styles.panelIcon} aria-hidden="true">
                <MapPin size={16} />
              </span>
              <div>
                <h3 id="atlas-explore-title">استكشاف موقع</h3>
                <span>Explore a Location</span>
              </div>
            </header>

            {selected ? (
              <>
                <figure className={styles.exploreMedia}>
                  <img src={selected.image} alt={`مشهد فني لـ${selected.name}`} />
                  <button
                    type="button"
                    className={styles.exploreJump}
                    onClick={openSelected}
                    aria-label={`فتح بطاقة ${selected.name}`}
                    disabled={!onOpenPlace}
                  >
                    <ArrowUpLeft size={16} />
                  </button>
                  <figcaption>
                    <span>{selected.name}</span>
                    <small>{selected.en}</small>
                  </figcaption>
                </figure>

                <div className={styles.exploreBody}>
                  <div className={styles.exploreMeta}>
                    <span>{selectedEvents.length.toLocaleString("ar-EG")} أحداث مسجلة</span>
                    <span>{selected.node.mentions.length.toLocaleString("ar-EG")} إحالة في السيرة</span>
                  </div>
                  <p>{selected.blurbAr}</p>
                  <div className={styles.exploreActions}>
                    <button
                      type="button"
                      className={styles.explorePrimary}
                      onClick={openSelected}
                      disabled={!onOpenPlace}
                    >
                      <Maximize2 size={14} aria-hidden="true" /> افتح بطاقة الموضع
                    </button>
                    <Link href={selectedDbHref} className={styles.exploreLink}>
                      <BookOpen size={14} aria-hidden="true" /> السجل الزمني
                    </Link>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
