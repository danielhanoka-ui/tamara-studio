"use client";

import { useId, useMemo, useState } from "react";
// Direct imports, not the barrels: this is the product page's main client island and should stay small.
import { ColorDropGroup } from "@/components/ui/ColorDropGroup";
import { cx } from "@/components/ui/cx";
import { DedicationField } from "@/components/ui/DedicationField";
import { fieldControlClasses } from "@/components/ui/Field";
import { CheckIcon } from "@/components/ui/icons";
import { StickyBar } from "@/components/ui/StickyBar";
import type { Customization, Material } from "@/core/schemas";
import { track } from "@/features/consent/analytics";
import { AskOnWhatsApp } from "@/features/inquiry/AskOnWhatsApp";
import type { ReplySettings } from "@/features/inquiry/reply-time";
import { useReplyLine } from "@/features/inquiry/useReplyLine";
import { inquiryItemFor } from "@/features/catalog/product";
import { WishlistHeart } from "@/features/catalog/WishlistHeart";

export type OptionsProduct = {
  id: string;
  slug: string;
  name: string;
  customizations: Customization[];
  image?: { path: string; alt: string };
};

function ChoiceGroup({ c, value, onChange }: { c: Customization; value: string; onChange: (v: string) => void }) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-body font-medium text-fg">
        {c.label}
        {value ? <span className="font-normal text-fg-2">: {value}</span> : null}
      </legend>
      <div className="flex flex-wrap gap-2">
        {(c.options ?? []).map((o) => (
          <label key={o} className="relative">
            <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="peer sr-only" />
            {/* A rectangular option like the filter chips: inked when chosen, with a check, so the state is not colour alone. */}
            <span
              className={cx(
                "inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-control border px-4 text-body font-medium transition-colors duration-(--t) ease-print",
                "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-focus",
                value === o ? "border-fg bg-fg text-band" : "border-line-strong bg-transparent text-fg hover:border-fg",
              )}
            >
              {value === o ? <CheckIcon size={16} className="-ms-0.5" /> : null}
              {o}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function NumberField({ c, value, onChange }: { c: Customization; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-medium text-fg">
        {c.label}
        {!c.required ? <span className="font-normal text-fg-2"> (לא חובה)</span> : null}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={1000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cx(fieldControlClasses, "min-h-[var(--control-h)] w-32")}
      />
    </div>
  );
}

function ReplyNote({ reply }: { reply: ReplySettings }) {
  return <span data-testid="reply-line">{useReplyLine(reply).text}</span>;
}

/**
 * The product page's options (colour drops fed by the materials board, dedication, other choices) and the
 * sticky bar whose WhatsApp message is built from them. `colors` is already the intersection of the
 * product's colours with what Tamara has now, so an unavailable colour never appears here.
 */
export function ProductOptions({ product, colors, reply }: { product: OptionsProduct; colors: Material[]; reply: ReplySettings }) {
  const [raw, setRaw] = useState<Record<string, string>>({});
  const set = (key: string) => (v: string) => setRaw((r) => ({ ...r, [key]: v }));
  const item = useMemo(() => inquiryItemFor(product, raw, colors), [product, raw, colors]);
  const items = useMemo(() => [item], [item]);
  const wish = useMemo(() => ({ id: product.id, slug: product.slug, name: product.name, image: product.image }), [product]);

  const fields = product.customizations.map((c) => {
    switch (c.type) {
      case "color":
        return colors.length ? (
          <ColorDropGroup key={c.key} label={c.label} materials={colors} value={raw[c.key] ?? null} onValueChange={(id) => {
              set(c.key)(id);
              // The material id, never the colour's visible name.
              track("select_option", { item_id: product.id, option_type: "color", option_id: id });
            }} required={c.required} />
        ) : (
          <p key={c.key} className="text-fg-2">
            {c.label}: נבחר יחד בשיחה, לפי מה שיש לי כרגע.
          </p>
        );
      case "text":
        return (
          <DedicationField
            key={c.key}
            label={c.label}
            maxLength={c.maxLength ?? 24}
            required={c.required}
            value={raw[c.key] ?? ""}
            onValueChange={set(c.key)}
            hint={c.priceDelta ? `תוספת של ₪${c.priceDelta}` : undefined}
          />
        );
      case "choice":
        return <ChoiceGroup key={c.key} c={c} value={raw[c.key] ?? ""} onChange={set(c.key)} />;
      case "number":
        return <NumberField key={c.key} c={c} value={raw[c.key] ?? ""} onChange={set(c.key)} />;
      case "image":
        return (
          <p key={c.key} className="border-s-2 border-fg ps-4 text-body text-fg-2">
            <span className="font-semibold text-fg">{c.label}:</span> אפשר לשלוח לי תמונה בוואטסאפ, מיד אחרי שההודעה נפתחת.
          </p>
        );
    }
  });

  return (
    <>
      {fields.length ? (
        <section aria-label="אפשרויות" className="flex flex-col gap-8 border-[1.5px] border-fg bg-raised p-5 stack:p-7">
          {fields}
        </section>
      ) : null}
      {/* No in-flow spacer: this sits mid-page. The product page reserves the bar's height at its end. */}
      <StickyBar label="שאלה לתמרה" note={<ReplyNote reply={reply} />} withSpacer={false}>
        <AskOnWhatsApp source="product" items={items} reply={reply} hideReplyLine className="min-w-0 flex-1" />
        <WishlistHeart product={wish} choices={item.choices} appearance="plain" source="product" />
      </StickyBar>
    </>
  );
}
