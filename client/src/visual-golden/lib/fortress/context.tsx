import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { type QuranChapter } from "@shared/quranChapters";
import { getSurahAyahCount } from "@shared/quranUtils";

export interface FortressRoom {
  status: "locked" | "unlocked" | "reviewed" | "active";
  strength: "weak" | "strong";
  hasCrack: boolean;
}

export interface FortressCastle {
  status: "locked" | "unlocked" | "active" | "completed" | "needs_repair";
  completionPercentage: number;
  lastReviewed: string | null;
  strength: "weak" | "medium" | "strong";
  roomsCount: number;
  rooms: Record<string, FortressRoom>;
}

export interface FortressContextValue {
  castles: Record<number, FortressCastle>;
  selectedSurah: number | null;

  setCastleStatus: (
    surahNumber: number,
    status: FortressCastle["status"],
    options?: {
      completionPercentage?: number;
      lastReviewed?: string | null;
      strength?: "weak" | "medium" | "strong";
      roomsCount?: number;
      rooms?: Record<string, FortressRoom>;
    }
  ) => void;

  setRoomStatus: (
    surahNumber: number,
    roomNumber: string,
    status: FortressRoom["status"],
    options?: { strength?: "weak" | "strong"; hasCrack?: boolean }
  ) => void;

  setSelectedSurah: (surahNumber: number | null) => void;

  resetCastles: () => void;

  getCastle: (surahNumber: number) => FortressCastle | undefined;

  getRoom: (surahNumber: number, roomNumber: string) => FortressRoom | undefined;

  getRoomStatus: (surahNumber: number) => Record<string, FortressRoom>;

  isCastleUnlocked: (surahNumber: number) => boolean;

  isCastleCompleted: (surahNumber: number) => boolean;

  unlockNextRoom: (surahNumber: number) => void;

  markRoomReviewed: (surahNumber: number, roomNumber: string) => void;

  repairCastle: (surahNumber: number) => void;
}

const FortressContext = createContext<FortressContextValue | null>(null);

export function useFortress(): FortressContextValue {
  const ctx = useContext(FortressContext);
  if (!ctx) throw new Error("useFortress must be used within a FortressProvider");
  return ctx;
}

export function FortressProvider({
  chapters,
  children,
}: {
  chapters: QuranChapter[];
  children: React.ReactNode;
}) {
  const [castles, setCastles] = useState<Record<number, FortressCastle>>({});
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);

  // Initialize castles for all surahs on first load
  useEffect(() => {
    const initialized = Object.keys(castles).length > 0;
    if (!initialized && chapters.length > 0) {
      const next: Record<number, FortressCastle> = {};
      chapters.forEach((chapter) => {
        const roomCount = Math.ceil(chapter.ayahCount / 20);
        const rooms: Record<string, FortressRoom> = {};
        for (let i = 1; i <= roomCount; i++) {
          rooms[i.toString()] = { status: "locked", strength: "weak", hasCrack: false };
        }
        next[chapter.number] = {
          status: "locked",
          completionPercentage: 0,
          lastReviewed: null,
          strength: "weak",
          roomsCount: roomCount,
          rooms,
        };
      });
      setCastles(next);
    }
  }, [chapters]);

  const setCastleStatus = useMemo(() => {
    return (surahNumber: number, status: FortressCastle["status"], options = {}) => {
      setCastles((prev) => ({
        ...prev,
        [surahNumber]: {
          ...prev[surahNumber],
          status,
          ...options,
        },
      }));
    };
  }, []);

  const setRoomStatus = useMemo(() => {
    return (
      surahNumber: number,
      roomNumber: string,
      status: FortressRoom["status"],
      options = {}
    ) => {
      setCastles((prev) => {
        const castle = prev[surahNumber];
        if (!castle) return prev;
        return {
          ...prev,
          [surahNumber]: {
            ...castle,
            rooms: {
              ...castle.rooms,
              [roomNumber]: {
                ...castle.rooms[roomNumber],
                status,
                ...options,
              },
            },
          },
        };
      });
    };
  }, []);

  const resetCastles = useMemo(() => {
    return () => {
      setCastles({});
    };
  }, []);

  const getCastle = useMemo(() => {
    return (surahNumber: number) => castles[surahNumber];
  }, [castles]);

  const getRoom = useMemo(() => {
    return (surahNumber: number, roomNumber: string) =>
      castles[surahNumber]?.rooms?.[roomNumber];
  }, [castles]);

  const getRoomStatus = useMemo(() => {
    return (surahNumber: number) => {
      const castle = castles[surahNumber];
      return castle?.rooms || {};
    };
  }, [castles]);

  const isCastleUnlocked = useMemo(() => {
    return (surahNumber: number) => {
      const castle = castles[surahNumber];
      return (
        castle?.status === "unlocked" ||
        castle?.status === "active" ||
        castle?.status === "completed"
      );
    };
  }, [castles]);

  const isCastleCompleted = useMemo(() => {
    return (surahNumber: number) => {
      const castle = castles[surahNumber];
      return castle?.status === "completed";
    };
  }, [castles]);

  const unlockNextRoom = useMemo(() => {
    return (surahNumber: number) => {
      const castle = castles[surahNumber];
      if (!castle) return;

      const rooms = Object.values(castle.rooms);
      const unlockedCount = rooms.filter(
        (r) =>
          r.status === "unlocked" ||
          r.status === "active" ||
          r.status === "reviewed"
      ).length;
      const nextRoom = unlockedCount + 1;

      if (nextRoom <= castle.roomsCount) {
        const roomKey = nextRoom.toString();
        if (!castle.rooms?.[roomKey]) {
          setRoomStatus(surahNumber, roomKey, "unlocked");
        }
      }
    };
  }, [castles, setRoomStatus]);

  const markRoomReviewed = useMemo(() => {
    return (surahNumber: number, roomNumber: string) => {
      const room = castles[surahNumber]?.rooms?.[roomNumber];
      if (room && room.status === "active") {
        setRoomStatus(surahNumber, roomNumber, "reviewed");
      }
    };
  }, [castles, setRoomStatus]);

  const repairCastle = useMemo(() => {
    return (surahNumber: number) => {
      setCastles((prev) => {
        const castle = prev[surahNumber];
        if (!castle) return prev;
        return {
          ...prev,
          [surahNumber]: {
            ...castle,
            status: "unlocked",
            strength: "medium",
            rooms: Object.fromEntries(
              Object.entries(castle.rooms).map(([roomNumber, room]) => [
                roomNumber,
                { ...room, status: "unlocked", hasCrack: false },
              ])
            ),
          },
        };
      });
    };
  }, []);

  const value: FortressContextValue = useMemo(
    () => ({
      castles,
      selectedSurah,
      setCastleStatus,
      setRoomStatus,
      setSelectedSurah,
      resetCastles,
      getCastle,
      getRoom,
      getRoomStatus,
      isCastleUnlocked,
      isCastleCompleted,
      unlockNextRoom,
      markRoomReviewed,
      repairCastle,
    }),
    [
      castles,
      selectedSurah,
      setCastleStatus,
      setRoomStatus,
      setSelectedSurah,
      resetCastles,
      getCastle,
      getRoom,
      getRoomStatus,
      isCastleUnlocked,
      isCastleCompleted,
      unlockNextRoom,
      markRoomReviewed,
      repairCastle,
    ]
  );

  return (
    <FortressContext.Provider value={value}>{children}</FortressContext.Provider>
  );
}
