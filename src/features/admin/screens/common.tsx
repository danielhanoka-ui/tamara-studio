"use client";

/** Small pieces shared by several admin screens. */
import type { Customer, Inquiry, InquiryStatus, Order, OrderStage, PaymentStatus } from "@/core/schemas";
import type { TagTone } from "@/components/ui";
import { Tag } from "@/components/ui";
import { formatPhoneForDisplay } from "@/core/phone";
import { formatShortDate, timeAgo } from "../logic/dates";
import { inquiryStatusLabel, orderStageLabel, paymentStatusLabel } from "../logic/labels";
import { orderDueDate } from "../logic/today";
import { RowLink } from "../ui/layout";

const inquiryTone: Record<InquiryStatus, TagTone> = {
  new: "honey",
  opened_whatsapp: "honey",
  in_talk: "sky",
  quoted: "blush",
  won: "sage",
  lost: "outline",
};

const stageTone: Record<OrderStage, TagTone> = {
  awaiting_design_approval: "honey",
  awaiting_payment: "blush",
  in_production: "sky",
  ready: "sage",
  delivered: "linen",
  completed: "outline",
  cancelled: "outline",
};

const paymentTone: Record<PaymentStatus, TagTone> = { unpaid: "outline", deposit: "blush", paid: "sage", refunded: "outline" };

export const InquiryStatusTag = ({ status }: { status: InquiryStatus }) => <Tag tone={inquiryTone[status]}>{inquiryStatusLabel[status]}</Tag>;
export const StageTag = ({ stage }: { stage: OrderStage }) => <Tag tone={stageTone[stage]}>{orderStageLabel[stage]}</Tag>;
export const PaymentTag = ({ status }: { status: PaymentStatus }) => <Tag tone={paymentTone[status]}>{paymentStatusLabel[status]}</Tag>;

export function itemsSummary(items: { productName: string; qty: number }[]): string {
  return items.map((i) => (i.qty > 1 ? `${i.productName} × ${i.qty}` : i.productName)).join(", ");
}

export const shekels = (n: number) => `₪${new Intl.NumberFormat("he-IL", { maximumFractionDigits: 0 }).format(n)}`;

export function Phone({ e164 }: { e164: string }) {
  return <bdi dir="ltr">{formatPhoneForDisplay(e164)}</bdi>;
}

export function InquiryRow({ inquiry }: { inquiry: Inquiry }) {
  return (
    <RowLink href={`/admin/inquiries/${inquiry.id}`} testId="inquiry-row">
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold">{inquiry.contact?.name ?? itemsSummary(inquiry.items)}</span>
        <InquiryStatusTag status={inquiry.status} />
      </span>
      <span className="flex items-center justify-between gap-2 text-small text-fg-2">
        <span className="line-clamp-1">{inquiry.contact ? itemsSummary(inquiry.items) : <bdi dir="ltr">{inquiry.code}</bdi>}</span>
        <span className="shrink-0">{timeAgo(inquiry.createdAt)}</span>
      </span>
    </RowLink>
  );
}

export function OrderRow({ order, customer, showStage = true }: { order: Order; customer: Customer | undefined; showStage?: boolean }) {
  const due = orderDueDate(order);
  return (
    <RowLink href={`/admin/orders/${order.id}`} testId="order-row">
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold">{customer?.name ?? "לקוח"}</span>
        {showStage ? <StageTag stage={order.stage} /> : <PaymentTag status={order.payment.status} />}
      </span>
      <span className="line-clamp-1 text-small text-fg-2">{itemsSummary(order.items)}</span>
      <span className="flex items-center justify-between gap-2 text-small">
        <bdi dir="ltr" className="font-display">{shekels(order.agreedPrice)}</bdi>
        {due ? (
          <span className="text-fg-2">
            עד <bdi>{formatShortDate(due)}</bdi>
          </span>
        ) : null}
      </span>
    </RowLink>
  );
}
