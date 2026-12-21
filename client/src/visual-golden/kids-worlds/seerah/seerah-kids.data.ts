/**
 * Kids Worlds — Seerah («المخطوطة المضيئة») data layer.
 *
 * R2 contract: NOTHING here is authored religious text. Every sentence shown
 * in a station card is read verbatim from the governed databases:
 *   - events:  `client/src/data/seerah` (SEERAH_EVENTS, pending editorial review)
 *   - places:  `client/src/data/seerah/places` (SEERAH_PLACES)
 *   - azkar:   `client/src/data/azkarData` (salawat lookup)
 *
 * The salawat phrase is looked up in the azkar source; the platform has not
 * cleared a salawat matn yet, so `getSalawatText()` returns null today and the
 * gate shows «ﷺ» only (D06 — PENDING_SOURCE recorded in DECISIONS.md).
 *
 * Map geometry is schematic (a reading scroll, not a survey): coordinates are
 * hand-placed on a 1000x600 viewBox and the places registry already carries
 * the honesty note about approximate modern identifications.
 */
import { getSeerahEvent, getSeerahPlace } from "@/data/seerah";
import { AZKAR_DATA } from "@/data/azkarData";
import { registerLearnLine } from "../core/learn-lines";

export type StationMotif =
  | "kaaba"
  | "cave"
  | "town-hill"
  | "mosque"
  | "valley-water"
  | "mountain"
  | "conquest";

export interface SeerahStation {
  /** Stable station id (equals the governed event id). */
  id: string;
  /** Governed event id — the card text is read from this record verbatim. */
  eventId: string;
  /** Governed place id. */
  placeId: string;
  /** Station display name, verbatim from place.nameAr or event.titleAr. */
  nameAr: string;
  /** Schematic scroll-map coordinate (viewBox 1000x600). */
  x: number;
  y: number;
  /** Chronological order (mirrors event.order). */
  order: number;
  /** Abstract place/tool motif — geometry only, never a being (R1). */
  motif: StationMotif;
}

/**
 * The seven stations of the children's seerah journey, in chronological order.
 * Motifs abstract the place (House, cave, hill-town, mosque, valley water,
 * mountain, radiating House) consistent with each event's `visualKey` and the
 * place note — no figures, no implied presence.
 */
const SEERAH_STATION_SEEDS: readonly SeerahStation[] = [
  {
    id: "year-of-elephant",
    eventId: "year-of-elephant",
    placeId: "makkah",
    nameAr: "مكة المكرمة",
    x: 640,
    y: 470,
    order: 1,
    motif: "kaaba",
  },
  {
    id: "first-revelation",
    eventId: "first-revelation",
    placeId: "hira",
    nameAr: "غار حراء",
    x: 596,
    y: 424,
    order: 2,
    motif: "cave",
  },
  {
    id: "taif-journey",
    eventId: "taif-journey",
    placeId: "taif",
    nameAr: "الطائف",
    x: 762,
    y: 505,
    order: 3,
    motif: "town-hill",
  },
  {
    id: "entry-madinah",
    eventId: "entry-madinah",
    placeId: "madinah",
    nameAr: "المدينة المنورة",
    x: 498,
    y: 282,
    order: 4,
    motif: "mosque",
  },
  {
    id: "badr",
    eventId: "badr",
    placeId: "badr",
    nameAr: "بدر",
    x: 432,
    y: 428,
    order: 5,
    motif: "valley-water",
  },
  {
    id: "uhud",
    eventId: "uhud",
    placeId: "uhud",
    nameAr: "جبل أحد",
    x: 524,
    y: 208,
    order: 6,
    motif: "mountain",
  },
  {
    id: "mecca-conquest",
    eventId: "mecca-conquest",
    placeId: "makkah",
    nameAr: "فتح مكة",
    x: 688,
    y: 512,
    order: 7,
    motif: "conquest",
  },
];

/**
 * Names and chronological order are always verbatim from the governed records:
 * the conquest station names itself after its event title; the others after
 * their place. A broken binding throws at module load instead of rendering.
 */
