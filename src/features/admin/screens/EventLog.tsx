"use client";

import type { AdminEvent } from "@/core/schemas";
import { useEvents } from "../data/live";
import { formatDateTime } from "../logic/dates";
import {
  fulfillerLabel,
  inquiryStatusLabel,
  lostReasonLabel,
  orderStageLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  templateKeyLabel,
} from "../logic/labels";

const fieldLabel: Record<string, string> = {
  status: "סטטוס",
  stage: "שלב",
  agreedPrice: "מחיר שסוכם",
  "payment.status": "תשלום",
  "payment.method": "אמצעי תשלום",
  "payment.amountPaid": "סכום ששולם",
  "payment.paidAt": "תאריך תשלום",
  fulfiller: "מי מבצע",
  "delivery.mode": "מסירה",
  "delivery.at": "מועד איסוף",
  "delivery.address": "כתובת",
  "delivery.cost": "עלות משלוח",
  "delivery.tracking": "מספר מעקב",
  "printful.orderId": "מזהה ב־Printful",
  "printful.trackingUrl": "קישור מעקב",
  "printful.state": "מצב Printful",
  notes: "הערות",
  dueDate: "תאריך יעד",
  items: "פריטים",
};

const valueLabel: Record<string, Record<string, string>> = {
  status: inquiryStatusLabel,
  stage: orderStageLabel,
  "payment.status": paymentStatusLabel,
  "payment.method": paymentMethodLabel,
  fulfiller: fulfillerLabel,
  "delivery.mode": { pickup: "איסוף", shipping: "משלוח" },
};

function describe(e: AdminEvent): string {
  switch (e.action) {
    case "created":
      return e.detail?.inquiry ? `נוצרה מהפנייה ${e.detail.inquiry}` : "נוצרה";
    case "message_sent":
      return `נפתחה הודעה מוכנה בוואטסאפ: ${templateKeyLabel[e.detail?.template as keyof typeof templateKeyLabel] ?? e.detail?.template}${e.detail?.edited === "yes" ? " (נערכה)" : ""}`;
    case "status": {
      const to = e.changes[0]?.to;
      const reason = e.detail?.reason ? ` · ${lostReasonLabel[e.detail.reason as keyof typeof lostReasonLabel]}` : "";
      return `${inquiryStatusLabel[to as keyof typeof inquiryStatusLabel] ?? to}${reason}`;
    }
    default:
      return (
        e.changes
          .map((c) => {
            const name = fieldLabel[c.field] ?? c.field;
            if (c.to === undefined && c.from === undefined) return `${name} עודכנו`;
            const v = (x?: string) => (x === undefined ? "—" : (valueLabel[c.field]?.[x] ?? (c.field.endsWith("At") || c.field === "delivery.at" ? formatDateTime(x) : x)));
            return `${name}: ${v(c.to)}`;
          })
          .join(" · ") || "עודכן"
      );
  }
}

/** "יומן שינויים": who changed what, and when. */
export function EventLog({ entity, entityId }: { entity: AdminEvent["entity"]; entityId: string }) {
  const events = useEvents(entity, entityId);
  return (
    <section aria-labelledby="log-title" className="mt-10 flex flex-col gap-3 border-t border-line-strong pt-6">
      <h2 id="log-title" className="font-display text-subtitle leading-[1.25] font-semibold">
        יומן שינויים
      </h2>
      {events.length === 0 ? (
        <p className="text-fg-2">עוד אין שינויים.</p>
      ) : (
        <ol className="flex flex-col gap-3 border-s-2 border-line ps-4" data-testid="event-log">
          {events.map((e) => (
            <li key={e.id} className="text-small">
              <span className="block font-semibold">{describe(e)}</span>
              <span className="text-fg-2">
                <bdi>{formatDateTime(e.at)}</bdi> · <bdi dir="ltr">{e.by.email ?? "צוות"}</bdi>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
