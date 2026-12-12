import type { KidsVideo, KidsVideoTopic } from "./types";

/**
 * The Arabic-first curated shelf for مسرح النور.
 *
 * Every entry below is a real YouTube upload from its publisher's own channel.
 * The publisher name, exact original title, canonical channel URL, duration and
 * embeddability were confirmed on 2026-12-12 with two live provider probes:
 *   - `youtube.com/oembed` for the public title + author, and
 *   - the watch page for `playableInEmbed` + `approxDurationMs`.
 * No entry is invented, mirrored or re-hosted: the TV streams the publisher's
 * own iframe and links back to the exact source video.
 *
 * Religious-safety filter: this shelf deliberately excludes the prophet-story
 * cartoons whose published frames depict prophets. `قصة أصحاب الكهف` and
 * `قصة أصحاب الفيل` are Qur'anic stories about people and events, not prophet
 * depictions. The `واحة الأطفال` rule remains: no depiction of any prophet,
 * and no fabricated religious narration.
 */
export const KIDS_ARABIC_CURATION_VERIFIED_AT = "2026-12-12";
export const KIDS_ARABIC_CURATION_VERIFIED_VIA =
  "youtube_oembed+watch_playability";

type CuratedSeed = {
  videoId: string;
  titleAr: string;
  titleOriginal: string;
  description: string;
  publisherName: string;
  publisherUrl: string;
  topic: KidsVideoTopic;
  durationSeconds: number;
  series?: string;
  episode?: number;
  tags: string[];
};

function seed(input: CuratedSeed): KidsVideo {
  return {
    id: `youtube:${input.videoId}`,
    provider: "youtube",
    providerVideoId: input.videoId,
    titleAr: input.titleAr,
    titleOriginal: input.titleOriginal,
    description: input.description,
    publisherName: input.publisherName,
    publisherUrl: input.publisherUrl,
    sourceKind: "youtube",
    thumbnailUrl: `https://i.ytimg.com/vi/${input.videoId}/hqdefault.jpg`,
    topic: input.topic,
    series: input.series,
    episode: input.episode,
    language: "ar",
    durationSeconds: input.durationSeconds,
    embeddable: true,
    sourceUrl: `https://www.youtube.com/watch?v=${input.videoId}`,
    tags: input.tags,
  };
}

