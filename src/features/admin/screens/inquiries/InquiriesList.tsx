"use client";

import { useState } from "react";
import { Button, Chip } from "@/components/ui";
import { useAdminData } from "../../data/live";
import { inquiryStatusLabel, inquiryStatusOrder } from "../../logic/labels";
import { PlusIcon } from "../../ui/icons";
import { Empty, PageHeader, Ready, rowList } from "../../ui/layout";
import { InquiryRow } from "../common";

function List() {
  const { inquiries } = useAdminData();
  const [showClosed, setShowClosed] = useState(false);
  const groups = inquiryStatusOrder
    .filter((s) => showClosed || (s !== "won" && s !== "lost"))
    .map((s) => ({ status: s, items: inquiries.filter((i) => i.status === s) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <PageHeader
        title="פניות"
        action={
          <Button href="/admin/inquiries/new" size="sm" variant="secondary" icon={<PlusIcon size={20} />}>
            מוואטסאפ
          </Button>
        }
      />
      <div className="mb-6">
        <Chip selected={showClosed} onClick={() => setShowClosed((v) => !v)}>
          להציג גם סגורות
        </Chip>
      </div>
      {groups.length === 0 ? (
        <Empty
          message="אין פניות פתוחות. כשמישהו לוחץ על וואטסאפ באתר, הפנייה מופיעה כאן."
          action={<Button href="/admin/inquiries/new">להזין פנייה מוואטסאפ</Button>}
        />
      ) : (
        groups.map((g) => (
          <section key={g.status} aria-labelledby={`group-${g.status}`} className="mb-8 flex flex-col gap-3">
            <h2 id={`group-${g.status}`} className="flex items-center gap-2 font-display text-subtitle leading-[1.25] font-semibold">
              {inquiryStatusLabel[g.status]}
              <bdi className="font-body text-body font-normal text-fg-2">({g.items.length})</bdi>
            </h2>
            <ul className={rowList}>
              {g.items.map((i) => (
                <li key={i.id}>
                  <InquiryRow inquiry={i} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

export function InquiriesList() {
  return (
    <Ready>
      <List />
    </Ready>
  );
}
