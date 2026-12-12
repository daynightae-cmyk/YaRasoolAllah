/**
 * Religious-safety gate for the children's catalogue.
 *
 * The `واحة الأطفال` rule is absolute: no depiction of Prophet Muhammad ﷺ and
 * no depiction of any prophet. A provider-verified embed can still be
 * religiously unsafe, so embeddability alone is not enough to publish a video.
 *
 * Every entry below is a real, provider-verified video whose published title
 * and artwork identify it as an animated prophet story or an animated seerah
 * that depicts the Prophet ﷺ. They are removed from the runtime catalogue
 * before dedup; the discovery ledger and the generated source data stay intact,
 * so nothing is destroyed and the decision is reversible.
 *
 * The gate also blocks the `prophets` topic and the IQRA CARTOON publisher:
 * IQRA's own artwork shows prophets as characters, and no other publisher's
 * prophet-story cartoon has been frame-verified as non-depicting. Animated
 * seerah *dramatizations* of the Prophet's birth or life are blocked by id as
 * well; an episode that only covers events before his birth (عام الفيل) is not.
 *
 * Deliberately NOT blocked: nasheeds and teaching videos that mention a
 * prophet without depicting one, and seerah title-card series whose frames have
 * not been shown to depict the Prophet. Those remain provider-verified embeds;
 * the Arabic shelf is additionally hand-curated.
 */
export type KidsSafetyExclusion = {
  providerVideoId: string;
  title: string;
  publisherName: string;
  reason: string;
};

