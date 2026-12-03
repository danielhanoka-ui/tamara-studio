"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Order, type Fulfiller, type OrderStage, type PaymentMethod, type PaymentStatus } from "@/core/schemas";
import { Button, FieldError, WhatsAppGlyph } from "@/components/ui";
import { useAdminData } from "../../data/live";
import { saveOrder } from "../../data/orders";
import { formatDateTime, fromLocalInput, studioDate, toLocalInput } from "../../logic/dates";
import { fulfillerLabel, orderStageLabel, orderStageOrder, paymentMethodLabel, paymentStatusLabel } from "../../logic/labels";
import { nextOrderStage, orderStageNeedsConfirm } from "../../logic/status";
import { useFeedback } from "../../ui/feedback";
import { ChoiceGroup, NumberField, Section, TextArea, TextField } from "../../ui/fields";
import { ActionBar, DraftNotice, Empty, PageHeader, Ready, rowList } from "../../ui/layout";
import { useDraft } from "../../ui/useDraft";
import { EventLog } from "../EventLog";
import { Phone, StageTag, itemsSummary, shekels } from "../common";
import { MessagePanel } from "./MessagePanel";

type Form = {
  agreedPrice?: number;
  dueDate: string;
  paymentStatus: PaymentStatus;
  method?: PaymentMethod;
  amountPaid?: number;
  paidDate: string;
  deliveryMode: "pickup" | "shipping";
  pickupAt: string;
  address: string;
  cost?: number;
  tracking: string;
  fulfiller: Fulfiller;
  printfulOrderId: string;
  printfulTrackingUrl: string;
  notes: string;
};

function formFromOrder(o: Order): Form {
  return {
    agreedPrice: o.agreedPrice,
    dueDate: o.dueDate ?? "",
    paymentStatus: o.payment.status,
    method: o.payment.method,
    amountPaid: o.payment.amountPaid,
    paidDate: o.payment.paidAt ? studioDate(o.payment.paidAt) : "",
    deliveryMode: o.delivery.mode,
    pickupAt: o.delivery.mode === "pickup" && o.delivery.at ? toLocalInput(o.delivery.at) : "",
    address: o.delivery.mode === "shipping" ? (o.delivery.address ?? "") : "",
    cost: o.delivery.mode === "shipping" ? o.delivery.cost : undefined,
    tracking: o.delivery.mode === "shipping" ? (o.delivery.tracking ?? "") : "",
    fulfiller: o.fulfiller,
    printfulOrderId: o.printful.orderId ?? "",
    printfulTrackingUrl: o.printful.trackingUrl ?? "",
    notes: o.notes ?? "",
  };
}

function orderFromForm(o: Order, f: Form): Order {
  const opt = (s: string) => (s.trim() ? s.trim() : undefined);
  return Order.parse({
    ...o,
    agreedPrice: f.agreedPrice ?? 0,
    dueDate: opt(f.dueDate),
    payment: {
      status: f.paymentStatus,
      method: f.method,
      amountPaid: f.amountPaid ?? 0,
      paidAt: f.paidDate ? fromLocalInput(`${f.paidDate}T12:00`) : undefined,
    },
    delivery:
      f.deliveryMode === "pickup"
        ? { mode: "pickup", at: f.pickupAt ? fromLocalInput(f.pickupAt) : undefined }
        : { mode: "shipping", address: opt(f.address), cost: f.cost, tracking: opt(f.tracking) },
    fulfiller: f.fulfiller,
    printful: { ...o.printful, orderId: opt(f.printfulOrderId), trackingUrl: opt(f.printfulTrackingUrl) },
    notes: opt(f.notes),
  });
}

