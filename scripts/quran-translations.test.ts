import assert from "node:assert/strict";
import test from "node:test";
import {
  alignTranslationAyahs,
  buildTranslationRequestUrl,
  QURAN_TRANSLATION_EDITIONS,
} from "../server/quran-translations";
import { QURAN_CHAPTERS } from "../shared/quranChapters";

test("Quran translation proxy pins supported editions to HTTPS AlQuran Cloud", () => {
  assert.equal(
    buildTranslationRequestUrl(1, "en"),
    "https://api.alquran.cloud/v1/surah/1/en.sahih",
  );
  assert.equal(
    buildTranslationRequestUrl(114, "fr"),
    "https://api.alquran.cloud/v1/surah/114/fr.hamidullah",
  );
  assert.equal(
    buildTranslationRequestUrl(2, "ur"),
    "https://api.alquran.cloud/v1/surah/2/ur.jalandhry",
  );
  assert.equal(
    buildTranslationRequestUrl(112, "tr"),
    "https://api.alquran.cloud/v1/surah/112/tr.diyanet",
  );
  assert.equal(QURAN_TRANSLATION_EDITIONS.ur.direction, "rtl");
  assert.equal(QURAN_TRANSLATION_EDITIONS.tr.direction, "ltr");
});

test("Quran translation proxy rejects invalid surah numbers", () => {
  assert.equal(buildTranslationRequestUrl(0, "en"), null);
  assert.equal(buildTranslationRequestUrl(115, "en"), null);
  assert.equal(buildTranslationRequestUrl(1.5, "en"), null);
});

test("every governed edition maps to an HTTPS AlQuran Cloud path and a declared direction", () => {
  for (const [language, config] of Object.entries(QURAN_TRANSLATION_EDITIONS)) {
    assert.match(config.edition, /^[a-z]{2}\.[a-z]+$/, `${language} edition id shape`);
    assert.ok(config.translator.length > 2);
    assert.ok(config.direction === "ltr" || config.direction === "rtl");
    const url = buildTranslationRequestUrl(2, language as keyof typeof QURAN_TRANSLATION_EDITIONS);
    assert.equal(url, `https://api.alquran.cloud/v1/surah/2/${config.edition}`);
    assert.doesNotMatch(url ?? "", /http:/);
  }
});

test("verse alignment accepts a canonical list and rejects shifted/short/empty ones", () => {
  const fatiha = QURAN_CHAPTERS.find((chapter) => chapter.number === 1)!;
  const good = Array.from({ length: fatiha.ayahCount }, (_, index) => ({
    ayah: index + 1,
    text: `meal ${index + 1}`,
  }));
  const aligned = alignTranslationAyahs(1, good);
  assert.equal(aligned?.length, fatiha.ayahCount);
  assert.equal(aligned?.[0].ayah, 1);

  // Shifted numbering (off-by-one) must be rejected — never shown on the wrong ayah.
  const shifted = good.map((item) => ({ ...item, ayah: item.ayah + 1 }));
  assert.equal(alignTranslationAyahs(1, shifted), null);

  // Missing ayah (short list) must be rejected.
  assert.equal(alignTranslationAyahs(1, good.slice(0, -1)), null);

  // Extra ayah must be rejected.
  assert.equal(alignTranslationAyahs(1, [...good, { ayah: 8, text: "extra" }]), null);

  // Empty translation text must be rejected.
  const empty = good.map((item, index) => (index === 2 ? { ...item, text: "   " } : item));
  assert.equal(alignTranslationAyahs(1, empty), null);

  // Unknown surah is rejected.
  assert.equal(alignTranslationAyahs(115, good), null);

  // Every surah's canonical count is self-consistent (total = 6236).
  assert.equal(QURAN_CHAPTERS.reduce((sum, chapter) => sum + chapter.ayahCount, 0), 6236);
});
