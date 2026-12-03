/**
 * Ids and partial writes that make inquiry changes safe to repeat: from two phones, or when a write queued
 * offline is sent again. Pure; unit-tested.
 */
import type { Inquiry, InquiryStatus, LostReason, Order } from "@/core/schemas";
import { applyInquiryStatus } from "./status";

/** The order made from an inquiry has the inquiry's document id, so converting twice names the same order. */
export function orderIdFor(inquiryId: string): string {
  return inquiryId;
}

/** A customer created from a phone number: `tel-` and the E.164 digits, so the same number is always one customer. */
export function customerIdFor(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) throw new Error("phone");
  return `tel-${digits}`;
}

export class AlreadyConvertedError extends Error {
  constructor(readonly orderId: string) {
    super("already converted");
  }
}

/** The order this inquiry already became, if any (its status, or an order that points back at it). */
export function existingOrderFor(inquiry: Pick<Inquiry, "id" | "status">, orders: readonly Pick<Order, "id" | "inquiryId">[]): string | null {
  const linked = orders.find((o) => o.inquiryId === inquiry.id || o.id === orderIdFor(inquiry.id));
  if (linked) return linked.id;
  return inquiry.status === "won" ? orderIdFor(inquiry.id) : null;
}

/**
 * The fields a status move writes, and those it removes. Only these are sent (an update, not a whole
 * document), so a move never puts back what another device changed in the meantime.
 */
export function inquiryStatusPatch(
  inquiry: Pick<Inquiry, "status" | "firstReplyAt" | "lostReason">,
  to: InquiryStatus,
  now: string,
  lostReason?: LostReason,
): { set: Partial<Pick<Inquiry, "status" | "updatedAt" | "firstReplyAt" | "lostReason">>; remove: Array<"lostReason"> } {
  const change = applyInquiryStatus(inquiry, to, now, lostReason);
  return { set: { ...change }, remove: to !== "lost" && inquiry.lostReason !== undefined ? ["lostReason"] : [] };
}
