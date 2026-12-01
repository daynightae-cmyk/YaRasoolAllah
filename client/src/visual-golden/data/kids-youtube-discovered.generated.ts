export interface DiscoveredKidsVideo {
  id: string;
  providerVideoId: string;
  titleAr: string;
  titleOriginal: string;
  publisherName: string;
  publisherUrl: string;
  topic: "seerah" | "prophetic-character" | "manners";
  language: string;
  sourceUrl: string;
  thumbnailUrl: string;
  series?: string;
  reviewStatus: "pending";
  publicationStatus: "not_published";
  playbackPolicy: "source_attributed_external_embed";
  verifiedVia: "youtube_oembed";
  verifiedAt: string;
}

/**
 * Source-attributed YouTube embeds.
 *
 * Channel names and original titles were read back from the public YouTube
 * oEmbed endpoint on 2026-12-01. The internal review/publication fields stay
 * pending because this is an external embed, not a promoted platform media
 * asset; they are not rendered as a playback gate in the kids experience.
 */
export const DISCOVERED_KIDS_VIDEOS: DiscoveredKidsVideo[] = [
  {
    id: "one4kids-be-like-muhammad-01",
    providerVideoId: "5XsRO-l64c0",
    titleAr: "قول الصدق",
    titleOriginal: "Telling the Truth | Be Just Like Muhammad ﷺ | Episode 1",
    publisherName: "One4kids",
    publisherUrl: "https://www.youtube.com/@One4kids-Zaky",
    topic: "prophetic-character",
    language: "en",
    sourceUrl: "https://www.youtube.com/watch?v=5XsRO-l64c0",
    thumbnailUrl: "https://i.ytimg.com/vi/5XsRO-l64c0/hqdefault.jpg",
    series: "Be Just Like Muhammad ﷺ",
    reviewStatus: "pending",
    publicationStatus: "not_published",
    playbackPolicy: "source_attributed_external_embed",
    verifiedVia: "youtube_oembed",
    verifiedAt: "2026-12-01",
  },
  {
    id: "one4kids-be-like-muhammad-02",
    providerVideoId: "PKbmh7mnYA4",
    titleAr: "كن رحيمًا ولطيفًا",
    titleOriginal: "Be Kind | Be Just Like Muhammad ﷺ | Episode 2",
    publisherName: "One4kids",
    publisherUrl: "https://www.youtube.com/@One4kids-Zaky",
    topic: "prophetic-character",
    language: "en",
    sourceUrl: "https://www.youtube.com/watch?v=PKbmh7mnYA4",
    thumbnailUrl: "https://i.ytimg.com/vi/PKbmh7mnYA4/hqdefault.jpg",
    series: "Be Just Like Muhammad ﷺ",
    reviewStatus: "pending",
    publicationStatus: "not_published",
    playbackPolicy: "source_attributed_external_embed",
    verifiedVia: "youtube_oembed",
    verifiedAt: "2026-12-01",
  },
  {
    id: "one4kids-be-like-muhammad-03",
    providerVideoId: "eF7JcyiYncI",
    titleAr: "احترم والديك",
    titleOriginal: "Respect Your Parents | Be Just Like Muhammad ﷺ | Episode 3",
    publisherName: "One4kids",
    publisherUrl: "https://www.youtube.com/@One4kids-Zaky",
    topic: "manners",
    language: "en",
    sourceUrl: "https://www.youtube.com/watch?v=eF7JcyiYncI",
    thumbnailUrl: "https://i.ytimg.com/vi/eF7JcyiYncI/hqdefault.jpg",
    series: "Be Just Like Muhammad ﷺ",
    reviewStatus: "pending",
    publicationStatus: "not_published",
    playbackPolicy: "source_attributed_external_embed",
    verifiedVia: "youtube_oembed",
    verifiedAt: "2026-12-01",
  },
  {
    id: "academy-seerah-birth",
    providerVideoId: "g0MbAeDpbIY",
    titleAr: "كرتون السيرة النبوية: مولد النبي ﷺ",
    titleOriginal: "كرتون السيره النبويه ( 2 ) |مولد النبى صلى الله عليه وسلم|",
    publisherName: "القناة الرسمية _ أكاديمية التأصيل الشرعي",
    publisherUrl: "https://www.youtube.com/@tasilsharay",
    topic: "seerah",
    language: "ar",
    sourceUrl: "https://www.youtube.com/watch?v=g0MbAeDpbIY",
    thumbnailUrl: "https://i.ytimg.com/vi/g0MbAeDpbIY/hqdefault.jpg",
    series: "كرتون السيرة النبوية",
    reviewStatus: "pending",
    publicationStatus: "not_published",
    playbackPolicy: "source_attributed_external_embed",
    verifiedVia: "youtube_oembed",
    verifiedAt: "2026-12-01",
  },
  {
    id: "zillnoorain-seerah-1",
    providerVideoId: "nkDXOiMvOlE",
    titleAr: "سلسلة السيرة للأطفال: الحلقة الأولى",
    titleOriginal:
      "Seerah Series for Kids l Episode 1 | Life of Prophet Muhammad (PBUH) - The Beginning ...",
    publisherName: "Zill Noorain Kids",
    publisherUrl: "https://www.youtube.com/@ZillNoorainKids",
    topic: "seerah",
    language: "en",
    sourceUrl: "https://www.youtube.com/watch?v=nkDXOiMvOlE",
    thumbnailUrl: "https://i.ytimg.com/vi/nkDXOiMvOlE/hqdefault.jpg",
    series: "Seerah Series for Kids",
    reviewStatus: "pending",
    publicationStatus: "not_published",
    playbackPolicy: "source_attributed_external_embed",
    verifiedVia: "youtube_oembed",
    verifiedAt: "2026-12-01",
  },
];
