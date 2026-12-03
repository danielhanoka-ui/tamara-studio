"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Fulfiller, Inquiry, LostReason } from "@/core/schemas";
import { Button, FieldError, Notice, WhatsAppGlyph } from "@/components/ui";
import { normalizePhone } from "@/core/phone";
import { waLinkTo } from "@/core/whatsapp";
import { convertToOrder, moveInquiry } from "../../data/inquiries";
import { useAdminData } from "../../data/live";
import { formatDateTime, formatShortDate } from "../../logic/dates";
import { fulfillerLabel, inquirySourceLabel, lostReasonLabel } from "../../logic/labels";
import { AlreadyConvertedError } from "../../logic/conversion";
import { canMoveInquiry, findInquiry } from "../../logic/status";
import { useFeedback } from "../../ui/feedback";
import { ChoiceGroup, NumberField, Section, TextField } from "../../ui/fields";
import { dangerButton, DraftNotice, Empty, Fact, Facts, FormErrors, PageHeader, Ready, rowList } from "../../ui/layout";
import { useDraft } from "../../ui/useDraft";
import { EventLog } from "../EventLog";
import { InquiryStatusTag, Phone } from "../common";

type ConvertForm = { name: string; phone: string; price?: number; fulfiller: Fulfiller; dueDate: string };

function ConvertPanel({ inquiry, onCancel }: { inquiry: Inquiry; onCancel: () => void }) {
  const router = useRouter();
  const fb = useFeedback();
  const { customers, products, orders } = useAdminData();
  const printfulOnly = inquiry.items.every((i) => products.find((p) => p.id === i.productId)?.type === "printful");
  const initial = useMemo<ConvertForm>(
    () => ({ name: inquiry.contact?.name ?? "", phone: inquiry.contact?.phone ?? "", fulfiller: printfulOnly ? "printful" : "tamara", dueDate: inquiry.targetDate ?? "" }),
    [inquiry, printfulOnly],
  );
  const draft = useDraft<ConvertForm>(`convert:${inquiry.id}`, initial);
  const f = draft.value ?? initial;
  const set = (patch: Partial<ConvertForm>) => draft.update((v) => ({ ...(v ?? f), ...patch }));
  const [showErrors, setShowErrors] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const phone = normalizePhone(f.phone);
  const existing = phone ? customers.find((c) => c.phone === phone) : undefined;
  const errors = {
    name: f.name.trim() ? undefined : "צריך שם",
    phone: phone ? undefined : "מספר הטלפון לא נראה תקין",
    price: f.price !== undefined && f.price >= 0 ? undefined : "מה המחיר שסוכם? אפשר 0 ולעדכן אחר כך",
  };

  async function submit() {
    if (errors.name || errors.phone || errors.price) {
      setShowErrors(true);
      setAttempt((a) => a + 1);
      return;
    }
    setBusy(true);
    try {
      const { orderId, result } = await convertToOrder(
        inquiry,
        { name: existing?.name ?? f.name, phone: f.phone, agreedPrice: f.price!, fulfiller: f.fulfiller, dueDate: f.dueDate || undefined, items: inquiry.items },
        customers,
        orders,
      );
      draft.clear();
      fb.saved(result, "נפתחה הזמנה");
      router.push(`/admin/orders/${orderId}`);
    } catch (e) {
      if (e instanceof AlreadyConvertedError) {
        // A second conversion (another phone, or a repeated tap) changes nothing: go to the order that exists.
        draft.clear();
        fb.toast("הפנייה הזו כבר הפכה להזמנה. זו ההזמנה שנפתחה.", "info");
        router.push(`/admin/orders/${e.orderId}`);
        return;
      }
      fb.failed(e);
      setBusy(false);
    }
  }

  return (
    <Section title="הפיכה להזמנה">
      {draft.restored ? <DraftNotice onDiscard={() => draft.discard(initial)} /> : null}
      <FormErrors
        attempt={attempt}
        errors={[
          ...(errors.name ? [{ fieldId: "convert-name", message: errors.name }] : []),
          ...(errors.phone ? [{ fieldId: "convert-phone", message: errors.phone }] : []),
          ...(errors.price ? [{ fieldId: "convert-price", message: errors.price }] : []),
        ]}
      />
      <TextField id="convert-name" label="שם הלקוח" value={f.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" error={showErrors ? errors.name : undefined} />
      <TextField
        id="convert-phone"
        label="טלפון"
        type="tel"
        ltr
        inputMode="tel"
        value={f.phone}
        onChange={(e) => set({ phone: e.target.value })}
        error={showErrors ? errors.phone : undefined}
        hint={existing ? `לקוח קיים: ${existing.name}. ההזמנה תתווסף להיסטוריה שלו.` : undefined}
      />
      <NumberField id="convert-price" label="מחיר שסוכם" suffix="₪" value={f.price} onValueChange={(price) => set({ price })} error={showErrors ? errors.price : undefined} />
      <ChoiceGroup legend="מי מבצע" columns={2} value={f.fulfiller} onChange={(fulfiller) => set({ fulfiller })} options={(["tamara", "printful"] as const).map((v) => ({ value: v, label: v === "printful" ? <bdi>Printful</bdi> : fulfillerLabel[v] }))} />
      <TextField label="תאריך יעד" type="date" ltr value={f.dueDate} onChange={(e) => set({ dueDate: e.target.value })} hint="לא חובה" />
      <div className="flex gap-3">
        <Button size="sm" className="flex-1" disabled={busy} onClick={submit}>
          לפתוח הזמנה
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel}>
          ביטול
        </Button>
      </div>
    </Section>
  );
}

