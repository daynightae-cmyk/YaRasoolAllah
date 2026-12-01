import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Mount viewport-owned surfaces (the entrance ceremonySize, full-screen
 * reader) as direct body children. That keeps position:fixed surfaces out of
 * any shell transform containing block while the page underneath keeps its
 * scroll position.
 */
export function BodyPortal({
  children,
  lockScroll = false,
}: {
  children: ReactNode;
  lockScroll?: boolean;
}) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const previousOverflow = useRef("");

  useEffect(() => {
    setHost(document.body);
    if (!lockScroll) return;
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow.current;
    };
  }, [lockScroll]);

  if (!host) return null;
  return createPortal(children, host);
}
