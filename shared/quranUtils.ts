import { type QuranChapter } from "./quranChapters.js";

export function getSurahAyahCount(surahNumber: number, chapters: QuranChapter[]): number {
  const chapter = chapters.find((c) => c.number === surahNumber);
  return chapter ? chapter.ayahCount : 0;
}

export function getSurahAyahRange(surahNumber: number, roomIndex: number, totalAyah: number): string {
  const roomSize = 20;
  const start = roomIndex * roomSize + 1;
  const end = Math.min(start + roomSize - 1, totalAyah);
  if (start > totalAyah) return "";
  if (start === end) return `${surahNumber}:${start}`;
  return `${surahNumber}:${start}-${surahNumber}:${end}`;
}
