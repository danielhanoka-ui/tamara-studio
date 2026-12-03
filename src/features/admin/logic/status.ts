/** Which status changes the admin offers, and what each one implies. Pure; unit-tested. */
import type { Inquiry, InquiryStatus, LostReason, OrderStage } from "@/core/schemas";
import { orderStageOrder } from "./labels";

const inquiryTransitions: Record<InquiryStatus, InquiryStatus[]> = {
  opened_whatsapp: ["in_talk", "quoted", "won", "lost"],
  new: ["in_talk", "quoted", "won", "lost"],
  in_talk: ["quoted", "won", "lost"],
  quoted: ["in_talk", "won", "lost"],
  // Reopening a closed inquiry: the customer came back after all.
  lost: ["in_talk"],
  // Has an order; changes happen on the order from here on.
  won: [],
};

/**
 * The inquiry an admin URL names: by document id, else by short code when exactly one inquiry has it (the
 * short code is a human reference, not unique). Case-insensitive for a code typed by hand.
 */
export function findInquiry<T extends Pick<Inquiry, "id" | "code">>(inquiries: readonly T[], idOrCode: string): T | undefined {
  const byId = inquiries.find((i) => i.id === idOrCode);
  if (byId) return byId;
  const code = idOrCode.toUpperCase();
  const matches = inquiries.filter((i) => i.code === code);
  return matches.length === 1 ? matches[0] : undefined;
}

export function canMoveInquiry(from: InquiryStatus, to: InquiryStatus): boolean {
  return inquiryTransitions[from].includes(to);
}

export function nextInquiryStatuses(from: InquiryStatus): InquiryStatus[] {
  return inquiryTransitions[from];
}

/** Waiting for Tamara's first answer. */
export function isAwaitingReply(status: InquiryStatus): boolean {
  return status === "new" || status === "opened_whatsapp";
}

export type InquiryChange = Pick<Inquiry, "status" | "updatedAt"> & Partial<Pick<Inquiry, "firstReplyAt" | "lostReason">>;

/**
 * The fields to write when moving an inquiry. The first move out of "waiting" records the first reply
 * time (for the reply-time insight), and only once; a lost reason is kept only on "lost".
 */
export function applyInquiryStatus(
  inquiry: Pick<Inquiry, "status" | "firstReplyAt">,
  to: InquiryStatus,
  now: string,
  lostReason?: LostReason,
): InquiryChange {
  if (!canMoveInquiry(inquiry.status, to)) {
    throw new Error(`inquiry cannot move from ${inquiry.status} to ${to}`);
  }
  if (to === "lost" && !lostReason) throw new Error("closing an inquiry needs a reason");
  const change: InquiryChange = { status: to, updatedAt: now };
  if (!inquiry.firstReplyAt && to !== "lost") change.firstReplyAt = now;
  if (to === "lost") change.lostReason = lostReason;
  return change;
}

const openStages: OrderStage[] = ["awaiting_design_approval", "awaiting_payment", "in_production", "ready"];

/** Still in Tamara's hands: not yet delivered, finished or cancelled. */
export function isOrderOpen(stage: OrderStage): boolean {
  return openStages.includes(stage);
}

/** The usual next step, offered as one big button. None after delivery is complete or on cancellation. */
export function nextOrderStage(stage: OrderStage): OrderStage | null {
  if (stage === "completed" || stage === "cancelled") return null;
  const i = orderStageOrder.indexOf(stage);
  const next = orderStageOrder[i + 1];
  return next && next !== "cancelled" ? next : null;
}

/** Moving back, cancelling, or reopening a closed order is allowed, but asks for confirmation first. */
export function orderStageNeedsConfirm(from: OrderStage, to: OrderStage): boolean {
  if (to === "cancelled") return true;
  if (from === "completed" || from === "cancelled") return true;
  return orderStageOrder.indexOf(to) < orderStageOrder.indexOf(from);
}
