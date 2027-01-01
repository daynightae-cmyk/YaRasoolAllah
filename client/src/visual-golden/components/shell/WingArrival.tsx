/**
 * WingArrival — « وصول الجناح»: the living-city wing threshold.
 *
 * The vision (§5 «بوابة النور»): every wing is a building you arrive at, not a
 * page you open. When the visitor crosses into a wing for the first time in a
 * session, this overlay shows the wing's facade plate, its name and its room,
 * with a single «ادخل الجناح» control. It is:
 *
 * - decorative and never blocking: the route content stays mounted underneath,
 *   «تخطَّ» is always available, and reduced motion / a seen wing skip it;
 * - honest: the plate is the wing's governed world plate, the labels come from
 *   the governed wing registry, and the disclosure states it is an illustrative
 *   environment, not a historical depiction;
 * - never a depiction of any person.
 *
 * The overlay is mounted by the institution shell for every wing route, so the
 * arrival reads as crossing into a place whatever page the wing serves.
 */
import { useEffect, useState } from "react";
import { DoorOpen } from "lucide-react";
import type { InstitutionWingDefinition } from "@/visual-golden/lib/institution/workspace";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import styles from "./WingArrival.module.css";

const SEEN_PREFIX = "yra-wing-arrival-seen-";

interface WingArrivalProps {
  wing: InstitutionWingDefinition;
  /** The wing id; used for the seen-key and the world plate. */
  onEntered?: () => void;
}

function hasSeen(wingId: string): boolean {
  try {
    return sessionStorage.getItem(`${SEEN_PREFIX}${wingId}`) === "1";
  } catch {
    return false;
  }
}

function remember(wingId: string): void {
  try {
    sessionStorage.setItem(`${SEEN_PREFIX}${wingId}`, "1");
  } catch {
    // Storage may be unavailable; the route stays directly accessible.
  }
}

export function WingArrival({ wing, onEntered }: WingArrivalProps) {
  const [show, setShow] = useState(() => !hasSeen(wing.id));
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    setShow(!hasSeen(wing.id));
    setEntered(false);
  }, [wing.id]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setShow(false);
  }, [wing.id]);

  if (!show) return null;

  const plate = worldPlateForWing(wing.id).plate;

  const enter = () => {
    setEntered(true);
    remember(wing.id);
    window.setTimeout(() => {
      setShow(false);
      onEntered?.();
    }, 520);
  };

  return (
    <div
      className={`${styles.arrival} ${entered ? styles.entered : ""}`}
      data-visual="wing-arrival"
      data-wing={wing.id}
      role="dialog"
      aria-label={`مدخل ${wing.labelAr}`}
      aria-modal="true"
    >
      <div className={styles.facade} aria-hidden>
        <img className={styles.plate} src={plate} alt="" />
        <div className={styles.veil} />
      </div>

      <div className={styles.center}>
        <p className={styles.kicker}>
          <DoorOpen size={15} aria-hidden /> مدخل الجناح
        </p>
        <h2 className={styles.title}>{wing.labelAr}</h2>
        <p className={styles.room}>{wing.roomAr}</p>
        {wing.descriptionAr ? <p className={styles.desc}>{wing.descriptionAr}</p> : null}
        <p className={styles.disclosure}>
          بيئة توضيحية للجناح — ليست تصويرًا تاريخيًا دقيقًا.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.enter} data-wing-arrival-enter={wing.id} onClick={enter}>
            <DoorOpen size={17} aria-hidden /> ادخل الجناح
          </button>
          <button type="button" className={styles.skip} data-wing-arrival-skip={wing.id} onClick={enter}>
            تخطَّ
          </button>
        </div>
      </div>
    </div>
  );
}
