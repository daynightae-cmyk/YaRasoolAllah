import {
  KIDS_STORIES,
  KIDS_TOPICS,
  type KidsStory,
  type KidsTopic,
  type KidsTopicId,
} from "./kids";

/**
 * Pure spatial and editorial model for the Children's Story Garden.
 *
 * The garden is one ring of twelve real topic kiosks. Every registered
 * children adaptation occupies exactly one book slot; nothing here invents a
 * title, a count or a story. The Three scene, the DOM topic rail and the
 * complete index all read this one model, so the 3D garden and the accessible
 * fallback can never disagree.
 */

export interface GardenPoint3 {
  x: number;
  y: number;
  z: number;
}

export interface GardenPalette {
  /** Book cover pigment for this topic. */
  cover: number;
  /** Spine and side pigment. */
  side: number;
  /** Emissive accent used by the kiosk frame and lantern. */
  glow: number;
  /** Canopy pigment. */
  canopy: number;
  /** Lantern light pigment. */
  lantern: number;
  /** CSS colour for the DOM rail, tray and index. */
  accentCss: string;
}

export interface GardenBookSlot {
  story: KidsStory;
  topicId: KidsTopicId;
  indexInTopic: number;
  shelf: number;
  column: number;
  local: GardenPoint3;
  world: GardenPoint3;
  width: number;
  height: number;
  depth: number;
  /** Yaw that turns the book's +Z cover toward the garden's outer edge. */
  rotationY: number;
}

export interface GardenKiosk {
  topic: KidsTopic;
  index: number;
  angle: number;
  position: { x: number; z: number };
  rotationY: number;
  books: GardenBookSlot[];
  bookCount: number;
  /** Real count rendered on the canvas plaque, never an ambition figure. */
  plaqueCountAr: string;
  palette: GardenPalette;
}

export interface KidsStoryGardenLayout {
  ringRadius: number;
  kioskCount: number;
  bookCount: number;
  kiosks: GardenKiosk[];
  /** Stories in the registry that no topic claims. Must stay empty. */
  unassignedStoryIds: string[];
}

export interface GardenCameraView {
  position: GardenPoint3;
  target: GardenPoint3;
}

export const KIDS_STORY_GARDEN = {
  ringRadius: 8.4,
  kioskWidth: 3.35,
  kioskHeight: 3.05,
  kioskDepth: 0.92,
  shelfCount: 3,
  shelfYs: [1.02, 1.58, 2.14] as const,
  maxColumns: 12,
  bookWidth: 0.19,
  bookHeight: 0.48,
  bookDepth: 0.11,
  bookGap: 0.046,
  bookZ: 0.16,
  overviewDistance: 15,
  overviewHeight: 6.4,
  overviewTargetHeight: 1.45,
  overviewAngleOffset: Math.PI / 12,
  focusDistance: 5.7,
  focusHeight: 2.9,
  focusTargetHeight: 1.62,
} as const;