function Detail({ id }: { id: string }) {
  const fb = useFeedback();
  const { orders, customers, inquiries, settings } = useAdminData();
  const order = orders.find((o) => o.id === id);
  const customer = order ? customers.find((c) => c.id === order.customerId) : undefined;
  const initial = useMemo(() => (order ? formFromOrder(order) : null), [order]);
  const draft = useDraft<Form>(`order:${id}`, initial);
  const [panel, setPanel] = useState<"message" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!order || !initial) return <Empty message="ההזמנה לא נמצאה." action={<Button href="/admin/orders">להזמנות</Button>} />;
  const f = draft.value ?? initial;
  const set = (patch: Partial<Form>) => draft.update((v) => ({ ...(v ?? f), ...patch }));
  const inquiry = order.inquiryId ? inquiries.find((i) => i.id === order.inquiryId) : undefined;
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const next = nextOrderStage(order.stage);

  async function setStage(stage: OrderStage) {
    if (!order || stage === order.stage) return;
    if (orderStageNeedsConfirm(order.stage, stage)) {
      const ok = await fb.confirm({
        title: stage === "cancelled" ? "לבטל את ההזמנה?" : `להחזיר לשלב ״${orderStageLabel[stage]}״?`,
        confirm: stage === "cancelled" ? "לבטל הזמנה" : "כן, לשנות",
        danger: stage === "cancelled",
      });
      if (!ok) return;
    }
    try {
      fb.saved(await saveOrder({ ...order, stage }, order, "stage"), `השלב עודכן: ${orderStageLabel[stage]}`);
    } catch (e) {
      fb.failed(e);
    }
  }

  async function save() {
    if (!order) return;
    let next: Order;
    try {
      next = orderFromForm(order, f);
    } catch {
      setError("יש שדה שלא נראה תקין. כדאי לבדוק את הקישור, הסכומים והתאריכים.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const result = await saveOrder(next, order);
      draft.clear();
      fb.saved(result, "ההזמנה נשמרה");
    } catch (e) {
      fb.failed(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title={customer?.name ?? "הזמנה"}
        back={{ href: "/admin/orders", label: "להזמנות" }}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <StageTag stage={order.stage} />
            <span>{itemsSummary(order.items)}</span>
          </span>
        }
      />
      {draft.restored && dirty ? <DraftNotice onDiscard={() => draft.discard(initial)} /> : null}

      <div className="flex flex-col gap-8">
        <Section title="שלב">
          {next ? (
            <Button variant="secondary" onClick={() => setStage(next)} data-testid="next-stage">
              לשלב הבא: {orderStageLabel[next]}
            </Button>
          ) : null}
          <ChoiceGroup legend="או לבחור שלב" columns={2} value={order.stage} onChange={setStage} options={orderStageOrder.map((s) => ({ value: s, label: orderStageLabel[s] }))} />
        </Section>

        {customer ? (
          panel === "message" ? (
            <MessagePanel order={order} customer={customer} onClose={() => setPanel(null)} />
          ) : (
            <Button variant="secondary" icon={<WhatsAppGlyph size={20} />} onClick={() => setPanel("message")} data-testid="open-message">
              הודעה מוכנה ללקוח
            </Button>
          )
        ) : null}

        <Section title="לקוח">
          {customer ? (
            <p>
              <Link href={`/admin/customers/${customer.id}`} className="font-semibold underline underline-offset-4">
                {customer.name}
              </Link>{" "}
              · <Phone e164={customer.phone} />
            </p>
          ) : (
            <p className="text-fg-2">הלקוח לא נמצא.</p>
          )}
          {inquiry ? (
            <p className="text-small text-fg-2">
              נפתחה מהפנייה{" "}
              <Link href={`/admin/inquiries/${inquiry.id}`} className="underline underline-offset-4">
                <bdi>{inquiry.code}</bdi>
              </Link>
            </p>
          ) : null}
        </Section>

        <Section title="פריטים ומחיר">
          <ul className={rowList}>
            {order.items.map((it, i) => (
              <li key={i} className="border-b border-line px-1 py-3">
                <span className="font-semibold">{it.productName}</span>
                {it.qty > 1 ? <bdi> × {it.qty}</bdi> : null}
                {Object.entries(it.choices).length ? (
                  <span className="block text-small text-fg-2">
                    {Object.entries(it.choices)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(" · ")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          <NumberField label="מחיר שסוכם" suffix="₪" value={f.agreedPrice} onValueChange={(agreedPrice) => set({ agreedPrice })} />
          <TextField label="תאריך יעד" type="date" ltr value={f.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
        </Section>

        <Section title="תשלום">
          <ChoiceGroup legend="מצב התשלום" columns={2} value={f.paymentStatus} onChange={(paymentStatus) => set({ paymentStatus })} options={(Object.keys(paymentStatusLabel) as PaymentStatus[]).map((s) => ({ value: s, label: paymentStatusLabel[s] }))} />
          <ChoiceGroup
            legend="אמצעי"
            columns={2}
            value={f.method}
            onChange={(method) => set({ method })}
            options={(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((m) => ({ value: m, label: m === "bit" || m === "paypal" ? <bdi>{paymentMethodLabel[m]}</bdi> : paymentMethodLabel[m] }))}
          />
          <NumberField label="סכום ששולם" suffix="₪" value={f.amountPaid} onValueChange={(amountPaid) => set({ amountPaid })} hint={f.agreedPrice ? `מתוך ${shekels(f.agreedPrice)}` : undefined} />
          <TextField label="תאריך התשלום" type="date" ltr value={f.paidDate} onChange={(e) => set({ paidDate: e.target.value })} />
        </Section>

        <Section title="מסירה">
          <ChoiceGroup
            legend="איך מוסרים"
            columns={2}
            value={f.deliveryMode}
            onChange={(deliveryMode) => set({ deliveryMode, cost: deliveryMode === "shipping" && f.cost === undefined && settings.shipping.cost != null ? settings.shipping.cost : f.cost })}
            options={[
              { value: "pickup", label: "איסוף בחדרה" },
              { value: "shipping", label: "משלוח" },
            ]}
          />
          {f.deliveryMode === "pickup" ? (
            <TextField label="מועד האיסוף" type="datetime-local" ltr value={f.pickupAt} onChange={(e) => set({ pickupAt: e.target.value })} hint="בתיאום עם הלקוח" />
          ) : (
            <>
              <TextArea label="כתובת למשלוח" rows={2} maxLength={200} value={f.address} onChange={(e) => set({ address: e.target.value })} />
              <NumberField label="עלות המשלוח" suffix="₪" value={f.cost} onValueChange={(cost) => set({ cost })} />
              <TextField label="מספר מעקב" ltr maxLength={80} value={f.tracking} onChange={(e) => set({ tracking: e.target.value })} autoCapitalize="characters" />
            </>
          )}
        </Section>

        <Section title="מי מבצע">
          <ChoiceGroup legend="מבצע" columns={2} value={f.fulfiller} onChange={(fulfiller) => set({ fulfiller })} options={(["tamara", "printful"] as const).map((v) => ({ value: v, label: v === "printful" ? <bdi>Printful</bdi> : fulfillerLabel[v] }))} />
          {f.fulfiller === "printful" ? (
            <>
              <p className="text-small text-fg-2">בשלב הזה ההזמנה נפתחת ידנית בלוח הבקרה של Printful, ומדביקים כאן את המזהה ואת קישור המעקב.</p>
              <TextField label="מזהה ההזמנה ב־Printful" ltr value={f.printfulOrderId} onChange={(e) => set({ printfulOrderId: e.target.value })} />
              <TextField label="קישור מעקב" type="url" ltr value={f.printfulTrackingUrl} onChange={(e) => set({ printfulTrackingUrl: e.target.value })} placeholder="https://" />
            </>
          ) : null}
        </Section>

        <Section title="הערות">
          <TextArea label="הערות פנימיות" rows={3} maxLength={2000} value={f.notes} onChange={(e) => set({ notes: e.target.value })} hint="רק לי. הלקוח לא רואה." />
        </Section>
      </div>

      {error ? (
        <div role="alert" className="mt-4">
          <FieldError>{error}</FieldError>
        </div>
      ) : null}
      <ActionBar>
        <Button className="flex-1" disabled={saving || !dirty} onClick={save} data-testid="save-order">
          {dirty ? "לשמור שינויים" : "הכל שמור"}
        </Button>
      </ActionBar>

      <p className="mt-6 text-small text-fg-2">
        נפתחה <bdi>{formatDateTime(order.createdAt)}</bdi>
      </p>
      <EventLog entity="order" entityId={order.id} />
    </>
  );
}

export function OrderDetail({ id }: { id: string }) {
  return (
    <Ready>
      <Detail id={id} />
    </Ready>
  );
}