export const SEERAH_STATIONS: SeerahStation[] = SEERAH_STATION_SEEDS.map((station) => {
  const place = getSeerahPlace(station.placeId);
  const event = getSeerahEvent(station.eventId);
  if (!place || !event) {
    throw new Error(`seerah kids station binding broken: ${station.id}`);
  }
  return {
    ...station,
    nameAr: station.id === "mecca-conquest" ? event.titleAr : place.nameAr,
    order: event.order,
  };
});

export interface SeerahStationCard {
  id: string;
  titleAr: string;
  dateTextAr: string;
  summaryAr: string;
  significanceAr: string;
  placeNoteAr: string;
  regionAr: string;
  /** Source loci, verbatim from the event citations. */
  sourcesAr: string[];
  motif: StationMotif;
}

/**
 * The reverent station card: every string is verbatim source text.
 * Returns null when the governed record is missing (never invents a fallback).
 */
export function getStationCard(stationId: string): SeerahStationCard | null {
  const station = SEERAH_STATIONS.find((s) => s.id === stationId);
  if (!station) return null;
  const event = getSeerahEvent(station.eventId);
  const place = getSeerahPlace(station.placeId);
  if (!event || !place) return null;
  return {
    id: station.id,
    titleAr: event.titleAr,
    dateTextAr: event.dateTextAr,
    summaryAr: event.summaryAr,
    significanceAr: event.significanceAr,
    placeNoteAr: place.noteAr,
    regionAr: place.regionAr,
    sourcesAr: event.sources.map((citation) => citation.locusAr),
    motif: station.motif,
  };
}

const SALAWAT_RE = /صلى الله عليه وسلم|صلِّ على|الصلاة على النبي/;

/**
 * R2 source lookup for the gate phrase. The azkar corpus has not cleared a
 * salawat matn yet, so this returns null today; the gate then shows «ﷺ» only
 * and the gap stays recorded as PENDING_SOURCE (D06). If a source entry ever
 * appears, it is returned verbatim.
 */
export function getSalawatText(): string | null {
  for (const item of AZKAR_DATA) {
    const haystack = `${item.text} ${item.title ?? ""} ${item.content ?? ""} ${item.category}`;
    if (SALAWAT_RE.test(haystack)) return item.text;
  }
  return null;
}

export interface StationQuiz {
  /** The three option labels — always real station names from the source. */
  options: Array<{ id: string; nameAr: string }>;
  correctId: string;
}

/**
 * The quiet comprehension check. Options are the station's own name plus two
 * other real station names (deterministic rotation, stable across renders —
 * no randomness, no invented facts).
 */
export function stationQuiz(stationId: string): StationQuiz | null {
  const station = SEERAH_STATIONS.find((s) => s.id === stationId);
  if (!station) return null;
  const others = SEERAH_STATIONS.filter((s) => s.id !== stationId);
  const first = others[station.order % others.length];
  const second = others[(station.order + 3) % others.length];
  if (!first || !second || first.id === second.id) return null;
  const rotation = station.order % 3;
  const ordered = [station, first, second].slice(rotation).concat(
    [station, first, second].slice(0, rotation),
  );
  return {
    options: ordered.map((option) => ({ id: option.id, nameAr: option.nameAr })),
    correctId: station.id,
  };
}

/**
 * Exit Promise learn lines: derived from the real event the child touched.
 * Registered at module load so the ExitRitual can resolve session events.
 */
registerLearnLine("seerah", (kind, ref) => {
  const eventId =
    kind === "story.finished" && ref.startsWith("station:")
      ? ref.slice("station:".length)
      : ref;
  const event = getSeerahEvent(eventId);
  if (!event) return null;
  if (kind === "station.opened") {
    return `زُرت محطة «${event.titleAr}» — ${event.dateTextAr}.`;
  }
  if (kind === "story.finished") {
    return `أتقنتَ فهم محطة «${event.titleAr}»: ${event.summaryAr}`;
  }
  return null;
});
