"use client";

import { Customer, Order, type MessageTemplateKey } from "@/core/schemas";
import { diffFields } from "../logic/diff";
import { addEvent, batch, commit, nowIso, ref, toDoc, type CommitResult } from "./base";

/** Saves an edited order and logs each changed field (notes are logged as changed, without their text). */
export async function saveOrder(after: Order, before: Order, action = "updated"): Promise<CommitResult> {
  const now = nowIso();
  const order = Order.parse({ ...after, updatedAt: now });
  const changes = diffFields(before, order, ["notes", "delivery.address"]);
  if (changes.length === 0) return "saved";
  const b = batch();
  b.set(ref("orders", order.id), toDoc(order));
  addEvent(b, { entity: "order", entityId: order.id, action, changes }, now);
  return commit(b);
}

/** A prepared message was opened in WhatsApp for this order. The text itself is not stored. */
export async function recordMessageSent(order: Order, template: MessageTemplateKey, edited: boolean): Promise<CommitResult> {
  const b = batch();
  addEvent(b, { entity: "order", entityId: order.id, action: "message_sent", detail: { template, edited: edited ? "yes" : "no" } });
  return commit(b);
}

export async function saveCustomer(after: Customer, before: Customer): Promise<CommitResult> {
  const c = Customer.parse(after);
  const changes = diffFields(before, c, ["notes"]);
  if (changes.length === 0) return "saved";
  const b = batch();
  b.set(ref("customers", c.id), toDoc(c));
  addEvent(b, { entity: "customer", entityId: c.id, action: "updated", changes });
  return commit(b);
}
