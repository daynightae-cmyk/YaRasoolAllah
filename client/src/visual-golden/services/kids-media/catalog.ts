/**
 * The kids TV catalogue (runtime module).
 *
 * The playable list is derived from the governed review ledger by
 * `scripts/build-kids-video-catalog.ts` and shipped as compact generated data
 * (`catalog-data.generated.ts`). The 13MB discovery ledger is deliberately not
 * imported here: it stays behind the lazy media-review surfaces.
 *
 * Embeddability is the playback gate. A record only reaches the public TV if
 * the provider confirmed, at the verdict timestamp, that the video is public
 * and embeddable in an official iframe player. Records the provider refused
 * (removed, or embed-disabled by the channel) are left out of the TV entirely
 * - they are never shown as playable and never claimed as verified.
 *
 * This is a PLAYBACK gate, not a content/rights review. The discovery ledger
 * (rights_status = UNKNOWN, publication_status = DRAFT, religious/depiction
 * review PENDING) is untouched and remains the governed source for anything
 * that would host or re-distribute the media. The TV simply streams the
 * publisher's own video in an official embed, with the channel name and
 * source URL shown on every card and in the now-playing bar.
 */
export {
  KIDS_VIDEO_CATALOG,
  KIDS_YOUTUBE_CHANNEL_VIDEOS,
} from "./catalog-data.generated";
export { KIDS_VIDEO_COUNT } from "./catalog-count.generated";

import type { KidsVideo } from "./types";

export const KIDS_TOPIC_LABELS: Record<string, string> = {
  seerah: "السيرة النبوية ﷺ",
  "prophetic-character": "من أخلاق النبي ﷺ",
  "hadith-stories": "قصص من الحديث",
  sahaba: "أصحاب النبي ﷺ",
  prophets: "قصص الأنبياء",
  quran: "قصص القرآن",
  adhkar: "أذكار وأدعية",
  manners: "آداب وسلوك",
  arabic: "لغة عربية",
  family: "الأسرة والأهل",
};

export interface KidsVideoRowModel {
  id: string;
  title: string;
  videos: KidsVideo[];
}

export function buildKidsVideoRows(videos: KidsVideo[]): KidsVideoRowModel[] {
  const topicOrder: string[] = [
    "seerah",
    "prophetic-character",
    "hadith-stories",
    "sahaba",
    "prophets",
    "quran",
    "adhkar",
    "manners",
    "arabic",
    "family",
  ];

  return topicOrder
    .map((topic) => ({
      id: topic,
      title: KIDS_TOPIC_LABELS[topic] ?? topic,
      videos: videos.filter((video) => video.topic === topic && video.embeddable),
    }))
    .filter((row) => row.videos.length > 0);
}