export const KIDS_ARABIC_CURATED_VIDEOS: KidsVideo[] = [
  // ---------------------------------------------------------------------------
  // السيرة النبوية — عام الفيل (قبل مولد النبي ﷺ، بلا تجسيد)
  // ---------------------------------------------------------------------------
  seed({
    videoId: "uJZfzr5pBig",
    titleAr: "كرتون السيرة النبوية (١): عام الفيل",
    titleOriginal: "كرتون السيره النبوية ( 1 ) |عام الفيل |",
    description:
      "الحلقة الأولى من سلسلة كرتون السيرة النبوية، تحكي قصة عام الفيل وأبرهة الذي أراد هدم الكعبة، بأسلوب كرتوني مبسط للأطفال.",
    publisherName: "القناة الرسمية _ أكاديمية التأصيل الشرعي",
    publisherUrl: "https://www.youtube.com/@tasilsharay",
    topic: "seerah",
    durationSeconds: 662,
    series: "كرتون السيرة النبوية",
    episode: 1,
    tags: ["السيرة النبوية", "عام الفيل", "أبرهة", "الكعبة", "أكاديمية التأصيل الشرعي"],
  }),

  // ---------------------------------------------------------------------------
  // قصص القرآن — أحداث وأمثال، بلا تجسيد للأنبياء
  // ---------------------------------------------------------------------------
  seed({
    videoId: "SMDEeb5qhBc",
    titleAr: "قصة أصحاب الفيل",
    titleOriginal: "قصة أصحاب الفيل كرتون - قصص القرآن للأطفال كرتون إسلامي",
    description:
      "قصة أصحاب الفيل من قصص القرآن الكريم، تشرح محاولة أبرهة الحبشي هدم الكعبة وكيف رد الله كيده، بأسلوب كرتوني للأطفال.",
    publisherName: "BelarabyApps - بالعربى نتعلم",
    publisherUrl: "https://www.youtube.com/@BelarabyApps",
    topic: "quran",
    durationSeconds: 215,
    series: "قصص القرآن للأطفال",
    tags: ["أصحاب الفيل", "سورة الفيل", "قصص القرآن", "الكعبة"],
  }),
  seed({
    videoId: "4d29BO3bpoE",
    titleAr: "قصة أصحاب الكهف: معجزة النوم ٣٠٩ سنوات",
    titleOriginal:
      "قصة أصحاب الكهف للأطفال كاملة | معجزة النوم 309 سنوات | قصص القرآن الكريم",
    description:
      "قصة أصحاب الكهف كاملة من قصص القرآن الكريم، تحكي فتية آمنوا بربهم فآواهم الله في الكهف، مع بيان عدد السنين التي لبثوها.",
    publisherName: "Kids Zone",
    publisherUrl: "https://www.youtube.com/@kids_zone_storytale",
    topic: "quran",
    durationSeconds: 517,
    series: "قصص القرآن الكريم",
    tags: ["أصحاب الكهف", "سورة الكهف", "قصص القرآن", "قصص قبل النوم"],
  }),
  seed({
    videoId: "6dU9I7tTO64",
    titleAr: "قصة صاحب الجنتين من سورة الكهف",
    titleOriginal: "قصة صاحب الجنتين من سورة الكهف | كرتون إسلامي (بدون موسيقى)",
    description:
      "حلقة كرتونية من سلسلة ونيس تعيد حكاية مثل صاحب الجنتين من سورة الكهف، وتقارن بين الشكر والغرور، من دون موسيقى.",
    publisherName: "Wanees - كرتون إسلامي",
    publisherUrl: "https://www.youtube.com/@Wanees.cartoon",
    topic: "quran",
    durationSeconds: 689,
    series: "سلسلة ونيس",
    tags: ["صاحب الجنتين", "سورة الكهف", "الشكر", "ونيس", "بدون موسيقى"],
  }),

  // ---------------------------------------------------------------------------
  // تحفيظ القرآن للصغار
  // ---------------------------------------------------------------------------
  seed({
    videoId: "7CLccP_tElk",
    titleAr: "عشر من قصار السور: التلاوة والتعليم",
    titleOriginal:
      "١٠ من قصار السور (١)-أحلى طريقة لتعليم القرآن للأطفال Quran for Kids- 10 of Short Surahs (1)",
    description:
      "حلقة لتعليم وتحفيظ عشر من قصار السور للأطفال، بتلاوة واضحة وتكرار يساعد الصغار على الحفظ.",
    publisherName: "قناة داوود للأطفال - Dawood Kids TV",
    publisherUrl: "https://www.youtube.com/@DawoodKidsTV",
    topic: "quran",
    durationSeconds: 1232,
    series: "قصار السور",
    tags: ["تحفيظ القرآن", "قصار السور", "تلاوة", "قناة داوود"],
  }),
  seed({
    videoId: "E21TajXMj0o",
    titleAr: "سورة الإخلاص مع زكريا",
    titleOriginal:
      "تعلم سروة الإخلاص مع زكريا - سورة الإخلاص مكررة ١٠ مرات بالتجويد - القران الكريم للأطفال",
    description:
      "تعليم سورة الإخلاص للأطفال مع زكريا، مكررة عشر مرات بالتجويد في جو تعليمي مرح.",
    publisherName: "Learn with Zakaria - تعلم مع زكريا",
    publisherUrl: "https://www.youtube.com/channel/UCtlcIZVBdFPSAtCoNZsTusg",
    topic: "quran",
    durationSeconds: 249,
    series: "تعلم مع زكريا",
    tags: ["سورة الإخلاص", "تحفيظ القرآن", "تجويد", "زكريا"],
  }),
  seed({
    videoId: "z12RG7b1x_U",
    titleAr: "سورة الليل للأطفال",
    titleOriginal:
      "Quran for Kids - Learn Surah Al-Lail | سورة الليل - القران للاطفال - قناة ميمي",
    description:
      "تعليم سورة الليل للأطفال بتلاوة واضحة وتكرار، من قناة ميمي للقرآن الكريم.",
    publisherName: "قناة ميمي - القرآن الكريم للأطفال",
    publisherUrl: "https://www.youtube.com/@MimiTVKids",
    topic: "quran",
    durationSeconds: 414,
    series: "قناة ميمي",
    tags: ["سورة الليل", "تحفيظ القرآن", "تلاوة", "قناة ميمي"],
  }),
  seed({
    videoId: "Or3VC7zW0EY",
    titleAr: "سورة الفلق مع رودي وماما: تجويد للصغار",
    titleOriginal:
      "تعليم التجويد للصغار - سورةالفلق مع رودى و ماما | قناة يمان للأطفال yamankidstv تجويد قرآن tajweed",
    description:
      "درس تجويد مبسط للأطفال في سورة الفلق مع رودي وماما، يشرح مخارج الحروف وأحكام التلاوة بطريقة مناسبة للصغار.",
    publisherName: "قناة يمان للأطفال",
    publisherUrl: "https://www.youtube.com/@yamankidstv",
    topic: "quran",
    durationSeconds: 279,
    series: "تجويد للصغار",
    tags: ["سورة الفلق", "تجويد", "تحفيظ القرآن", "قناة يمان"],
  }),
  seed({
    videoId: "jDOFDt76tpg",
    titleAr: "سورة الناس: المصحف المعلم للمنشاوي",
    titleOriginal:
      "الشيخ المنشاوي - المصحف المعلم لتحفيظ القرآن للأطفال || سورة الناس || Learn Quran at home",
    description:
      "سورة الناس بصوت الشيخ محمد صديق المنشاوي في تسجيل المصحف المعلم، لتحفيظ الأطفال في المنزل.",
    publisherName: "Anas for Quran",
    publisherUrl: "https://www.youtube.com/@AnasforQuran",
    topic: "quran",
    durationSeconds: 182,
    series: "المصحف المعلم",
    tags: ["سورة الناس", "المنشاوي", "المصحف المعلم", "تحفيظ القرآن"],
  }),
  seed({
    videoId: "rJIsyMuk5rU",
    titleAr: "سورة الفاتحة: تعليم القرآن للأطفال",
    titleOriginal:
      "سورة الفاتحة -تعليم القرآن للأطفال -أحلى قرائة لسورة الفاتحة - قناة داوود Quran for Kids Al Fatihah",
    description:
      "تعليم سورة الفاتحة للأطفال بتلاوة واضحة وتكرار من قناة داوود للأطفال.",
    publisherName: "قناة داوود للأطفال - Dawood Kids TV",
    publisherUrl: "https://www.youtube.com/@DawoodKidsTV",
    topic: "quran",
    durationSeconds: 196,
    series: "قصار السور",
    tags: ["سورة الفاتحة", "تحفيظ القرآن", "تلاوة", "قناة داوود"],
  }),

  // ---------------------------------------------------------------------------
  // الصلاة والوضوء
  // ---------------------------------------------------------------------------
  seed({
    videoId: "edL3W38ODd4",
    titleAr: "تعلم كيفية الصلاة مع زكريا",
    titleOriginal:
      "تعلم كيفية الصلاة مع زكريا | تعليم الصلاة  للاطفال بطريقة سهلة - كارتون تعليم الصلاة للاطفال",
    description:
      "كرتون تعليمي يشرح خطوات الصلاة للأطفال مع زكريا، من التكبير إلى التسليم، بطريقة سهلة وممتعة.",
    publisherName: "Learn with Zakaria - تعلم مع زكريا",
    publisherUrl: "https://www.youtube.com/channel/UCtlcIZVBdFPSAtCoNZsTusg",
    topic: "worship",
    durationSeconds: 423,
    series: "تعلم مع زكريا",
    tags: ["تعليم الصلاة", "الصلاة", "زكريا", "كرتون تعليمي"],
  }),
  seed({
    videoId: "y3Hd5srW_ak",
    titleAr: "تعلم كيفية الوضوء مع زكريا",
    titleOriginal:
      "تعلم كيفية الوضوء للاطفال | تعليم الوضوء  للاطفال بطريقة سهلة - كارتون تعليم الوضوء مع زكريا",
    description:
      "كرتون تعليمي يشرح خطوات الوضوء للأطفال مع زكريا، خطوة بخطوة وبأسلوب مرح.",
    publisherName: "Learn with Zakaria - تعلم مع زكريا",
    publisherUrl: "https://www.youtube.com/channel/UCtlcIZVBdFPSAtCoNZsTusg",
    topic: "worship",
    durationSeconds: 146,
    series: "تعلم مع زكريا",
    tags: ["تعليم الوضوء", "الوضوء", "زكريا", "كرتون تعليمي"],
  }),
  seed({
    videoId: "DAjCqLShWDY",
    titleAr: "كيف نصلي؟ تعلم الصلاة مع زيدو",
    titleOriginal: "تعلم كيفية الصلاة مع زيدو - كرتون للأطفال  ( كيف نصلي ؟ )",
    description:
      "حلقة كرتونية مع زيدو تعلّم الأطفال كيفية الصلاة خطوة بخطوة، وتغرس حب الصلاة والمحافظة عليها.",
    publisherName: "مبدعون - Mobdeoon",
    publisherUrl: "https://www.youtube.com/@Mobdeoon",
    topic: "worship",
    durationSeconds: 221,
    series: "زيدو",
    tags: ["تعليم الصلاة", "زيدو", "الصلاة", "مبدعون"],
  }),

  // ---------------------------------------------------------------------------
  // الأذكار والدعاء
  // ---------------------------------------------------------------------------
  seed({
    videoId: "RROmgeOe-_A",
    titleAr: "مسابقة الأذكار: الجزء الأول",
    titleOriginal: "مسابقة الأذكار | الجزء الأول | هادي والهدهد",
    description:
      "مسابقة كرتونية تفاعلية من هادي والهدهد في الأذكار، تغرس المبادئ الإسلامية في قلوب الأطفال بأسلوب مغامرات.",
    publisherName: "هادي والهدهد",
    publisherUrl: "https://www.youtube.com/@Hadi.hududd",
    topic: "adhkar",
    durationSeconds: 882,
    series: "هادي والهدهد",
    episode: 1,
    tags: ["الأذكار", "مسابقة", "هادي والهدهد", "كرتون قطري"],
  }),
  seed({
    videoId: "77e0aGprSq8",
    titleAr: "دعاء ما قبل النوم مع عمر وهنا",
    titleOriginal:
      "Omar & Hana Arabic | أناشيد و رسوم إسلامية | دعاء ما قبل النوم",
    description:
      "حلقة من عمر وهنا بالعربية تعلّم الأطفال دعاء ما قبل النوم والقيم الإسلامية بأسلوب الأناشيد والرسوم.",
    publisherName: "Omar & Hana Arabic - أناشيد و رسوم دينية للأطفال",
    publisherUrl: "https://www.youtube.com/@Omarandhanaarabic",
    topic: "adhkar",
    durationSeconds: 120,
    series: "عمر وهنا",
    tags: ["دعاء قبل النوم", "أذكار", "عمر وهنا", "أناشيد"],
  }),
  seed({
    videoId: "9GKNWNa9r68",
    titleAr: "دعاء الاستيقاظ من النوم",
    titleOriginal:
      "دعاء الاستيقاظ من النوم || برنامج عمر وإخوته || كرتون إسلامي",
    description:
      "حلقة من برنامج عمر وإخوته تعلّم الأطفال دعاء الاستيقاظ من النوم وآداب الاستئذان، بكرتون إسلامي.",
    publisherName: "مركز الدعوة الإسلامية",
    publisherUrl: "https://www.youtube.com/@dawateislamikids",
    topic: "adhkar",
    durationSeconds: 125,
    series: "عمر وإخوته",
    tags: ["دعاء الاستيقاظ", "أذكار", "عمر وإخوته", "آداب الاستئذان"],
  }),
  seed({
    videoId: "xjid70HaoTY",
    titleAr: "دعاء السفر مع عمر وإخوته",
    titleOriginal:
      "تعليم دعاء السفر للأطفال || برنامج عمر وإخوته || كرتون إسلامي",
    description:
      "حلقة كرتونية من برنامج عمر وإخوته لتعليم الأطفال دعاء السفر بطريقة سهلة ومحببة.",
    publisherName: "مركز الدعوة الإسلامية",
    publisherUrl: "https://www.youtube.com/@dawateislamikids",
    topic: "adhkar",
    durationSeconds: 147,
    series: "عمر وإخوته",
    tags: ["دعاء السفر", "أذكار", "عمر وإخوته", "كرتون إسلامي"],
  }),

  // ---------------------------------------------------------------------------
  // الأخلاق والآداب — سلسلة ونيس وعمر وإخوته
  // ---------------------------------------------------------------------------
  seed({
    videoId: "_8JqgMsr0t4",
    titleAr: "سلسلة ونيس: بر الوالدين",
    titleOriginal: "سلسلة ونيس | بر الوالدين | كرتون إسلامي (بدون موسيقى)",
    description:
      "حلقة من سلسلة ونيس عن بر الوالدين، تعيش فيها نور وعائلتها مواقف دافئة تعلّم الأطفال قيمة الإحسان إلى الوالدين.",
    publisherName: "Wanees - كرتون إسلامي",
    publisherUrl: "https://www.youtube.com/@Wanees.cartoon",
    topic: "manners",
    durationSeconds: 508,
    series: "سلسلة ونيس",
    tags: ["بر الوالدين", "الأخلاق", "ونيس", "بدون موسيقى"],
  }),
  seed({
    videoId: "cnji8Z6Inis",
    titleAr: "قصة جرة الذهب: الأمانة والصدق",
    titleOriginal:
      "السر الذي أبكى نور على مائدة العشاء 😢 قصة جرة الذهب | كرتون إسلامي  بدون موسيقى",
    description:
      "حلقة كرتونية من سلسلة ونيس تبدأ بجولة تسوق عادية وتتحول إلى اختبار للقيم، حيث تتعلم نور الأمانة والصدق.",
    publisherName: "Wanees - كرتون إسلامي",
    publisherUrl: "https://www.youtube.com/@Wanees.cartoon",
    topic: "manners",
    durationSeconds: 498,
    series: "سلسلة ونيس",
    tags: ["الأمانة", "الصدق", "الأخلاق", "ونيس"],
  }),
  seed({
    videoId: "1wclOy6fo08",
    titleAr: "آداب الطعام",
    titleOriginal:
      "آداب الطعام | تعليم الأطفال | برنامج عمر وإخوته | كرتون إسلامي",
    description:
      "مقطع كرتوني من برنامج عمر وإخوته يعلّم الأطفال آداب الطعام وسننه بطريقة جميلة ومبسطة.",
    publisherName: "مركز الدعوة الإسلامية",
    publisherUrl: "https://www.youtube.com/@dawateislamikids",
    topic: "manners",
    durationSeconds: 178,
    series: "عمر وإخوته",
    tags: ["آداب الطعام", "الأخلاق", "عمر وإخوته", "سنن"],
  }),
  seed({
    videoId: "47H0Radk6cY",
    titleAr: "أصعب لحظة: الصدق أم الكذب؟",
    titleOriginal:
      "أصعب لحظة واجهتها نور! هل ستختار الصدق أم الكذب ؟ كرتون إسلامي (بدون موسيقى)",
    description:
      "حلقة من سلسلة ونيس ترافق نور في رحلة عائلية تتعلم منها قيمة الصدق وأهمية قول الحقيقة.",
    publisherName: "Wanees - كرتون إسلامي",
    publisherUrl: "https://www.youtube.com/@Wanees.cartoon",
    topic: "manners",
    durationSeconds: 514,
    series: "سلسلة ونيس",
    tags: ["الصدق", "الأخلاق", "ونيس", "بدون موسيقى"],
  }),
  seed({
    videoId: "5dAdkd4fmKk",
    titleAr: "سلسلة ونيس: تعلّم الصبر",
    titleOriginal: "سلسلة ونيس | تعلم الصبر | كرتون إسلامي عائلي (بدون موسيقى)",
    description:
      "حلقة عائلية من سلسلة ونيس عن الصبر، ترافق نور وعائلتها في رحلة وسط الثلوج تعلّم الثقة والتسليم لله.",
    publisherName: "Wanees - كرتون إسلامي",
    publisherUrl: "https://www.youtube.com/@Wanees.cartoon",
    topic: "manners",
    durationSeconds: 391,
    series: "سلسلة ونيس",
    tags: ["الصبر", "الأخلاق", "ونيس", "بدون موسيقى"],
  }),
  seed({
    videoId: "SAY-xCjvQas",
    titleAr: "قصة نور: كيف تختار الصديق الحقيقي؟",
    titleOriginal:
      "قصة نور: كيف تختار الصديق الحقيقي؟ | كرتون إسلامي هادف (بدون موسيقى)",
    description:
      "حلقة تربوية من سلسلة ونيس عن اختيار الصديق الحقيقي، وما يحمله الصدق والوفاء من قيم في حياة الطفل.",
    publisherName: "Wanees - كرتون إسلامي",
    publisherUrl: "https://www.youtube.com/@Wanees.cartoon",
    topic: "manners",
    durationSeconds: 573,
    series: "سلسلة ونيس",
    tags: ["الصداقة", "الأخلاق", "ونيس", "تربية"],
  }),
  seed({
    videoId: "qYYeOUYSkUg",
    titleAr: "شكرًا يا معلمتي",
    titleOriginal:
      "Omar & Hana Arabic | أناشيد و رسوم الدينية للأطفال | شكرا يا معلمتي",
    description:
      "حلقة من عمر وهنا بالعربية عن شكر المعلمة وتقدير فضلها، ضمن رسوم وأناشيد تعليم القيم الإسلامية.",
    publisherName: "Omar & Hana Arabic - أناشيد و رسوم دينية للأطفال",
    publisherUrl: "https://www.youtube.com/@Omarandhanaarabic",
    topic: "manners",
    durationSeconds: 120,
    series: "عمر وهنا",
    tags: ["شكر المعلمة", "الأخلاق", "عمر وهنا", "أناشيد"],
  }),
  seed({
    videoId: "bE2jqFbwnpA",
    titleAr: "ابدأ ببسم الله",
    titleOriginal:
      "Omar & Hana Arabic | أناشيد و رسوم دينية للأطفال | ابدأ ببسم الله",
    description:
      "حلقة من عمر وهنا بالعربية تعلّم الأطفال البدء باسم الله في أعمالهم اليومية، بأسلوب الأناشيد والرسوم.",
    publisherName: "Omar & Hana Arabic - أناشيد و رسوم دينية للأطفال",
    publisherUrl: "https://www.youtube.com/@Omarandhanaarabic",
    topic: "manners",
    durationSeconds: 420,
    series: "عمر وهنا",
    tags: ["بسم الله", "الأخلاق", "عمر وهنا", "أناشيد"],
  }),

  // ---------------------------------------------------------------------------
  // الأناشيد الإسلامية
  // ---------------------------------------------------------------------------
  seed({
    videoId: "a7dMWTz_2p8",
    titleAr: "أغنية محمد نبينا ﷺ بدون موسيقى",
    titleOriginal: "أغنية محمد نبينا ﷺ بدون موسيقى | قناة هدهد - Hudhud",
    description:
      "أنشودة تقليدية للأطفال عن نبينا محمد ﷺ، تتناول مولده ومرضعته وزوجته ومن كان يدافع عنه، من قناة هدهد وبلا موسيقى.",
    publisherName: "HudHud",
    publisherUrl: "https://www.youtube.com/@HudHudsongs",
    topic: "nasheed",
    durationSeconds: 133,
    series: "أناشيد هدهد",
    tags: ["أناشيد", "محمد نبينا", "بدون موسيقى", "هدهد"],
  }),
  seed({
    videoId: "O1A2aS6VFsw",
    titleAr: "أنشودة بسم الله حياتي",
    titleOriginal: "أنشودة بسم الله حياتي | أناشيد إسلامية للأطفال | بدون إيقاع",
    description:
      "أنشودة إسلامية للأطفال من قناة ريحانة عن البدء باسم الله، بلا إيقاع وموسيقى.",
    publisherName: "Rayhana Kids TV - قناة ريحانة للأطفال",
    publisherUrl: "https://www.youtube.com/channel/UCEzDlTbKkx5rqDZJp01qHcQ",
    topic: "nasheed",
    durationSeconds: 156,
    series: "أناشيد ريحانة",
    tags: ["أناشيد", "بسم الله", "بدون موسيقى", "ريحانة"],
  }),
  seed({
    videoId: "WHH0bTjf8MQ",
    titleAr: "أنشودة الحمدلله",
    titleOriginal: "أنشودة الحمدلله | أناشيد إسلامية للأطفال | بدون موسيقى",
    description:
      "أنشودة إسلامية للأطفال من قناة ريحانة عن الحمد والشكر لله، بلا موسيقى.",
    publisherName: "Rayhana Kids TV - قناة ريحانة للأطفال",
    publisherUrl: "https://www.youtube.com/channel/UCEzDlTbKkx5rqDZJp01qHcQ",
    topic: "nasheed",
    durationSeconds: 166,
    series: "أناشيد ريحانة",
    tags: ["أناشيد", "الحمدلله", "بدون موسيقى", "ريحانة"],
  }),
  seed({
    videoId: "_BYCx-BynPs",
    titleAr: "أغنية الله الله يا بابا",
    titleOriginal: "أغنية الله الله يا بابا - قناة أسرتنا للأطفال",
    description:
      "أغنية أطفال من قناة أسرتنا تخاطب الأب بمحبة، ضمن أناشيد عائلية إسلامية.",
    publisherName: "Osratouna tv - قناة أسرتنا",
    publisherUrl: "https://www.youtube.com/@Osratouna",
    topic: "nasheed",
    durationSeconds: 137,
    series: "أناشيد أسرتنا",
    tags: ["أناشيد", "عائلية", "أسرتنا", "بابا"],
  }),

  // ---------------------------------------------------------------------------
  // الأسرة والأهل
  // ---------------------------------------------------------------------------
  seed({
    videoId: "HEYhc5voZxY",
    titleAr: "عمر وهنا بالعربية: وقت النزهة",
    titleOriginal:
      "Omar & Hana Arabic | أناشيد و رسوم دينية للأطفال | وقت النزهة",
    description:
      "حلقة عائلية من عمر وهنا بالعربية عن وقت النزهة، يكتشف فيها الطفل قيمًا إسلامية في إطار مرح.",
    publisherName: "Omar & Hana - Islamic Cartoons for Kids",
    publisherUrl: "https://www.youtube.com/@OmarHanaIslamicSongsforKids",
    topic: "family",
    durationSeconds: 420,
    series: "عمر وهنا",
    tags: ["عمر وهنا", "نزهة", "عائلية", "أناشيد"],
  }),
  seed({
    videoId: "Sl4hYYOi6yk",
    titleAr: "عمر وهنا بالعربية: مفاجأة لأبي",
    titleOriginal:
      "Omar & Hana Arabic | أناشيد و رسوم دينية للأطفال | مفاجأة لأبي",
    description:
      "حلقة من عمر وهنا بالعربية عن مفاجأة يعدّها الطفل لأبيه، تعلّم المحبة والاحترام داخل الأسرة.",
    publisherName: "Omar & Hana Arabic - أناشيد و رسوم دينية للأطفال",
    publisherUrl: "https://www.youtube.com/@Omarandhanaarabic",
    topic: "family",
    durationSeconds: 420,
    series: "عمر وهنا",
    tags: ["عمر وهنا", "الأسرة", "مفاجأة", "أناشيد"],
  }),
];
