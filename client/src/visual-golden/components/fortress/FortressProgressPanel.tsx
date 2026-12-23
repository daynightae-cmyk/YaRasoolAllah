import { useMemo } from "react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useFortress } from "@/visual-golden/lib/fortress/context";
import styles from "./fortress.module.css";

interface Props {
  surahNumber: number;
}

export function FortressProgressPanel({ surahNumber }: Props) {
  const fortress = useFortress();
  const lang = useInstitution((state) => state.lang);

  const castle = fortress.getCastle(surahNumber);
  const roomStatus = fortress.getRoomStatus(surahNumber);

  const totalRooms = Object.keys(roomStatus).length;
  const roomsCompleted = Object.values(roomStatus).filter(
    (r) => r.status === "reviewed"
  ).length;
  const roomsActive = Object.values(roomStatus).filter(
    (r) => r.status === "active"
  ).length;

  const progress = totalRooms > 0 ? Math.round((roomsCompleted / totalRooms) * 100) : 0;
  const isCompleted = castle?.status === "completed";

  const strengthLabel = useMemo(() => {
    if (lang === "ar") {
      return isCompleted
        ? "مكتملة"
        : roomsCompleted === 0
          ? "بداية"
          : roomsCompleted < totalRooms * 0.33
            ? "ضعيف"
            : roomsCompleted < totalRooms * 0.66
              ? "متوسط"
              : "قوي";
    }
    return isCompleted
      ? "Completed"
      : roomsCompleted === 0
        ? "Start"
        : roomsCompleted < totalRooms * 0.33
          ? "Weak"
          : roomsCompleted < totalRooms * 0.66
            ? "Medium"
            : "Strong";
  }, [lang, isCompleted, roomsCompleted, totalRooms]);

  const strengthColor = useMemo(() => {
    if (isCompleted) return "var(--mh-gold-600)";
    const ratio = roomsCompleted / totalRooms;
    if (ratio < 0.33) return "var(--mh-soft-try)";
    if (ratio < 0.66) return "var(--mh-teal-400)";
    return "var(--mh-dawn-500)";
  }, [isCompleted, roomsCompleted, totalRooms]);

  const handleRoomReview = (roomNumber: string) => {
    fortress.markRoomReviewed(surahNumber, roomNumber);
  };

  return (
    <div className={styles.progressPanel}>
      <div className={styles.progressHeader}>
        <h3>{lang === "ar" ? "تقدم القلعة" : "Castle Progress"}</h3>
        <div className={styles.strengthIndicator} style={{ backgroundColor: strengthColor }}>
          <span>{strengthLabel}</span>
        </div>
      </div>

      <div className={styles.progressMetrics}>
        <div className={styles.metricItem}>
          <div className={styles.metricLabel}>{lang === "ar" ? "الغرف المكتملة" : "Completed Rooms"}</div>
          <div className={styles.metricValue}>{roomsCompleted}</div>
        </div>
        <div className={styles.metricItem}>
          <div className={styles.metricLabel}>{lang === "ar" ? "إجمالي الغرف" : "Total Rooms"}</div>
          <div className={styles.metricValue}>{totalRooms}</div>
        </div>
        <div className={styles.metricItem}>
          <div className={styles.metricLabel}>{lang === "ar" ? "الجاري" : "Active"}</div>
          <div className={styles.metricValue}>{roomsActive}</div>
        </div>
      </div>

      <div className={styles.progressBarContainer}>
        <div className={styles.progressBarBackground} />
        <div className={styles.progressBarFill} style={{ width: `${progress}%` }} />
        <div className={styles.progressBarText}>
          <span>{progress}%</span>
        </div>
      </div>

      {roomsCompleted < totalRooms && (
        <div className={styles.nextRoomSection}>
          <div className={styles.nextRoomLabel}>{lang === "ar" ? "الغرفة التالية" : "Next Room"}</div>
          <div className={styles.nextRoomButtons}>
            {Array.from({ length: totalRooms }).map((_, i) => {
              const roomNum = (i + 1).toString();
              const room = roomStatus[roomNum];
              const isNext = roomsCompleted === i;
              const isUnlocked = room?.status === "unlocked" || room?.status === "active";

              return (
                <button
                  key={roomNum}
                  className={`${styles.roomButton} ${isNext ? styles.nextRoomActive : ""} ${!isUnlocked ? styles.roomLocked : ""}`}
                  onClick={() => handleRoomReview(roomNum)}
                  disabled={!isUnlocked}
                >
                  {roomNum}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!isCompleted && roomsCompleted > 0 && (
        <button className={styles.continueBtn} onClick={() => {
          const nextRoom = (roomsCompleted + 1).toString();
          if (roomsActive === 0) {
            fortress.setRoomStatus(surahNumber, nextRoom, "active");
          }
        }}>
          {lang === "ar" ? "متابعة الحفظ" : "Continue Memorization"}
        </button>
      )}
    </div>
  );
}
