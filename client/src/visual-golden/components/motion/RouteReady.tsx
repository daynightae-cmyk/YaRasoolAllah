import { useEffect } from "react";
import { useLocation } from "wouter";
import { routeLoadFinished } from "@/visual-golden/lib/route-progress";

/**
 * Rendered only after a route's real content has committed (i.e. its lazy
 * chunk resolved), which is what completes the navigation thread.
 */
export function RouteReady() {
  const [location] = useLocation();
  useEffect(() => {
    routeLoadFinished();
  }, [location]);
  return null;
}
