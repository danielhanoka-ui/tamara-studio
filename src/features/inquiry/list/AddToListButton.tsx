"use client";

import { track } from "@/features/consent/analytics";
import type { WishlistProduct } from "@/features/inquiry/list/wishlist";
import { useWishlist } from "@/features/inquiry/list/useWishlist";
import { HeartIcon } from "@/features/inquiry/ui/icons";

export type AddToListButtonProps = {
  product: WishlistProduct;
  /** The visitor's current choices on the product page, saved with the item. */
  choices?: Record<string, string>;
  className?: string;
};

/**
 * Heart toggle that saves a product to "my list". The accessible name stays the same and `aria-pressed`
 * carries the state; visually the heart fills and the text changes, so colour is never the only signal.
 */
export function AddToListButton({ product, choices, className = "" }: AddToListButtonProps) {
  const list = useWishlist();
  const saved = list.hydrated && list.has(product.id);
  const blocked = list.full && !saved;

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`לשמור ברשימה: ${product.name}`}
      disabled={!list.hydrated || blocked}
      onClick={() => {
        list.toggle(product, choices);
        if (!saved) track("add_to_list", { item_id: product.id, source: "product" });
      }}
      className={`inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-control border-[1.5px] border-outline bg-transparent px-4 font-body text-body font-semibold text-fg hover:bg-line disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <HeartIcon filled={saved} className="size-6" />
      <span aria-hidden="true">{blocked ? "הרשימה מלאה" : saved ? "שמור ברשימה" : "לשמור ברשימה"}</span>
    </button>
  );
}
