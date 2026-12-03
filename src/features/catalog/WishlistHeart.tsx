"use client";

// Direct imports, not the barrels, so this small client island does not pull in other components.
import { HeartToggle } from "@/components/ui/HeartToggle";
import { track } from "@/features/consent/analytics";
import type { WishlistProduct } from "@/features/inquiry/list/wishlist";
import { useWishlist } from "@/features/inquiry/list/useWishlist";

/**
 * The heart on a catalog card and in the product page's sticky bar, wired to "my list". Before hydration
 * it shows the neutral (unsaved) state, since the server cannot know what this browser saved.
 */
export function WishlistHeart({
  product,
  choices,
  appearance = "floating",
  source = "card",
}: {
  product: WishlistProduct;
  choices?: Record<string, string>;
  appearance?: "floating" | "plain";
  /** For the `add_to_list` event: the product page's sticky bar or a catalog card. */
  source?: "product" | "card";
}) {
  const list = useWishlist();
  const saved = list.hydrated && list.has(product.id);
  return (
    <HeartToggle
      label={`לשמור ברשימה: ${product.name}`}
      appearance={appearance}
      pressed={saved}
      onPressedChange={() => {
        if (!list.hydrated || (list.full && !saved)) return;
        list.toggle(product, choices);
        if (!saved) track("add_to_list", { item_id: product.id, source });
      }}
    />
  );
}
