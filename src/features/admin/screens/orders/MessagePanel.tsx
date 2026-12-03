"use client";

import { useState } from "react";
import type { Customer, MessageTemplateKey, Order } from "@/core/schemas";
import { Button, Notice, WhatsAppGlyph } from "@/components/ui";
import { site } from "@/core/site";
import { waLinkTo } from "@/core/whatsapp";
import { useAdminData } from "../../data/live";
import { recordMessageSent } from "../../data/orders";
import { templateKeyLabel } from "../../logic/labels";
import { fillOrderMessage, missingPlaceholders, suggestedTemplate } from "../../logic/messages";
import { useFeedback } from "../../ui/feedback";
import { ChoiceGroup, Section, TextArea } from "../../ui/fields";

/**
 * A5, "הודעה מוכנה": pick a template, read and adjust the filled text, open WhatsApp to the customer with
 * it. The send is recorded in the order's change log (which template, whether it was edited; not the text).
 */
export function MessagePanel({ order, customer, onClose }: { order: Order; customer: Customer; onClose: () => void }) {
  const fb = useFeedback();
  const { templates } = useAdminData();
  const [key, setKey] = useState<MessageTemplateKey>(suggestedTemplate(order));
  const filled = (k: MessageTemplateKey) => fillOrderMessage(templates[k], order, customer, site.url);
  const [text, setText] = useState(() => filled(key));
  const missing = missingPlaceholders(text);
  const href = waLinkTo(customer.phone, text);

  return (
    <Section title="הודעה מוכנה ללקוח">
      <ChoiceGroup
        legend="איזו הודעה"
        columns={1}
        value={key}
        onChange={(k) => {
          setKey(k);
          setText(filled(k));
        }}
        options={(Object.keys(templateKeyLabel) as MessageTemplateKey[]).map((k) => ({ value: k, label: templates[k]?.title ?? templateKeyLabel[k] }))}
      />
      <TextArea label="הנוסח, אפשר לערוך לפני השליחה" rows={6} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
      {missing.length ? (
        <Notice tone="warning" role="status">
          עוד חסר: {missing.map((m) => `{${m}}`).join(", ")}. אפשר להשלים בהזמנה או לכתוב בהודעה.
        </Notice>
      ) : null}
      <Button
        variant="secondary"
        icon={<WhatsAppGlyph size={20} />}
        href={href}
        target="_blank"
        rel="noopener"
        data-testid="send-whatsapp"
        onClick={() => {
          recordMessageSent(order, key, text !== filled(key))
            .then((r) => fb.saved(r, "ההודעה נרשמה בהזמנה"))
            .catch(fb.failed);
        }}
      >
        לפתוח בוואטסאפ
      </Button>
      <Button variant="ghost" onClick={onClose} className="self-start">
        סגירה
      </Button>
    </Section>
  );
}
