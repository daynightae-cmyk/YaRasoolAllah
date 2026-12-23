import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useFortress } from "@/visual-golden/lib/fortress/context";
import { type QuranChapter } from "@shared/quranChapters";
import { getSurahAyahRange } from "@shared/quranUtils";
import styles from "./fortress.module.css";

interface Props {
  surah: QuranChapter;
  onClick?: (surahNumber: number) => void;
  onRoomClick?: (surahNumber: number, ayahRange: string) => void;
  selected?: boolean;
  detailed?: boolean;
  onClose?: () => void;
}

export function MihrabFortressCastle({ surah, onClick, onRoomClick, selected, detailed, onClose }: Props) {
  const fortress = useFortress();
  const lang = useInstitution((state) => state.lang);
  const { number, name, arabicName, ayahCount } = surah;
  const castle = fortress.getCastle(number);
  const isCompleted = castle?.status === "completed";
  const completionPercentage = castle?.completionPercentage || 0;
  const lastReviewed = castle?.lastReviewed || null;
  const roomStatus = fortress.getRoomStatus(number);

  const handleClick = () => {
    onClick?.(number);
  };

  const handleRoomClick = (roomIndex: number) => {
    const ayahRange = getSurahAyahRange(number, roomIndex, ayahCount);
    onRoomClick?.(number, ayahRange);
  };

  const getRoomClasses = (roomIndex: number) => {
    const room = fortress.getRoom(number, String(roomIndex + 1));
    const isUnlocked = room?.status === "unlocked";
    const isActive = room?.status === "active";
    const isReviewed = room?.status === "reviewed";
    const isWeak = room?.strength === "weak";
    const isStrong = room?.strength === "strong";
    const hasCrack = room?.hasCrack;

    return `${styles.room} ${isUnlocked ? styles.roomUnlocked : styles.roomLocked} ${isActive ? styles.roomActive : ""} ${isReviewed ? styles.roomReviewed : ""} ${isWeak ? styles.roomWeak : ""} ${isStrong ? styles.roomStrong : ""} ${hasCrack ? styles.roomCrack : ""}`;
  };

  return (
    <div className={`${styles.castleWrapper} ${selected ? styles.castleSelected : ""} ${detailed ? styles.castleDetailed : ""}`} onClick={handleClick}>
      <div className={styles.castleBody}>
        <div className={styles.castleBase}>
          <div className={styles.castleWalls} />
          <div className={styles.castleTowers}>
            {detailed &&
              Array.from({ length: Math.ceil(ayahCount / 20) }).map((_, towerIndex) => (
                <div key={towerIndex} className={styles.tower}>
                  <div className={styles.towerBase} />
                  <div className={styles.towerMiddle} />
                  <div className={styles.towerTop} />
                </div>
              ))}
          </div>
        </div>

        <div className={styles.castleRoof} />

        <div className={styles.castleGate}>
          <div className={styles.gateArch} />
          <div className={styles.gateKnob} />
        </div>

        {isCompleted && (
          <div className={styles.badge}>
            <div className={styles.badgeGlow} />
            <span>✓</span>
          </div>
        )}

        {completionPercentage > 0 && !isCompleted && (
          <div className={styles.completionRing} style={{ transform: `rotate(${completionPercentage * 3.6}deg)` }}>
            <div className={styles.completionRingInner} />
          </div>
        )}

        {lastReviewed && (
          <div className={styles.reviewIndicator}>
            <div className={styles.reviewDot} />
          </div>
        )}
      </div>

      <div className={styles.castleInfo}>
        <div className={styles.castleNumber}>{number}</div>
        <div className={styles.castleName}>{lang === "ar" ? arabicName : name}</div>
        <div className={styles.castleAyahs}>{ayahCount} آيات</div>
        {detailed && (
          <div className={styles.roomsContainer}>
            {Array.from({ length: Math.ceil(ayahCount / 20) }).map((_, roomIndex) => (
              <button
                key={roomIndex}
                className={getRoomClasses(roomIndex)}
                onClick={() => handleRoomClick(roomIndex)}
                title={`${lang === "ar" ? "غرفة" : "Room"} ${roomIndex + 1}`}
              >
                {roomIndex + 1}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