const PALETTES: Record<KidsTopicId, GardenPalette> = {
  "prophets-stories": {
    cover: 0x0f6b5c,
    side: 0x0a4a40,
    glow: 0x5eead4,
    canopy: 0x123f36,
    lantern: 0xffd28a,
    accentCss: "#5eead4",
  },
  "quran-stories": {
    cover: 0x4c3f9e,
    side: 0x352b73,
    glow: 0xa5b4fc,
    canopy: 0x262a55,
    lantern: 0xffd9a0,
    accentCss: "#a5b4fc",
  },
  "seerah-kids": {
    cover: 0x0b6b4f,
    side: 0x084b38,
    glow: 0x6ee7b7,
    canopy: 0x0f3d2e,
    lantern: 0xffcf7a,
    accentCss: "#6ee7b7",
  },
  "islamic-tales": {
    cover: 0x9a5a12,
    side: 0x6f3f0b,
    glow: 0xfcd34d,
    canopy: 0x3b2a14,
    lantern: 0xffd28a,
    accentCss: "#fcd34d",
  },
  prayer: {
    cover: 0x1d5f8a,
    side: 0x144565,
    glow: 0x7dd3fc,
    canopy: 0x16323f,
    lantern: 0xffe0a8,
    accentCss: "#7dd3fc",
  },
  wudu: {
    cover: 0x0f6f7a,
    side: 0x0a4f57,
    glow: 0x67e8f9,
    canopy: 0x123638,
    lantern: 0xffe0a8,
    accentCss: "#67e8f9",
  },
  "quran-memorization": {
    cover: 0x5b3a9e,
    side: 0x40286f,
    glow: 0xc4b5fd,
    canopy: 0x2a2347,
    lantern: 0xffd9a0,
    accentCss: "#c4b5fd",
  },
  adhkar: {
    cover: 0x8f2d4f,
    side: 0x662039,
    glow: 0xfda4af,
    canopy: 0x3a1b28,
    lantern: 0xffd0a0,
    accentCss: "#fda4af",
  },
  manners: {
    cover: 0x4f6b1a,
    side: 0x384c12,
    glow: 0xbef264,
    canopy: 0x263417,
    lantern: 0xffe0a8,
    accentCss: "#bef264",
  },
  "arabic-language": {
    cover: 0x8a4a1f,
    side: 0x633415,
    glow: 0xfdba74,
    canopy: 0x352216,
    lantern: 0xffd9a0,
    accentCss: "#fdba74",
  },
  activities: {
    cover: 0x8a2f7a,
    side: 0x62215a,
    glow: 0xf0abfc,
    canopy: 0x361c34,
    lantern: 0xffd0e0,
    accentCss: "#f0abfc",
  },
  quizzes: {
    cover: 0x8a6a10,
    side: 0x634b0b,
    glow: 0xfde047,
    canopy: 0x3b3213,
    lantern: 0xffe58a,
    accentCss: "#fde047",
  },
};

const GARDEN_TOPIC_STEP = (Math.PI * 2) / 12;

export function gardenPalette(topicId: KidsTopicId): GardenPalette {
  return PALETTES[topicId] ?? PALETTES["seerah-kids"];
}

export function paletteHex(value: number): string {
  return `#${value.toString(16).padStart(6, "0")}`;
}

export function gardenKioskAngle(index: number): number {
  return index * GARDEN_TOPIC_STEP;
}

export function gardenKioskPosition(index: number): { x: number; z: number } {
  const angle = gardenKioskAngle(index);
  return {
    x: Math.sin(angle) * KIDS_STORY_GARDEN.ringRadius,
    z: Math.cos(angle) * KIDS_STORY_GARDEN.ringRadius,
  };
}

export function gardenTopicIndex(topicId: KidsTopicId): number {
  return KIDS_TOPICS.findIndex((topic) => topic.id === topicId);
}

function buildBookSlots(
  topic: KidsTopic,
  stories: readonly KidsStory[],
  kioskAngle: number,
  kioskX: number,
  kioskZ: number,
): GardenBookSlot[] {
  if (stories.length === 0) return [];

  // Small shelves read better on the middle shelf; a full topic uses all
  // three shelves. This is a display decision, not a content claim.
  const shelfOrdinals = stories.length <= 4 ? [1] : [0, 1, 2];
  const perShelf = Math.ceil(stories.length / shelfOrdinals.length);
  const columns = Math.min(KIDS_STORY_GARDEN.maxColumns, perShelf);
  const cos = Math.cos(kioskAngle);
  const sin = Math.sin(kioskAngle);

  return stories.map((story, index) => {
    const shelfOrdinal = Math.floor(index / columns);
    const shelf = shelfOrdinals[shelfOrdinal] ?? 1;
    const column = index % columns;
    const rowCount = Math.min(columns, stories.length - shelfOrdinal * columns);
    const width = KIDS_STORY_GARDEN.bookWidth + ((index * 3) % 3) * 0.006;
    const height = KIDS_STORY_GARDEN.bookHeight + ((index * 7) % 5) * 0.012;
    const depth = KIDS_STORY_GARDEN.bookDepth;
    const localX = (column - (rowCount - 1) / 2) * (KIDS_STORY_GARDEN.bookWidth + KIDS_STORY_GARDEN.bookGap);
    const localY = KIDS_STORY_GARDEN.shelfYs[shelf] + 0.035 + height / 2;
    const localZ = KIDS_STORY_GARDEN.bookZ + (index % 3) * 0.004;

    return {
      story,
      topicId: topic.id,
      indexInTopic: index,
      shelf,
      column,
      local: { x: localX, y: localY, z: localZ },
      world: {
        x: kioskX + localX * cos + localZ * sin,
        y: localY,
        z: kioskZ - localX * sin + localZ * cos,
      },
      width,
      height,
      depth,
      rotationY: kioskAngle,
    };
  });
}

