"use client";

import { deleteField, getDocFromServer } from "firebase/firestore";
import { Customer, Inquiry, Order, type Fulfiller, type InquiryItem, type InquiryStatus, type LostReason } from "@/core/schemas";
import { normalizePhone } from "@/core/phone";
import { inquiryCodeOf, newInquiryToken } from "@/core/whatsapp";
import { AlreadyConvertedError, customerIdFor, existingOrderFor, inquiryStatusPatch, orderIdFor } from "../logic/conversion";
import { newOrderToken } from "../logic/token";
import { addEvent, batch, commit, nowIso, ref, toDoc, type CommitResult } from "./base";

/** Writes only the fields the move changes, so a stale copy on this phone never undoes another device's edit. */
export async function moveInquiry(inquiry: Inquiry, to: InquiryStatus, lostReason?: LostReason): Promise<CommitResult> {
  const now = nowIso();
  const patch = inquiryStatusPatch(inquiry, to, now, lostReason);
  Inquiry.partial().parse(patch.set);
  const b = batch();
  b.update(ref("inquiries", inquiry.id), { ...patch.set, ...Object.fromEntries(patch.remove.map((f) => [f, deleteField()])) });
  addEvent(
    b,
    {
      entity: "inquiry",
      entityId: inquiry.id,
      action: "status",
      changes: [{ field: "status", from: inquiry.status, to }],
      detail: lostReason ? { reason: lostReason } : undefined,
    },
    now,
  );
  return commit(b);
}

export type ManualInquiryInput = {
  name: string;
  phone: string;
  items: Array<{ productId?: string; productName: string; productSlug?: string; qty: number; choices?: Record<string, string> }>;
  note?: string;
  targetDate?: string;
};

/**
 * "פנייה חדשה מוואטסאפ": Tamara types in what a customer wrote to her directly. Same id form as a site inquiry
 * (code plus random part), with a short code not already in use so she can tell them apart. It never gets a
 * public page (source `manual`).
 */
export async function createManualInquiry(input: ManualInquiryInput, takenCodes: ReadonlySet<string>): Promise<{ id: string; code: string; result: CommitResult }> {
  const phone = normalizePhone(input.phone);
  if (!phone) throw new Error("phone");
  let id = newInquiryToken();
  while (takenCodes.has(inquiryCodeOf(id))) id = newInquiryToken();
  const code = inquiryCodeOf(id);
  const now = nowIso();
  const inquiry = Inquiry.parse({
    id,
    code,
    status: "new",
    source: "manual",
    items: input.items.map((i) => ({ ...i, choices: i.choices ?? {} })),
    note: input.note?.trim() || undefined,
    targetDate: input.targetDate || undefined,
    contact: { name: input.name.trim(), phone },
    createdAt: now,
    updatedAt: now,
  });
  const b = batch();
  b.set(ref("inquiries", id), toDoc(inquiry));
  addEvent(b, { entity: "inquiry", entityId: id, action: "created", detail: { source: "manual" } }, now);
  return { id, code, result: await commit(b) };
}

export type ConvertInput = {
  name: string;
  phone: string;
  agreedPrice: number;
  fulfiller: Fulfiller;
  dueDate?: string;
  items: InquiryItem[];
};

/**
 * Turns an inquiry into an order: finds the customer by phone (or creates one), creates the order with an
 * unguessable token for the customer's order page, closes the inquiry as won, and logs all three, in one
 * batch, so it also works offline and never half-happens.
 *
 * Safe to repeat. The order's id is the inquiry's id and a new customer's id comes from the phone number, so
 * a second conversion (another phone, or a queued write sent again) names the same documents; the security
 * rules refuse to overwrite an existing order with a new one, so the repeated batch is rejected as a whole.
 * Here, an inquiry already converted on this device throws `AlreadyConvertedError` before anything is written.
 */
export async function convertToOrder(
  inquiry: Inquiry,
  input: ConvertInput,
  customers: readonly Customer[],
  orders: readonly Pick<Order, "id" | "inquiryId">[] = [],
): Promise<{ orderId: string; customerId: string; result: CommitResult }> {
  const already = existingOrderFor(inquiry, orders);
  if (already) throw new AlreadyConvertedError(already);
  const phone = normalizePhone(input.phone);
  if (!phone) throw new Error("phone");
  const now = nowIso();
  const b = batch();

  let customer = customers.find((c) => c.phone === phone);
  if (!customer) {
    customer = Customer.parse({ id: customerIdFor(phone), name: input.name.trim(), phone, createdAt: now });
    // Merge: if another phone created this customer meanwhile, its notes and consent stay.
    b.set(ref("customers", customer.id), toDoc(customer), { merge: true });
    addEvent(b, { entity: "customer", entityId: customer.id, action: "created" }, now);
  }

  const orderId = orderIdFor(inquiry.id);
  const order = Order.parse({
    id: orderId,
    token: newOrderToken(),
    inquiryId: inquiry.id,
    customerId: customer.id,
    items: input.items,
    agreedPrice: input.agreedPrice,
    stage: "awaiting_design_approval",
    payment: { status: "unpaid", amountPaid: 0 },
    fulfiller: input.fulfiller,
    delivery: { mode: "pickup" },
    printful: { state: "none" },
    dueDate: input.dueDate || undefined,
    createdAt: now,
    updatedAt: now,
  });
  b.set(ref("orders", orderId), toDoc(order));
  addEvent(b, { entity: "order", entityId: orderId, action: "created", detail: { inquiry: inquiry.code } }, now);

  // Only the fields that change, as in moveInquiry.
  const patch = inquiryStatusPatch(inquiry, "won", now);
  const won = { ...patch.set, customerId: customer.id, contact: { name: input.name.trim(), phone } };
  Inquiry.partial().parse(won);
  b.update(ref("inquiries", inquiry.id), { ...won, ...Object.fromEntries(patch.remove.map((f) => [f, deleteField()])) });
  addEvent(b, { entity: "inquiry", entityId: inquiry.id, action: "status", changes: [{ field: "status", from: inquiry.status, to: "won" }], detail: { order: orderId } }, now);

  try {
    return { orderId, customerId: customer.id, result: await commit(b) };
  } catch (e) {
    // The rules refuse a second order under the same id: someone converted it on another device first.
    if ((e as { code?: string }).code === "permission-denied" && (await orderExists(orderId))) throw new AlreadyConvertedError(orderId);
    throw e;
  }
}

async function orderExists(id: string): Promise<boolean> {
  try {
    return (await getDocFromServer(ref("orders", id))).exists();
  } catch {
    return false;
  }
}
