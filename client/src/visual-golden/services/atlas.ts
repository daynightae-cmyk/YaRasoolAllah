import { seerahChapters } from "@/data/seerahData";

export type Certainty = "schematic";

export interface AtlasMention {
  chapterId: string;
  chapterTitle: string;
  chapterOrder: number;
  /** Position of the recorded event in the whole timeline (1-based). */
  sequence: number;
  eventId: string;
  eventTitle: string;
  eventDate: string;
}

export interface AtlasNode {
  id: string;
  name: string;
  certainty: Certainty;
  /** Schematic illustration layout slot (percent). NOT geographic coordinates. */
  layout: { x: number; y: number };
  mentions: AtlasMention[];
  battleMention: boolean;
  journeyMention: boolean;
}

/**
 * A station whose recorded location spans more than one place (a journey, a
 * route, a movement between two points). It cannot be drawn as a single pin
 * on the schematic plate, so it is declared instead of being dropped.
 */
export interface AtlasCompositeRoute {
  /** The recorded location string, exactly as the timeline writes it. */
  location: string;
  mentions: AtlasMention[];
}

interface SlotSeed {
  /** The exact location string recorded by the Seerah timeline. */
  location: string;
  /** The label painted on the schematic plate. */
  name: string;
  x: number;
  y: number;
}

// Curated from seerahData timeline-event locations. Slots are fixed
// illustration-layout positions for the schematic experience — they are not
// coordinates, and the order of the first nine slots is part of the public
// deep-link contract (the node ids are derived from the slot index).
const SLOTS: SlotSeed[] = [
  { location: "مكة المكرمة", name: "مكة المكرمة", x: 44, y: 78 },
  { location: "المدينة المنورة", name: "المدينة المنورة", x: 48, y: 50 },
  { location: "بدر", name: "بدر", x: 34, y: 60 },
  { location: "جبل أحد", name: "جبل أحد", x: 52, y: 42 },
  { location: "غار حراء", name: "غار حراء", x: 56, y: 82 },
  { location: "غار ثور", name: "غار ثور", x: 38, y: 84 },
  { location: "قباء", name: "قباء", x: 54, y: 56 },
  { location: "الأبواء", name: "الأبواء", x: 40, y: 68 },
  { location: "جبل الصفا", name: "جبل الصفا", x: 48, y: 74 },
  // Every remaining documented single-place station of the Seerah timeline
  // gets a slot, so the plate never silently omits a battle the chapters
  // record. A station whose recorded location names more than one place
  // (see `isCompositeRouteLocation`) is declared as a route instead: it
  // cannot be painted as one honest pin.
  { location: "خيبر", name: "خيبر", x: 28, y: 48 },
  { location: "حنين", name: "حنين", x: 38, y: 70 },
  { location: "تبوك", name: "تبوك", x: 22, y: 34 },
];

const BATTLE_CHAPTER = "battles-conquests";
const JOURNEY_CHAPTERS = new Set(["hijra-to-madinah", "secret-public-dawah"]);

/**
 * The connectors that join two recorded places into one station string:
 * a dash (`بيت عائشة - المدينة المنورة`) or the Arabic conjunction, which
 * is written attached to the word that follows it (`مكة المكرمة وعرفة`).
 */
const ROUTE_SEPARATORS = /\s+-\s+|\s+و(?=\S)/;

/**
 * A location that names more than one place (a route or a movement).
 * It is declared as a composite route instead of being painted as a pin:
 * painting one pin would hide the second recorded place.
 */
export function isCompositeRouteLocation(location: string): boolean {
  return location.split(ROUTE_SEPARATORS).filter(Boolean).length > 1;
}

function slug(name: string, index: number) {
  return `node-${index}-${name.length}`;
}

function collectMentions(): Map<string, AtlasMention[]> {
  const byLocation = new Map<string, AtlasMention[]>();
  // A station's place in the narration is the position of its earliest
  // recorded event in the chapter order — not alphabetical, and not the
  // slot order of the plate.
  let sequence = 0;
  for (const chapter of seerahChapters) {
    for (const event of chapter.timelineEvents ?? []) {
      const location = (event.location ?? "").trim();
      if (!location) continue;
      sequence += 1;
      const list = byLocation.get(location) ?? [];
      list.push({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        chapterOrder: chapter.order,
        sequence,
        eventId: event.id,
        eventTitle: event.title,
        eventDate: event.date,
      });
      byLocation.set(location, list);
    }
  }
  for (const [location, mentions] of byLocation) {
    mentions.sort((a, b) => a.sequence - b.sequence);
    byLocation.set(location, mentions);
  }
  return byLocation;
}