export function buildKidsStoryGarden(
  stories: readonly KidsStory[] = KIDS_STORIES,
  topics: readonly KidsTopic[] = KIDS_TOPICS,
): KidsStoryGardenLayout {
  const storyById = new Map<string, KidsStory>();
  for (const story of stories) {
    if (storyById.has(story.adaptationId)) {
      throw new Error(`duplicate children adaptation id: ${story.adaptationId}`);
    }
    storyById.set(story.adaptationId, story);
  }

  const assigned = new Set<string>();
  const kiosks = topics.map((topic, index) => {
    const angle = gardenKioskAngle(index);
    const position = gardenKioskPosition(index);
    const topicStories: KidsStory[] = [];
    for (const adaptationId of topic.adaptationIds) {
      const story = storyById.get(adaptationId);
      if (!story) continue;
      if (assigned.has(adaptationId)) {
        throw new Error(`adaptation ${adaptationId} is assigned to more than one garden kiosk`);
      }
      assigned.add(adaptationId);
      topicStories.push(story);
    }

    const books = buildBookSlots(topic, topicStories, angle, position.x, position.z);
    const count = books.length;
    const plaqueCountAr =
      count > 0
        ? `${count.toLocaleString("ar-EG")} حكاية`
        : topic.activity === "quiz"
          ? "جولة ألغاز محلية"
          : "لا حكايات مسجلة";

    return {
      topic,
      index,
      angle,
      position,
      rotationY: angle,
      books,
      bookCount: count,
      plaqueCountAr,
      palette: gardenPalette(topic.id),
    } satisfies GardenKiosk;
  });

  return {
    ringRadius: KIDS_STORY_GARDEN.ringRadius,
    kioskCount: kiosks.length,
    bookCount: kiosks.reduce((total, kiosk) => total + kiosk.bookCount, 0),
    kiosks,
    unassignedStoryIds: stories
      .filter((story) => !assigned.has(story.adaptationId))
      .map((story) => story.adaptationId),
  };
}

export function gardenOverviewCamera(layout?: KidsStoryGardenLayout): GardenCameraView {
  const seerahKiosk =
    layout?.kiosks.find((kiosk) => kiosk.topic.id === "seerah-kids") ?? null;
  const angle =
    (seerahKiosk?.angle ??
      gardenKioskAngle(Math.max(0, gardenTopicIndex("seerah-kids")))) +
    KIDS_STORY_GARDEN.overviewAngleOffset;
  return {
    position: {
      x: Math.sin(angle) * KIDS_STORY_GARDEN.overviewDistance,
      y: KIDS_STORY_GARDEN.overviewHeight,
      z: Math.cos(angle) * KIDS_STORY_GARDEN.overviewDistance,
    },
    target: { x: 0, y: KIDS_STORY_GARDEN.overviewTargetHeight, z: 0 },
  };
}

export function gardenFocusCamera(kiosk: GardenKiosk): GardenCameraView {
  const distance = KIDS_STORY_GARDEN.ringRadius + KIDS_STORY_GARDEN.focusDistance;
  return {
    position: {
      x: Math.sin(kiosk.angle) * distance,
      y: KIDS_STORY_GARDEN.focusHeight,
      z: Math.cos(kiosk.angle) * distance,
    },
    target: {
      x: kiosk.position.x,
      y: KIDS_STORY_GARDEN.focusTargetHeight,
      z: kiosk.position.z,
    },
  };
}

export function gardenStoryDayKey(now: Date): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

/**
 * A stable local "story of the day". It is a deterministic rotation over the
 * real registry, never a generated recommendation or a fabricated excerpt.
 */
export function gardenStoryOfTheDay(
  stories: readonly KidsStory[] = KIDS_STORIES,
  now: Date = new Date(),
): KidsStory | null {
  if (stories.length === 0) return null;
  const key = gardenStoryDayKey(now);
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return stories[(hash >>> 0) % stories.length] ?? stories[0];
}

export function gardenBookForStory(
  layout: KidsStoryGardenLayout,
  adaptationId: string,
): GardenBookSlot | null {
  for (const kiosk of layout.kiosks) {
    const book = kiosk.books.find((slot) => slot.story.adaptationId === adaptationId);
    if (book) return book;
  }
  return null;
}
