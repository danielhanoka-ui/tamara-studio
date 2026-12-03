"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { loadAnalytics, revokeAnalytics, sendPageView, shouldLoadAnalytics } from "./analytics";
import { consentSnapshot, decodeSnapshot, subscribeConsent } from "./consent";

/**
 * Loads GA4 after consent (and only when NEXT_PUBLIC_GA_MEASUREMENT_ID is set) and reports page views.
 * Renders nothing. Without consent or without an ID, no script is added and no request is made.
 */
export function Analytics() {
  const { choice } = decodeSnapshot(useSyncExternalStore(subscribeConsent, consentSnapshot, () => "none|closed"));
  const pathname = usePathname();
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const active = shouldLoadAnalytics(choice, id);

  useEffect(() => {
    if (active) loadAnalytics(id);
    else revokeAnalytics(id);
  }, [active, id]);

  useEffect(() => {
    if (active) sendPageView(pathname);
  }, [active, pathname]);

  return null;
}
