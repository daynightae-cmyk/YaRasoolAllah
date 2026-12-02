import { useCallback, useRef, useState } from "react";
import { Footprints, Hand, Rabbit, Zap } from "lucide-react";
import styles from "./WorldTouchControls.module.css";

/**
 * WorldTouchControls — the handset controls for the Living Seerah World.
 *
 * A phone has no keyboard and no mouse, so the world needs visible,
 * thumb-sized controls instead of the invisible "left half walks, right half
 * looks" fallback. The stick is analog (speed follows the thumb), the look
 * pad is a drag surface, and sprint / jump / interact are real buttons with
 * real actions.
 *
 * The layer is mounted only on touch devices; on a desktop it renders
 * nothing at all and the keyboard + mouse path stays exactly as it was.
 */

interface Props {
  /** Analog move vector: x right+, y back+, magnitude 0..1. */
  onMove: (x: number, y: number) => void;
  /** Look drag in pixels. */
  onLook: (dx: number, dy: number) => void;
  /** Hold-to-sprint. */
  onSprint: (active: boolean) => void;
  /** Hold-to-jump. */
  onJump: (down: boolean) => void;
  /** Activate the nearby interaction (only offered when one is close). */
  onInteract?: () => void;
  /** True when an interaction point is within reach. */
  canInteract: boolean;
}

export function WorldTouchControls({
  onMove,
  onLook,
  onSprint,
  onJump,
  onInteract,
  canInteract,
}: Props) {
  const stickRef = useRef<HTMLDivElement>(null);
  const stickPointer = useRef<number | null>(null);
  const lookPointer = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const radius = 46;

  const applyStick = useCallback(
    (clientX: number, clientY: number) => {
      const el = stickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const mag = Math.hypot(dx, dy);
      const limit = Math.min(radius, rect.width * 0.36);
      if (mag > limit) {
        dx = (dx / mag) * limit;
        dy = (dy / mag) * limit;
      }
      setKnob({ x: dx, y: dy });
      onMove(dx / limit, dy / limit);
    },
    [onMove],
  );

  const handleStickDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    stickPointer.current = event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    applyStick(event.clientX, event.clientY);
  };

  const handleStickMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointer.current !== event.pointerId) return;
    event.preventDefault();
    applyStick(event.clientX, event.clientY);
  };

  const releaseStick = (event: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointer.current !== event.pointerId) return;
    stickPointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    lookPointer.current = event.pointerId;
    lookLast.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleLookMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointer.current !== event.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - lookLast.current.x;
    const dy = event.clientY - lookLast.current.y;
    lookLast.current = { x: event.clientX, y: event.clientY };
    onLook(dx, dy);
  };

  const releaseLook = (event: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointer.current !== event.pointerId) return;
    lookPointer.current = null;
  };

  return (
    <div className={styles.controls} data-visual="world-touch-controls">
      {/* Look surface — the right half of the screen. */}
      <div
        className={styles.lookZone}
        data-visual="world-touch-look"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={releaseLook}
        onPointerCancel={releaseLook}
      >
        <span className={styles.lookHint} aria-hidden="true">
          <Hand size={13} /> اسحب للنظر
        </span>
      </div>

      {/* Movement stick — the left thumb. */}
      <div
        ref={stickRef}
        className={styles.stick}
        data-visual="world-touch-stick"
        role="application"
        aria-label="عصا الحركة"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
      >
        <span className={styles.stickRing} aria-hidden="true" />
        <span
          className={styles.stickKnob}
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
          aria-hidden="true"
        >
          <Footprints size={18} />
        </span>
        <span className={styles.stickLabel} aria-hidden="true">
          تحرّك
        </span>
      </div>

      {/* Action cluster — above the look surface. */}
      <div className={styles.actions}>
        {canInteract && onInteract ? (
          <button
            type="button"
            className={`${styles.action} ${styles.actionInteract}`}
            data-visual="world-touch-interact"
            onClick={onInteract}
            aria-label="تفاعل مع النقطة القريبة"
          >
            <Zap size={20} aria-hidden />
            <span>تفاعل</span>
          </button>
        ) : null}

        <button
          type="button"
          className={`${styles.action} ${sprinting ? styles.actionOn : ""}`}
          data-visual="world-touch-sprint"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setSprinting(true);
            onSprint(true);
          }}
          onPointerUp={(event) => {
            event.preventDefault();
            setSprinting(false);
            onSprint(false);
          }}
          onPointerCancel={() => {
            setSprinting(false);
            onSprint(false);
          }}
          onPointerLeave={() => {
            if (!sprinting) return;
            setSprinting(false);
            onSprint(false);
          }}
          aria-label="اركض"
          aria-pressed={sprinting}
        >
          <Footprints size={20} aria-hidden />
          <span>اركض</span>
        </button>

        <button
          type="button"
          className={styles.action}
          data-visual="world-touch-jump"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onJump(true);
          }}
          onPointerUp={(event) => {
            event.preventDefault();
            onJump(false);
          }}
          onPointerCancel={() => onJump(false)}
          aria-label="اقفز"
        >
          <Rabbit size={20} aria-hidden />
          <span>اقفز</span>
        </button>
      </div>
    </div>
  );
}

WorldTouchControls.displayName = "WorldTouchControls";
