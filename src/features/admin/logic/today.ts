/** The four counts on the "Today" screen (docs/05 section 5.2). Pure; unit-tested. */
import type { Inquiry, Order, Settings } from "@/core/schemas";
import { addDays, studioDate, studioMonth } from "./dates";
import { isAwaitingReply, isOrderOpen } from "./status";

/** "Opened WhatsApp" clicks that nobody followed up stop counting after a week (they are closed later). */
const OPENED_WHATSAPP_DAYS = 7;

export function awaitingReply(inquiries: readonly Inquiry[], now: Date): Inquiry[] {
  const cutoff = now.getTime() - OPENED_WHATSAPP_DAYS * 86_400_000;
  return inquiries
    .filter((i) => isAwaitingReply(i.status))
    .filter((i) => i.status !== "opened_whatsapp" || new Date(i.createdAt).getTime() >= cutoff)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function awaitingApproval(orders: readonly Order[]): Order[] {
  return orders.filter((o) => o.stage === "awaiting_design_approval").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The day an order has to be ready: the promised date, else the agreed pickup time. */
export function orderDueDate(order: Pick<Order, "dueDate" | "delivery">): string | undefined {
  if (order.dueDate) return order.dueDate;
  if (order.delivery.mode === "pickup" && order.delivery.at) return studioDate(order.delivery.at);
  return undefined;
}

/** Open orders due in the next seven days, overdue ones included, soonest first. */
export function dueThisWeek(orders: readonly Order[], now: Date): Order[] {
  const last = addDays(studioDate(now), 6);
  return orders
    .filter((o) => isOrderOpen(o.stage))
    .map((o) => ({ o, due: orderDueDate(o) }))
    .filter((x): x is { o: Order; due: string } => Boolean(x.due) && x.due! <= last)
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((x) => x.o);
}

/**
 * Custom-order places left this month: the monthly capacity from settings minus the orders Tamara makes
 * herself that were opened this month (cancelled ones free their place). Null when no capacity is set.
 */
export function slotsLeftThisMonth(orders: readonly Order[], capacity: Settings["monthlyCapacity"], now: Date): number | null {
  if (capacity == null) return null;
  const month = studioMonth(now);
  const taken = orders.filter((o) => o.fulfiller === "tamara" && o.stage !== "cancelled" && studioMonth(o.createdAt) === month).length;
  return Math.max(0, capacity - taken);
}

export function isOverdue(order: Pick<Order, "dueDate" | "delivery">, now: Date): boolean {
  const due = orderDueDate(order);
  return Boolean(due && due < studioDate(now));
}
