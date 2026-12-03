"use client";

import { useEffect } from "react";
import { track } from "@/features/consent/analytics";

/**
 * `view_item` once per product page view. A no-op without measurement consent (see features/consent).
 * Deferred by a tick so the consent-gated loader in the root layout, whose effect runs after this one, is ready.
 */
export function TrackView({ itemId, categoryId, priceMode }: { itemId: string; categoryId?: string; priceMode: "fixed" | "from" | "quote" }) {
  useEffect(() => {
    const t = setTimeout(() => track("view_item", { item_id: itemId, ...(categoryId ? { category_id: categoryId } : {}), price_mode: priceMode }), 0);
    return () => clearTimeout(t);
  }, [itemId, categoryId, priceMode]);
  return null;
}
