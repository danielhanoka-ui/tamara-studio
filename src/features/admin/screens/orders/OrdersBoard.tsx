"use client";

import { useMemo } from "react";
import type { OrderStage } from "@/core/schemas";
import { Button, Chip } from "@/components/ui";
import { useAdminData } from "../../data/live";
import { orderStageLabel, orderStageOrder } from "../../logic/labels";
import { isOrderOpen } from "../../logic/status";
import { Empty, PageHeader, Ready, rowList } from "../../ui/layout";
import { OrderRow } from "../common";

/** On a phone the board is one column at a time: a row of stage chips with counts, and that stage's orders. */
function Board({ stage }: { stage: OrderStage | "open" }) {
  const { orders, customers } = useAdminData();
  const byId = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const count = (s: OrderStage) => orders.filter((o) => o.stage === s).length;
  const shown = orders.filter((o) => (stage === "open" ? isOrderOpen(o.stage) : o.stage === stage));
  const groups = stage === "open" ? orderStageOrder.filter(isOrderOpen).map((s) => ({ s, list: shown.filter((o) => o.stage === s) })).filter((g) => g.list.length) : [{ s: stage, list: shown }];

  return (
    <>
      <PageHeader title="הזמנות" />
      <nav aria-label="שלבים" className="ui-scroll-row -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip href="/admin/orders" selected={stage === "open"} count={orders.filter((o) => isOrderOpen(o.stage)).length}>
          פתוחות
        </Chip>
        {orderStageOrder.map((s) => (
          <Chip key={s} href={`/admin/orders?stage=${s}`} selected={stage === s} count={count(s)}>
            {orderStageLabel[s]}
          </Chip>
        ))}
      </nav>
      {shown.length === 0 ? (
        <Empty message={orders.length ? "אין הזמנות בשלב הזה." : "עוד אין הזמנות. הזמנה נפתחת מתוך פנייה, בכפתור ״להפוך להזמנה״."} action={<Button href="/admin/inquiries">לפניות</Button>} />
      ) : (
        groups.map((g) => (
          <section key={g.s} aria-labelledby={`stage-${g.s}`} className="mb-8 flex flex-col gap-3">
            <h2 id={`stage-${g.s}`} className="font-display text-subtitle leading-[1.25] font-semibold">
              {orderStageLabel[g.s]} <bdi className="font-body text-body font-normal text-fg-2">({g.list.length})</bdi>
            </h2>
            <ul className={rowList}>
              {g.list.map((o) => (
                <li key={o.id}>
                  <OrderRow order={o} customer={byId.get(o.customerId)} showStage={false} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

export function OrdersBoard({ stage }: { stage: OrderStage | "open" }) {
  return (
    <Ready>
      <Board stage={stage} />
    </Ready>
  );
}
