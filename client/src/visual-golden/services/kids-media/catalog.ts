import { APPROVED_YOUTUBE_KIDS_VIDEOS } from "@/visual-golden/data/kids-youtube-approved.generated";
import { DISCOVERED_KIDS_VIDEOS } from "@/visual-golden/data/kids-youtube-discovered.generated";
import { DISCOVERED_MEDIA_CATALOG } from "@/visual-golden/data/media-discovery.generated";
import { KIDS_EMBED_VERDICTS } from "@/visual-golden/data/kids-embed-verdicts.generated";
import type { MediaDiscoveryRecord } from "@/visual-golden/services/media/types";
import { mapKidsVideoTopic } from "./topic-map";
import type { KidsVideo } from "./types";

/**
 * The kids TV catalogue.
 *
 * This is the single source of truth for what the in-platform TV (مسرح النور)
 * can play. It combines:
 *   1. approved platform assets (APPROVED_YOUTUBE_KIDS_VIDEOS — currently 0;
 *      none are promoted, and this is asserted by the governance tests), and
 *   2. source-attributed YouTube embeds: the hand-recovered channel videos
 *      (DISCOVERED_KIDS_VIDEOS) plus every governed kids discovery record whose
 *      id the live oEmbed pass confirmed as embeddable.
 *
 * Embeddability is the playback gate. A record only reaches the public TV if
 * the provider confirmed, at the verdict timestamp, that the video is public
 * and embeddable in an official iframe player. Records the provider refused
 * (removed, or embed-disabled by the channel) are left out of the TV entirely
 * — they are never shown as playable and never claimed as verified.
 *
 * This is a PLAYBACK gate, not a content/rights review. The discovery ledger
 * (rights_status = UNKNOWN, publication_status = DRAFT, religious/depiction
 * review PENDING) is untouched and remains the governed source for anything
 * that would host or re-distribute the media. The TV simply streams the
 * publisher's own video in an official embed, with the channel name and
 * source URL shown on every card and in the now-playing bar.
 */

const KIDS_CATEGORIES = new Set(["kids", "القرآن الكريم للأطفال"]);

/** Ids the provider confirmed embeddable at the verdict timestamp. */
const EMBEDDABLE_IDS = new Set(
  KIDS_EMBED_VERDICTS.filter((verdict) => verdict.embeddable).map((verdict) => verdict.videoId),
);

export const KIDS_TOPIC_LABELS: Record<string, string> = {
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

/**
 * Source-attributed YouTube embeds, hand-recovered from their real channels.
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

function discoveryToKidsVideo(record: MediaDiscoveryRecord): KidsVideo {
  const videoId = record.video_id as string;
  const titleAr = record.title_ar?.trim() || record.title_original?.trim() || record.id;
  const titleOriginal = record.title_original?.trim() || record.title_ar?.trim() || record.id;
  const topic = mapKidsVideoTopic({
    subcategory: record.subcategory,
    titleAr: record.title_ar,
    series: record.series_name,
    titleOriginal: record.title_original,
  });
  return {
    id: record.id,
    provider: "youtube",
    providerVideoId: videoId,
    titleAr,
    titleOriginal,
    description: titleAr,
    publisherName: record.channel_name ?? "",
    publisherUrl: record.channel_url ?? undefined,
    sourceKind: "youtube",
    thumbnailUrl: record.thumbnail_url ?? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    topic,
    series: record.series_name ?? undefined,
    episode: record.episode_number ?? undefined,
    language: record.language ?? "en",
    durationSeconds: record.duration_seconds ?? undefined,
    embeddable: true,
    sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
    publishedAt: record.published_at ?? undefined,
    tags: [record.channel_name ?? "", KIDS_TOPIC_LABELS[topic], record.subcategory ?? ""]
      .filter((tag) => tag.trim().length > 0),
  };
}

/**
 * Every governed kids discovery record the provider confirmed embeddable,
 * deduped against the hand-recovered channel videos by provider id.
 */
const DISCOVERY_EMBEDDABLE_KIDS: KidsVideo[] = (() => {
  const seenProvider = new Set(
    KIDS_YOUTUBE_CHANNEL_VIDEOS.map((video) => video.providerVideoId),
  );
  const seenId = new Set<string>();
  const out: KidsVideo[] = [];
  for (const record of DISCOVERED_MEDIA_CATALOG) {
    if (!KIDS_CATEGORIES.has(record.category ?? "")) continue;
    const videoId = record.video_id;
    if (!videoId) continue;
    if (!EMBEDDABLE_IDS.has(videoId)) continue; // provider did not confirm embeddability
    if (seenProvider.has(videoId)) continue; // already offered as a channel video
    if (seenId.has(record.id)) continue;
    seenId.add(record.id);
    out.push(discoveryToKidsVideo(record));
  }
  return out;
})();

/**
 * Runtime media: approved platform assets first, then the hand-recovered
 * channel videos, then every provider-verified discovery embed.
 */
export const KIDS_VIDEO_CATALOG: KidsVideo[] = (() => {
  const seenProvider = new Set<string>();
  const seenId = new Set<string>();
  const out: KidsVideo[] = [];
  for (const video of [...APPROVED_YOUTUBE_KIDS_VIDEOS, ...KIDS_YOUTUBE_CHANNEL_VIDEOS, ...DISCOVERY_EMBEDDABLE_KIDS]) {
    if (seenProvider.has(video.providerVideoId) || seenId.has(video.id)) continue;
    seenProvider.add(video.providerVideoId);
    seenId.add(video.id);
    out.push(video);
  }
  return out;
})();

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
