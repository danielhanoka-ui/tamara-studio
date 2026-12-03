"use client";

import { useMemo, useState } from "react";
import { Button, WhatsAppGlyph } from "@/components/ui";
import { phoneSearchKey } from "@/core/phone";
import { waLinkTo } from "@/core/whatsapp";
import { useAdminData } from "../data/live";
import { saveCustomer } from "../data/orders";
import { useFeedback } from "../ui/feedback";
import { Section, TextArea, inputClass } from "../ui/fields";
import { SearchIcon } from "../ui/icons";
import { Empty, PageHeader, Ready, RowLink, rowList } from "../ui/layout";
import { OrderRow, Phone, shekels } from "./common";

function List() {
  const { customers, orders } = useAdminData();
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    if (!text) return customers;
    const digits = phoneSearchKey(text);
    return customers.filter((c) => c.name.toLowerCase().includes(text) || (digits.length >= 3 && phoneSearchKey(c.phone).includes(digits)));
  }, [customers, q]);

  return (
    <>
      <PageHeader title="לקוחות" back={{ href: "/admin/more", label: "עוד" }} />
      <div className="relative mb-6">
        <label htmlFor="customer-search" className="mb-2 block text-small font-medium">
          חיפוש לפי שם או טלפון
        </label>
        <SearchIcon size={20} className="pointer-events-none absolute bottom-3.5 start-3 text-fg-2" />
        <input id="customer-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} ps-10`} autoComplete="off" />
      </div>
      {shown.length === 0 ? (
        <Empty message={customers.length ? "לא מצאתי לקוח כזה." : "עוד אין לקוחות. לקוח נוסף כשפנייה הופכת להזמנה."} />
      ) : (
        <ul className={rowList}>
          {shown.map((c) => {
            const n = orders.filter((o) => o.customerId === c.id).length;
            return (
              <li key={c.id}>
                <RowLink href={`/admin/customers/${c.id}`} testId="customer-row">
                  <span className="font-semibold">{c.name}</span>
                  <span className="flex justify-between text-small text-fg-2">
                    <Phone e164={c.phone} />
                    <span>{n === 1 ? "הזמנה אחת" : `${n} הזמנות`}</span>
                  </span>
                </RowLink>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Detail({ id }: { id: string }) {
  const fb = useFeedback();
  const { customers, orders } = useAdminData();
  const customer = customers.find((c) => c.id === id);
  const [notes, setNotes] = useState<string | null>(null);
  if (!customer) return <Empty message="הלקוח לא נמצא." action={<Button href="/admin/customers">ללקוחות</Button>} />;
  const history = orders.filter((o) => o.customerId === id);
  const total = history.filter((o) => o.stage !== "cancelled").reduce((s, o) => s + o.agreedPrice, 0);
  const value = notes ?? customer.notes ?? "";

  return (
    <>
      <PageHeader title={customer.name} back={{ href: "/admin/customers", label: "ללקוחות" }} sub={<Phone e164={customer.phone} />} />
      <Button variant="secondary" icon={<WhatsAppGlyph size={20} />} href={waLinkTo(customer.phone, `היי ${customer.name.split(" ")[0]}, כאן תמרה.`)} target="_blank" rel="noopener" fullWidth>
        לפתוח שיחה
      </Button>
      <Section title="הערות" className="mt-8">
        <TextArea label="מה כדאי לזכור" value={value} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        {notes !== null && notes !== (customer.notes ?? "") ? (
          <Button
            size="sm"
            onClick={async () => {
              try {
                fb.saved(await saveCustomer({ ...customer, notes: notes.trim() || undefined }, customer), "ההערה נשמרה");
                setNotes(null);
              } catch (e) {
                fb.failed(e);
              }
            }}
          >
            לשמור הערה
          </Button>
        ) : null}
      </Section>
      <section aria-labelledby="history" className="mt-10 flex flex-col gap-3">
        <h2 id="history" className="font-display text-subtitle leading-[1.25] font-semibold">
          הזמנות <bdi className="font-body text-body font-normal text-fg-2">({history.length}, {shekels(total)})</bdi>
        </h2>
        {history.length ? (
          <ul className={rowList}>
            {history.map((o) => (
              <li key={o.id}>
                <OrderRow order={o} customer={customer} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-fg-2">עוד אין הזמנות.</p>
        )}
      </section>
    </>
  );
}

export function CustomersList() {
  return (
    <Ready>
      <List />
    </Ready>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  return (
    <Ready>
      <Detail id={id} />
    </Ready>
  );
}
