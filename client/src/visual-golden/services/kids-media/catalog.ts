import { APPROVED_YOUTUBE_KIDS_VIDEOS } from "@/visual-golden/data/kids-youtube-approved.generated";
import { DISCOVERED_KIDS_VIDEOS } from "@/visual-golden/data/kids-youtube-discovered.generated";
import type { KidsVideo, KidsVideoTopic } from "./types";

/**
 * Source-attributed YouTube embeds.
 *
 * These are real videos from their real channels. They are not platform media
 * assets and they do not claim an approval promotion; the player links back to
 * the publisher on every card and in the now-playing bar.
 */
export const KIDS_YOUTUBE_CHANNEL_VIDEOS: KidsVideo[] = DISCOVERED_KIDS_VIDEOS.map((video) => ({
  id: video.id,
  provider: "youtube",
  providerVideoId: video.providerVideoId,
  titleAr: video.titleAr,
  titleOriginal: video.titleOriginal,
  description: video.titleOriginal,
  publisherName: video.publisherName,
  publisherUrl: video.publisherUrl,
  sourceKind: "youtube",
  thumbnailUrl: video.thumbnailUrl,
  topic: video.topic,
  series: video.series,
  language: video.language,
  embeddable: true,
  sourceUrl: video.sourceUrl,
  tags: [video.publisherName, video.topic],
}));

function dedupeById(videos: KidsVideo[]): KidsVideo[] {
  const seen = new Set<string>();
  return videos.filter((video) => {
    if (seen.has(video.id)) return false;
    seen.add(video.id);
    return true;
  });
}

/** Runtime media: approved platform assets first, then verified channel embeds. */
export const KIDS_VIDEO_CATALOG: KidsVideo[] = dedupeById([
  ...APPROVED_YOUTUBE_KIDS_VIDEOS,
  ...KIDS_YOUTUBE_CHANNEL_VIDEOS,
]);

export const KIDS_TOPIC_LABELS: Record<KidsVideoTopic, string> = {
  seerah: "السيرة النبوية ﷺ",
  "prophetic-character": "كن مثل رسول الله ﷺ",
  "hadith-stories": "قصص من الحديث",
  sahaba: "أصحاب رسول الله ﷺ",
  prophets: "قصص الأنبياء",
  quran: "القرآن للصغار",
  adhkar: "الأذكار والدعاء",
  manners: "الأخلاق والآداب",
  arabic: "تعلم العربية",
  family: "مختارات الأسرة",
};

export interface KidsVideoRowModel {
  id: string;
  title: string;
  videos: KidsVideo[];
}

export function buildKidsVideoRows(videos: KidsVideo[]): KidsVideoRowModel[] {
  const topicOrder: KidsVideoTopic[] = [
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
      title: KIDS_TOPIC_LABELS[topic],
      videos: videos.filter((video) => video.topic === topic && video.embeddable),
    }))
    .filter((row) => row.videos.length > 0);
}