/** Animated prophet stories that show the prophet as a character. */
export const KIDS_RELIGIOUS_SAFETY_BLOCKED: readonly KidsSafetyExclusion[] = [
  // --- Arabic, known to animate the prophet as a character ------------------
  {
    providerVideoId: "L2f5w3Zw5YM",
    title: "نبي الله نوح عليه السلام كرتون",
    publisherName: "IQRA CARTOON - Islamic Prophets & Quran Stories",
    reason: "كرتون يصوّر نبي الله نوحًا عليه السلام بشخصية مرسومة.",
  },
  {
    providerVideoId: "VdIwgUrwTKM",
    title: "Adam (as) | Arabic Prophet story",
    publisherName: "IQRA CARTOON - Islamic Prophets & Quran Stories",
    reason: "كرتون يصوّر نبي الله آدم عليه السلام بشخصية مرسومة.",
  },
  {
    providerVideoId: "g0MbAeDpbIY",
    title: "كرتون السيرة النبوية (٢): مولد النبي ﷺ",
    publisherName: "القناة الرسمية _ أكاديمية التأصيل الشرعي",
    reason:
      "حلقة كرتونية درامية عن مولد النبي ﷺ؛ لا يمكن ضمان خلوّها من تجسيده، فتُستبعد احترامًا لقاعدة عدم تجسيد الأنبياء. الحلقة الأولى (عام الفيل) تسبق مولده ولا تعرض شخصه، وهي وحدها المنشورة من السلسلة.",
  },
  {
    providerVideoId: "nkDXOiMvOlE",
    title: "Seerah Series for Kids — Episode 1: Life of Muhammad, The Beginning",
    publisherName: "Zill Noorain Kids",
    reason:
      "سلسلة كرتونية درامية تحكي حياة النبي ﷺ منذ البداية؛ لم تُثبت خلوّ حلقاتها من تجسيده، فتبقى خارج مسرح الأطفال.",
  },

  // --- English, IQRA prophet-story series ----------------------------------
  { providerVideoId: "2c48V4fSqco", title: "Prophet Stories YUNUS (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "dlA_UuwzL54", title: "Prophet Stories MUSA (AS) — Part 1", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "elfew7LeDZE", title: "Prophet Stories MUSA (AS) — Part 2", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "fzOBRSvmSC8", title: "Prophet Stories Adam (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "Y2Z-Eo0MTgk", title: "Prophet Stories SULAIMAN (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "HpBoCoJwNmI", title: "Musa & Khidr's Journey of Wisdom", publisherName: "IQRA CARTOON", reason: "قصة قرآنية تصوّر نبي الله موسى." },
  { providerVideoId: "ZPQzoLb9BAw", title: "The Grateful Servant — Prophet Ibrahim", publisherName: "IQRA CARTOON", reason: "قصة كرتونية تصوّر نبيًا." },
  { providerVideoId: "W45DrRGECQE", title: "Prophet Stories IBRAHIM (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "_nKqgSky4Sg", title: "Prophet Stories ISMAIL (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "lCW3vBTh4hE", title: "Prophet Stories ISHAQ (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "gzszSxjeRzA", title: "Prophet Stories YAQUB (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "2EDI8RCNWjo", title: "Prophet Stories YUSUF (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "9g4IrfSqG0c", title: "Prophet Stories DAWUD (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "CzAjhUZxsk4", title: "Prophet Stories ZAKARIYA (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "m_ID3RRFze0", title: "Prophet Stories YAHYA (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "l7s8R9ugb98", title: "Prophet Stories ISA (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "n6dsA7PBECo", title: "Prophet Stories LUT (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "o4tcfC9LArs", title: "Prophet Stories HUD (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "_RUNc_lZBVA", title: "Prophet Stories SALIH (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "W-zgP_0d6J0", title: "Prophet Stories SHUAIB (AS)", publisherName: "IQRA CARTOON", reason: "سلسلة كرتون تصوّر الأنبياء." },
  { providerVideoId: "BJBjWZRQD98", title: "Battle of Uhud | Muhammad Story Ep 26", publisherName: "IQRA CARTOON", reason: "سلسلة سيرة تصوّر النبي ﷺ." },
  { providerVideoId: "1EyV00pupUg", title: "Battle of Uhud Tragedy | Muhammad Story Ep 27", publisherName: "IQRA CARTOON", reason: "سلسلة سيرة تصوّر النبي ﷺ." },
  { providerVideoId: "i3Fug1yPnOI", title: "Horrifying facts Battle of Uhud | Muhammad Story Ep 27", publisherName: "IQRA CARTOON", reason: "سلسلة سيرة تصوّر النبي ﷺ." },

  // --- English, One4kids animated prophet films ----------------------------
  { providerVideoId: "1-nA03s8a44", title: "The Story of Prophet Adam (AS) — Full Animated Movie", publisherName: "One4kids", reason: "فيلم كرتوني عن نبي." },
  { providerVideoId: "T8GrguVA1zM", title: "The Story of Prophet Adam (as) with Zaky", publisherName: "One4kids", reason: "فيلم كرتوني عن نبي." },
  { providerVideoId: "erZX0uqIgkA", title: "Prophet Stories: Adam, Yunus & Ibrahim", publisherName: "One4kids", reason: "تجميعة أفلام كرتونية عن أنبياء." },
  { providerVideoId: "yZtXzSJ0Wg0", title: "The Story Of Prophets Ibrahim & Yunus", publisherName: "One4kids", reason: "تجميعة أفلام كرتونية عن أنبياء." },
  { providerVideoId: "GgVYDiiFIY0", title: "The Story Of Prophet Ibrahim (AS)", publisherName: "One4kids", reason: "فيلم كرتوني عن نبي." },
  { providerVideoId: "U7af2isLy0E", title: "Storytime 2 — The Story of Prophet Ibrahim", publisherName: "One4kids", reason: "قصة كرتونية عن نبي." },
  { providerVideoId: "bGq6N7NpA1k", title: "Ibrahim (as) was thrown into the Fire", publisherName: "One4kids", reason: "قصة كرتونية عن نبي." },
  { providerVideoId: "EuPHP9rHYTg", title: "Ibrahim & Ismail (as) build the Kaaba", publisherName: "One4kids", reason: "قصة كرتونية عن نبيين." },
  { providerVideoId: "ffFMynosUo4", title: "Ibrahim (as) sacrifices his son Ismail (as)", publisherName: "One4kids", reason: "قصة كرتونية عن نبيين." },
  { providerVideoId: "nWrA7MknzoQ", title: "Ibrahim (as) is taken to King Nimrod", publisherName: "One4kids", reason: "قصة كرتونية عن نبي." },
  { providerVideoId: "VUYCSDU1N24", title: "Prophet Ibrahim Smashes the Idols", publisherName: "One4kids", reason: "قصة كرتونية عن نبي." },
  { providerVideoId: "QrxCVfDTE2U", title: "The Well of Zamzam is built by Hajar", publisherName: "One4kids", reason: "قصة كرتونية تظهر فيها شخصيات الأنبياء." },
  { providerVideoId: "PC2TG0Rv3-Y", title: "The Story of Yunus (as) & the Whale — Preview", publisherName: "One4kids", reason: "مقطع من فيلم كرتوني عن نبي." },
  { providerVideoId: "CYS3VYH_EBU", title: "The Story of Yunus (ARABIC VERSION) — Preview", publisherName: "One4kids", reason: "مقطع من فيلم كرتوني عن نبي." },
];

export const KIDS_RELIGIOUS_SAFETY_BLOCKED_IDS: ReadonlySet<string> = new Set(
  KIDS_RELIGIOUS_SAFETY_BLOCKED.map((entry) => entry.providerVideoId),
);

/**
 * Publisher-level gate. IQRA CARTOON's catalogue is an animated prophet-story
 * library; its own episode artwork shows prophets as characters, including the
 * Prophet Muhammad ﷺ in the seerah episodes. Blocking the publisher, not only
 * the ids we happened to sample, keeps newly discovered episodes out too.
 */
export const KIDS_RELIGIOUS_SAFETY_BLOCKED_PUBLISHERS: readonly string[] = [
  "IQRA CARTOON",
];

/**
 * Topic-level gate. The `prophets` topic is populated by animated prophet
 * stories from several publishers. None of them has been frame-verified as
 * non-depicting, so the topic is not published. Non-depicting prophet nasheeds
 * can be reintroduced under a different topic after review.
 */
export const KIDS_RELIGIOUS_SAFETY_BLOCKED_TOPICS: ReadonlySet<string> = new Set(["prophets"]);

export function isKidsReligiouslyBlocked(providerVideoId: string): boolean {
  return KIDS_RELIGIOUS_SAFETY_BLOCKED_IDS.has(providerVideoId);
}

export function isKidsVideoReligiouslyBlocked(video: {
  providerVideoId: string;
  publisherName: string;
  topic: string;
}): boolean {
  if (isKidsReligiouslyBlocked(video.providerVideoId)) return true;
  if (KIDS_RELIGIOUS_SAFETY_BLOCKED_TOPICS.has(video.topic)) return true;
  const publisher = video.publisherName.trim().toUpperCase();
  return KIDS_RELIGIOUS_SAFETY_BLOCKED_PUBLISHERS.some((blocked) =>
    publisher.startsWith(blocked.toUpperCase()),
  );
}
