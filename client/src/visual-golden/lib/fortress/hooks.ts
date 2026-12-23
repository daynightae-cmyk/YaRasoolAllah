import { useFortress } from "./context";
import { type QuranChapter } from "@shared/quranChapters";

export interface FortressData {
  getFortress: (surahNumber: number) => import("./context").FortressCastle | undefined;
  getRoom: (surahNumber: number, roomNumber: string) => import("./context").FortressRoom | undefined;
  getRoomStatus: (surahNumber: number) => Record<string, import("./context").FortressRoom>;
  isCastleUnlocked: (surahNumber: number) => boolean;
  isCastleCompleted: (surahNumber: number) => boolean;
  unlockNextRoom: (surahNumber: number) => void;
  markRoomReviewed: (surahNumber: number, roomNumber: string) => void;
  repairCastle: (surahNumber: number) => void;
  setCastleStatus: (
    surahNumber: number,
    status: "locked" | "unlocked" | "active" | "completed" | "needs_repair",
    options?: { completionPercentage?: number; strength?: "weak" | "medium" | "strong" }
  ) => void;
  setRoomStatus: (
    surahNumber: number,
    roomNumber: string,
    status: "locked" | "unlocked" | "reviewed" | "active",
    options?: { strength?: "weak" | "strong"; hasCrack?: boolean }
  ) => void;
}

export function useFortressData(): FortressData {
  const {
    getCastle,
    getRoom,
    getRoomStatus,
    isCastleUnlocked,
    isCastleCompleted,
    unlockNextRoom,
    markRoomReviewed,
    repairCastle,
    setCastleStatus,
    setRoomStatus,
  } = useFortress();

  return {
    getFortress: getCastle,
    getRoom,
    getRoomStatus,
    isCastleUnlocked,
    isCastleCompleted,
    unlockNextRoom,
    markRoomReviewed,
    repairCastle,
    setCastleStatus,
    setRoomStatus,
  };
}
