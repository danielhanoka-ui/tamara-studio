/** Prepared messages (automation A5, docs/05 sections 5.4 and 5.6). Pure; unit-tested. */
import type { Customer, MessageTemplate, MessageTemplateKey, Order } from "@/core/schemas";
import { fillTemplate } from "@/core/whatsapp";
import { formatDateTime } from "./dates";

const shekel = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 0 });

/**
 * The customer-facing order page (T401). ORDER PAGE: not offered as {קישור} yet, because the page does not
 * exist; see the note in src/core/defaults.ts. Add `קישור: orderPageUrl(order.token, base)` to
 * `templateValues` and "קישור" to `placeholders` when it does.
 */
export function orderPageUrl(token: string, base: string): string {
  return `${base.replace(/\/$/, "")}/o/${token}`;
}

function itemsText(order: Pick<Order, "items">): string {
  return order.items.map((i) => (i.qty > 1 ? `${i.productName} × ${i.qty}` : i.productName)).join(", ");
}

/**
 * Values for the placeholders Tamara can use. Both {פריט} and {פריטים} work, since the spec's wording uses
 * one and the defaults the other. A value that is not known yet stays as its placeholder, so she sees it in
 * the review step instead of an empty gap.
 */
export function templateValues(order: Order, customer: Pick<Customer, "name"> | null, _base: string): Record<string, string> {
  const values: Record<string, string> = {
    פריטים: itemsText(order),
    פריט: itemsText(order),
    מחיר: shekel.format(order.agreedPrice),
  };
  const first = customer?.name.trim().split(/\s+/)[0];
  if (first) values["שם"] = first;
  const tracking = order.delivery.mode === "shipping" ? order.delivery.tracking : undefined;
  const trackingValue = tracking || order.printful.trackingUrl;
  if (trackingValue) values["מעקב"] = trackingValue;
  if (order.delivery.mode === "pickup" && order.delivery.at) values["מועד"] = formatDateTime(order.delivery.at);
  return values;
}

export const placeholders = ["שם", "פריטים", "מחיר", "מעקב", "מועד"] as const;

/** Placeholders still unfilled in a text, e.g. ["מעקב"] before a tracking number is entered. */
export function missingPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]!).filter((v, i, all) => all.indexOf(v) === i);
}

export function fillOrderMessage(template: Pick<MessageTemplate, "body">, order: Order, customer: Pick<Customer, "name"> | null, base: string): string {
  return fillTemplate(template.body, templateValues(order, customer, base));
}

/** The template that fits the order's stage, offered first in the picker. */
export function suggestedTemplate(order: Pick<Order, "stage" | "delivery">): MessageTemplateKey {
  switch (order.stage) {
    case "awaiting_design_approval":
      return "design_approval";
    case "awaiting_payment":
    case "in_production":
      return "order_confirmed";
    case "ready":
      return order.delivery.mode === "pickup" ? "ready_for_pickup" : "shipped";
    case "delivered":
      return order.delivery.mode === "shipping" ? "shipped" : "review_request";
    case "completed":
      return "review_request";
    case "cancelled":
      return "order_confirmed";
  }
}
