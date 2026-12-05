"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, TextArea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { Plate } from "@/components/ui/Plate";
import { waShareLink } from "@/core/whatsapp";
import { AskOnWhatsApp } from "@/features/inquiry/AskOnWhatsApp";
import { useWishlist } from "@/features/inquiry/list/useWishlist";
import { hintMessage, NOTE_MAX, toInquiryItems, type WishlistItem } from "@/features/inquiry/list/wishlist";
import type { ReplySettings } from "@/features/inquiry/reply-time";

/** The /list page body (docs/01 section 1.6, "הרשימה שלי"). One primary button: send the whole list. */
export function MyList({ reply, live }: { reply?: ReplySettings; live?: Record<string, string> }) {
  const list = useWishlist();
  const inquiryItems = useMemo(() => toInquiryItems(list.items), [list.items]);

  if (!list.hydrated) {
    return (
      <p className="py-8 text-fg-2" aria-busy="true">
        טוענים את הרשימה…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {list.persistent ? null : (
        <Notice tone="warning" role="note">
          הדפדפן הזה לא מאפשר לשמור את הרשימה, אז היא תישאר רק עד שהעמוד ייסגר.
        </Notice>
      )}

      {list.items.length === 0 ? (
        <div className="flex flex-col items-start gap-5 py-4">
          <p className="max-w-[28ch] font-display text-subtitle leading-snug font-semibold text-balance text-fg">עוד לא שמרת כלום. לב קטן על פריט שומר אותו כאן</p>
          <Button href="/shop">לקטלוג</Button>
        </div>
      ) : (
        <>
          <ul className="flex flex-col border-t border-line" aria-label="הפריטים ברשימה">
            {list.items.map((item) => (
              <ListRow key={item.productId} item={item} live={live} onRemove={() => list.remove(item.productId)} onNote={(n) => list.updateNote(item.productId, n)} />
            ))}
          </ul>
          <div className="flex flex-col gap-6">
            <AskOnWhatsApp items={inquiryItems} source="list" reply={reply} label="לשלוח את כל הרשימה לתמרה" />
            <HintButton items={list.items} />
          </div>
        </>
      )}
    </div>
  );
}

/**
 * `live` maps the ids of the products on the site now to their current address. A saved item whose product
 * was hidden or deleted since is shown without a link (it would lead to "not found"); it can still be sent to
 * Tamara, by name. Without `live` (the catalog could not be read) every item keeps its saved link.
 */
function ListRow({ item, live, onRemove, onNote }: { item: WishlistItem; live?: Record<string, string>; onRemove: () => void; onNote: (note: string) => void }) {
  const noteId = `note-${item.productId}`;
  const choices = Object.entries(item.choices).filter(([, v]) => v.trim() !== "");
  const sample = item.image?.path.startsWith("/graphics/sample/");
  const gone = live !== undefined && !Object.hasOwn(live, item.productId);
  const slug = gone ? undefined : (live?.[item.productId] ?? item.productSlug);
  return (
    <li className="grid grid-cols-[5rem_1fr] items-start gap-x-5 border-b border-line py-6" data-testid="list-row">
      <Plate image={item.image} aspect="4 / 5" width={80} height={100} sizes="80px" sample={false} />
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lead leading-snug font-semibold text-fg">
            {slug ? (
              <Link href={`/p/${slug}`} className="underline-offset-4 hover:underline">
                {item.productName}
              </Link>
            ) : (
              item.productName
            )}
          </h2>
          {gone ? <p className="text-small text-fg-2">הפריט כבר לא מוצג באתר. אפשר עדיין לשאול עליו את תמרה.</p> : null}
          {choices.length ? (
            <p className="text-small text-fg-2">
              {choices.map(([k, v], i) => (
                <span key={k}>
                  {i > 0 ? " · " : ""}
                  {k}: {v}
                </span>
              ))}
            </p>
          ) : null}
          {sample ? <p className="text-micro text-fg-2">תמונה לדוגמה</p> : null}
        </div>
        <Field label="הערה לתמרה" optional id={noteId}>
          <TextArea rows={2} maxLength={NOTE_MAX} value={item.note} onChange={(e) => onNote(e.target.value)} />
        </Field>
        <Button variant="ghost" onClick={onRemove} className="self-start" aria-label={`להסיר מהרשימה: ${item.productName}`}>
          להסיר מהרשימה
        </Button>
      </div>
    </li>
  );
}

/** "Send a hint": the list goes to someone else, through the share sheet or WhatsApp without a recipient. */
function HintButton({ items }: { items: WishlistItem[] }) {
  const [fallback, setFallback] = useState<string | null>(null);

  const share = () => {
    const text = hintMessage(items);
    if (typeof navigator.share === "function") {
      navigator.share({ text }).catch((e: unknown) => {
        // The visitor closing the sheet is not an error; anything else gets a direct link instead.
        if ((e as { name?: string }).name !== "AbortError") setFallback(waShareLink(text));
      });
      return;
    }
    // Synchronous, still inside the click: not a blocked pop-up.
    window.open(waShareLink(text), "_blank", "noopener,noreferrer");
  };

  return (
    <div className="flex flex-col items-start gap-2 border-t border-line pt-6">
      <Button variant="secondary" onClick={share} data-testid="send-hint">
        לשלוח רמז
      </Button>
      <p className="text-small text-fg-2">לשתף את הרשימה עם מי שמחפש לכם מתנה</p>
      {fallback ? (
        <Button href={fallback} variant="ghost" target="_blank" rel="noopener noreferrer">
          לשלוח את הרמז בוואטסאפ
        </Button>
      ) : null}
    </div>
  );
}