function buildNodes(byLocation: Map<string, AtlasMention[]>): AtlasNode[] {
  return SLOTS.filter((slot) => byLocation.has(slot.location)).map((slot, index) => {
    const mentions = byLocation.get(slot.location) ?? [];
    return {
      id: slug(slot.name, index),
      name: slot.name,
      certainty: "schematic" as Certainty,
      layout: { x: slot.x, y: slot.y },
      mentions,
      battleMention: mentions.some((mention) => mention.chapterId === BATTLE_CHAPTER),
      journeyMention: mentions.some((mention) => JOURNEY_CHAPTERS.has(mention.chapterId)),
    };
  });
}

function buildCompositeRoutes(byLocation: Map<string, AtlasMention[]>): AtlasCompositeRoute[] {
  return [...byLocation.entries()]
    .filter(([location]) => isCompositeRouteLocation(location))
    .map(([location, mentions]) => ({ location, mentions }));
}

const BY_LOCATION = collectMentions();

export const ATLAS_NODES: AtlasNode[] = buildNodes(BY_LOCATION);

/** Stations that span several places: declared, never silently dropped. */
export const ATLAS_COMPOSITE_ROUTES: AtlasCompositeRoute[] = buildCompositeRoutes(BY_LOCATION);

/** Every documented station of the Seerah timeline, wherever it lives. */
export const ATLAS_STATION_COUNT = BY_LOCATION.size;

export const ATLAS_COUNTS = {
  nodes: ATLAS_NODES.length,
  mentions: ATLAS_NODES.reduce((sum, node) => sum + node.mentions.length, 0),
  compositeRoutes: ATLAS_COMPOSITE_ROUTES.length,
  stations: ATLAS_STATION_COUNT,
};

export type AtlasFilter = "all" | "battles" | "journey";

export const ATLAS_FILTERS: Array<{ id: AtlasFilter; label: string }> = [
  { id: "all", label: "كل المواضع التخطيطية" },
  { id: "battles", label: "مواضع الغزوات" },
  { id: "journey", label: "مواضع الرحلة" },
];

export function filterNodes(filter: AtlasFilter): AtlasNode[] {
  if (filter === "battles") return ATLAS_NODES.filter((node) => node.battleMention);
  if (filter === "journey") return ATLAS_NODES.filter((node) => node.journeyMention);
  return ATLAS_NODES;
}

/**
 * The stations of a view in recorded narrative order — earliest first
 * mention first. This is an *order*, not a route: the schematic slot of a
 * station is an illustration position, so no line drawn between two slots
 * would be a distance or a path. The walk simply lets the reader move from
 * one recorded station to the next in the order the chapters tell them.
 */
export function narrativeOrder(nodes: AtlasNode[]): AtlasNode[] {
  return [...nodes].sort((a, b) => {
    const aFirst = Math.min(...a.mentions.map((mention) => mention.sequence));
    const bFirst = Math.min(...b.mentions.map((mention) => mention.sequence));
    if (aFirst !== bFirst) return aFirst - bFirst;
    // A stable tie-break so the same view always walks the same way.
    return a.name.localeCompare(b.name, "ar");
  });
}

export interface NarrativeNeighbours {
  index: number;
  total: number;
  previous: AtlasNode | null;
  next: AtlasNode | null;
}

/** Where a station sits in the view's narrative order and what is next to it. */
export function narrativeNeighbours(
  nodes: AtlasNode[],
  currentId: string,
): NarrativeNeighbours {
  const ordered = narrativeOrder(nodes);
  const index = ordered.findIndex((node) => node.id === currentId);
  if (index < 0) {
    return { index: -1, total: ordered.length, previous: null, next: null };
  }
  return {
    index,
    total: ordered.length,
    previous: index > 0 ? ordered[index - 1] : null,
    next: index < ordered.length - 1 ? ordered[index + 1] : null,
  };
}
