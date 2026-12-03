"use client";

import { useMemo, type ReactNode } from "react";
import { Button, cx, Notice, StatusMark, WarningMark } from "@/components/ui";
import Link from "next/link";
import { useAdminData } from "../data/live";
import { formatWeekday, studioDate, formatShortDate } from "../logic/dates";
import { awaitingApproval, awaitingReply, dueThisWeek, isOverdue, slotsLeftThisMonth } from "../logic/today";
import { BellIcon, PlusIcon } from "../ui/icons";
import { PageHeader, Ready, rowList } from "../ui/layout";
import { InquiryRow, OrderRow } from "./common";

/** One count as a fact row: the label at the inline start, the number at the inline end, the whole row a link. */
function Count({ href, value, label, testId, alert }: { href: string; value: ReactNode; label: string; testId: string; alert?: boolean }) {
  return (
    <Link href={href} data-testid={testId} className="flex min-h-16 items-center justify-between gap-4 border-b border-line px-1 py-3 text-fg no-underline hover:bg-raised">
      <span className={cx("flex items-center gap-2 text-body", alert && "font-semibold")}>
        {alert ? <StatusMark shape="triangle" /> : null}
        {label}
      </span>
      <span className="font-display text-subtitle leading-none font-bold" data-testid={`${testId}-value`}>
        <bdi>{value}</bdi>
      </span>
    </Link>
  );
}

function List({ title, id, children, empty }: { title: string; id: string; children: ReactNode[]; empty: string }) {
  return (
    <section aria-labelledby={id} className="mt-10 flex flex-col gap-3">
      <h2 id={id} className="font-display text-subtitle leading-[1.25] font-semibold">
        {title}
      </h2>
      {children.length ? (
        <ul className={rowList}>
          {children.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      ) : (
        <p className="text-fg-2">{empty}</p>
      )}
    </section>
  );
}

function Today() {
  const { inquiries, orders, customers, settings } = useAdminData();
  const now = useMemo(() => new Date(), []);
  const byId = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const waiting = awaitingReply(inquiries, now);
  const approval = awaitingApproval(orders);
  const due = dueThisWeek(orders, now);
  const slots = slotsLeftThisMonth(orders, settings.monthlyCapacity, now);
  const today = studioDate(now);

  return (
    <>
      <PageHeader
        title="היום"
        sub={
          <>
            {formatWeekday(today)}, <bdi>{formatShortDate(today)}</bdi>
          </>
        }
      />

      {settings.vacation.active ? (
        <Notice tone="info" role="status" className="mb-6">
          מצב חופשה פעיל. האתר מציג את הודעת החופשה.
        </Notice>
      ) : null}

      <div className="flex flex-col border-t border-line">
        <Count href="/admin/inquiries" value={waiting.length} label="מחכות למענה" testId="count-waiting" alert={waiting.length > 0} />
        <Count href="/admin/orders?stage=awaiting_design_approval" value={approval.length} label="מחכות לאישור עיצוב" testId="count-approval" />
        <Count href="#due" value={due.length} label="יוצאות השבוע" testId="count-due" />
        <Count
          href={slots === null ? "/admin/settings#capacity" : "/admin/orders"}
          value={slots === null ? "–" : slots}
          label={slots === null ? "לקבוע קיבולת חודשית" : "מקומות פנויים החודש"}
          testId="count-slots"
        />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button href="/admin/catalog/new" size="sm" icon={<PlusIcon size={20} />}>
          מוצר חדש
        </Button>
        <Button href="/admin/inquiries/new" size="sm" variant="secondary" icon={<PlusIcon size={20} />}>
          פנייה חדשה
        </Button>
      </div>

      <section aria-labelledby="new-inquiries" className="mt-10 flex flex-col gap-3">
        <h2 id="new-inquiries" className="flex items-center gap-2 font-display text-subtitle leading-[1.25] font-semibold">
          <BellIcon size={22} />
          פניות חדשות
          {waiting.length ? (
            <span data-testid="today-badge" className="inline-flex min-w-7 items-center justify-center rounded-control bg-ink px-2 font-body text-small leading-7 font-medium text-paper">
              <bdi>{waiting.length}</bdi>
            </span>
          ) : null}
        </h2>
        {waiting.length ? (
          <ul className={rowList} data-testid="today-new-inquiries">
            {waiting.slice(0, 8).map((i) => (
              <li key={i.id}>
                <InquiryRow inquiry={i} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-fg-2">אין פניות שמחכות. פנייה חדשה מהאתר תופיע כאן מיד.</p>
        )}
        {waiting.length > 8 ? (
          <Button href="/admin/inquiries" variant="ghost" className="self-start">
            לכל הפניות
          </Button>
        ) : null}
      </section>

      <div id="due">
        <List title="יוצאות השבוע" id="due-title" empty="אין הזמנות למסירה בשבוע הקרוב.">
          {due.map((o) => (
            <div key={o.id} className={cx(isOverdue(o, now) && "border-s-[3px] border-error ps-3")}>
              {isOverdue(o, now) ? (
                <p className="flex items-center gap-1.5 pt-2 text-small font-semibold text-error">
                  <WarningMark size={14} />
                  באיחור
                </p>
              ) : null}
              <OrderRow order={o} customer={byId.get(o.customerId)} />
            </div>
          ))}
        </List>
      </div>

      <List title="מחכות לאישור עיצוב" id="approval-title" empty="אין הזמנות שמחכות לאישור עיצוב.">
        {approval.map((o) => (
          <OrderRow key={o.id} order={o} customer={byId.get(o.customerId)} showStage={false} />
        ))}
      </List>
    </>
  );
}

export function TodayScreen() {
  return (
    <Ready>
      <Today />
    </Ready>
  );
}