function LostPanel({ inquiry, onCancel }: { inquiry: Inquiry; onCancel: () => void }) {
  const fb = useFeedback();
  const [reason, setReason] = useState<LostReason | undefined>();
  const [error, setError] = useState(false);
  async function submit() {
    if (!reason) return setError(true);
    try {
      fb.saved(await moveInquiry(inquiry, "lost", reason), "הפנייה נסגרה");
      onCancel();
    } catch (e) {
      fb.failed(e);
    }
  }
  return (
    <Section title="סגירה כלא רלוונטית">
      <ChoiceGroup legend="למה?" columns={2} value={reason} onChange={(r) => (setReason(r), setError(false))} options={(Object.keys(lostReasonLabel) as LostReason[]).map((r) => ({ value: r, label: lostReasonLabel[r] }))} />
      {error ? <FieldError>צריך לבחור סיבה</FieldError> : null}
      <div className="flex gap-3">
        <Button size="sm" variant="secondary" className={`flex-1 ${dangerButton}`} onClick={submit}>
          לסגור את הפנייה
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel}>
          ביטול
        </Button>
      </div>
    </Section>
  );
}

function Detail({ id }: { id: string }) {
  const fb = useFeedback();
  const { inquiries, orders, products } = useAdminData();
  const inquiry = findInquiry(inquiries, id);
  const [panel, setPanel] = useState<"convert" | "lost" | null>(null);
  if (!inquiry) return <Empty message={<>הפנייה <bdi>{id}</bdi> לא נמצאה.</>} action={<Button href="/admin/inquiries">לכל הפניות</Button>} />;
  const order = orders.find((o) => o.inquiryId === inquiry.id);

  async function move(to: "in_talk" | "quoted") {
    try {
      fb.saved(await moveInquiry(inquiry!, to), to === "in_talk" ? "סומן: בשיחה" : "סומן: נשלחה הצעה");
    } catch (e) {
      fb.failed(e);
    }
  }

  return (
    <>
      <PageHeader
        title={
          <>
            פנייה <bdi dir="ltr">{inquiry.code}</bdi>
          </>
        }
        back={{ href: "/admin/inquiries", label: "לפניות" }}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <InquiryStatusTag status={inquiry.status} />
            <bdi>{formatDateTime(inquiry.createdAt)}</bdi>
          </span>
        }
      />

      <Section title="מה ביקשו">
        <ul className={rowList}>
          {inquiry.items.map((item, i) => {
            const product = item.productId ? products.find((p) => p.id === item.productId) : undefined;
            return (
              <li key={i} className="flex flex-col gap-2 border-b border-line px-1 py-3">
                <span className="font-semibold">
                  {item.productName}
                  {item.qty > 1 ? (
                    <>
                      {" "}
                      × <bdi>{item.qty}</bdi>
                    </>
                  ) : null}
                </span>
                {Object.entries(item.choices).length ? (
                  <dl className="flex flex-col">
                    {Object.entries(item.choices).map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[minmax(5rem,auto)_1fr] gap-x-4 py-1">
                        <dt className="text-fg-2">{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {item.simulationId ? <span className="text-small text-fg-2">כולל הדמיה</span> : null}
                {product ? (
                  <Button href={`/admin/catalog/${product.id}`} variant="ghost" size="sm" className="self-start">
                    למוצר בקטלוג
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
        <Facts>
          <Fact label="מקור">
            {inquirySourceLabel[inquiry.source]}
            {inquiry.utm?.source ? (
              <>
                {" "}
                · <bdi dir="ltr">{inquiry.utm.source}</bdi>
              </>
            ) : null}
          </Fact>
          {inquiry.device ? <Fact label="מכשיר">{inquiry.device === "mobile" ? "טלפון" : inquiry.device === "tablet" ? "טאבלט" : "מחשב"}</Fact> : null}
          {inquiry.targetDate ? (
            <Fact label="מתי צריך">
              <bdi>{formatShortDate(inquiry.targetDate)}</bdi>
            </Fact>
          ) : null}
          {inquiry.firstReplyAt ? (
            <Fact label="מענה ראשון">
              <bdi>{formatDateTime(inquiry.firstReplyAt)}</bdi>
            </Fact>
          ) : null}
          {inquiry.lostReason ? <Fact label="סיבת סגירה">{lostReasonLabel[inquiry.lostReason]}</Fact> : null}
        </Facts>
        {inquiry.note ? <p className="whitespace-pre-line border-s border-line-strong ps-3">{inquiry.note}</p> : null}
      </Section>

      {inquiry.contact ? (
        <Section title="פרטי קשר" className="mt-8">
          <p>
            {inquiry.contact.name} · <Phone e164={inquiry.contact.phone} />
          </p>
          {normalizePhone(inquiry.contact.phone) ? (
            <Button variant="secondary" icon={<WhatsAppGlyph size={20} />} href={waLinkTo(normalizePhone(inquiry.contact.phone)!, `היי ${inquiry.contact.name.split(" ")[0]}, כאן תמרה.`)}>
              לענות בוואטסאפ
            </Button>
          ) : null}
        </Section>
      ) : inquiry.status === "opened_whatsapp" ? (
        <Notice tone="info" className="mt-6">
          הלקוח לחץ על וואטסאפ באתר. ההודעה שלו מגיעה לוואטסאפ עם הקוד <bdi dir="ltr">{inquiry.code}</bdi>. אחרי שעונים שם, מסמנים כאן ״בשיחה״.
        </Notice>
      ) : null}

      {order ? (
        <div className="mt-8">
          <Button href={`/admin/orders/${order.id}`} fullWidth>
            להזמנה שנפתחה
          </Button>
        </div>
      ) : null}

      {panel === "convert" ? (
        <div className="mt-8">
          <ConvertPanel inquiry={inquiry} onCancel={() => setPanel(null)} />
        </div>
      ) : panel === "lost" ? (
        <div className="mt-8">
          <LostPanel inquiry={inquiry} onCancel={() => setPanel(null)} />
        </div>
      ) : inquiry.status !== "won" ? (
        <div className="mt-8 flex flex-col gap-3" role="group" aria-label="פעולות">
          {canMoveInquiry(inquiry.status, "in_talk") && inquiry.status !== "quoted" ? (
            <Button onClick={() => move("in_talk")}>{inquiry.status === "lost" ? "לפתוח מחדש: בשיחה" : "סימון: בשיחה"}</Button>
          ) : null}
          {canMoveInquiry(inquiry.status, "quoted") ? (
            <Button variant="secondary" onClick={() => move("quoted")}>
              סימון: נשלחה הצעה
            </Button>
          ) : null}
          {canMoveInquiry(inquiry.status, "won") ? (
            <Button variant="secondary" onClick={() => setPanel("convert")}>
              להפוך להזמנה
            </Button>
          ) : null}
          {canMoveInquiry(inquiry.status, "lost") ? (
            <Button variant="ghost" className="self-start text-error!" onClick={() => setPanel("lost")}>
              לסגור כלא רלוונטית
            </Button>
          ) : null}
        </div>
      ) : null}

      <EventLog entity="inquiry" entityId={inquiry.id} />
    </>
  );
}

export function InquiryDetail({ id }: { id: string }) {
  return (
    <Ready>
      <Detail id={id} />
    </Ready>
  );
}
