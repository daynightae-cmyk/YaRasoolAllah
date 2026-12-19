import { useEffect, useState } from "react";
import styles from "./OfflineTent.module.css";

/**
 * Offline state (owner mandate §14.4): a tent and a campfire, shown only when
 * the browser really reports no connection.
 */
export function OfflineTent() {
  const [offline, setOffline] = useState(() => (typeof navigator === "undefined" ? false : !navigator.onLine));

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className={styles.badge} role="status" dir="rtl" data-visual="offline-tent">
      <svg viewBox="0 0 72 56" width="46" height="36" aria-hidden="true">
        <path d="M6 46 L26 12 L46 46 Z" fill="#3a2a18" stroke="#c47b3d" strokeWidth="1.6" />
        <path d="M26 12 L26 46" stroke="#c47b3d" strokeWidth="1.2" opacity="0.6" />
        <path d="M20 46 L26 32 L32 46 Z" fill="#0b1026" />
        <g className={styles.flame}>
          <path d="M58 46 C52 40 56 34 58 30 C60 34 64 40 58 46 Z" fill="#f0b268" />
          <path d="M58 46 C55 42 57 38 58 36 C59 38 61 42 58 46 Z" fill="#ffe9b0" />
        </g>
        <path d="M50 48 H66" stroke="#c47b3d" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>أنت غير متصل — خيمتك ونار مخيمك معك، والمحتوى المخزّن متاح</span>
    </div>
  );
}
