"use client";

import { useState } from "react";
import type { ProductStatus } from "@/core/schemas";
import { Button, FilterChips, Tag, type TagTone } from "@/components/ui";
import { formatPrice } from "@/core/format";
import { useAdminData } from "../../data/live";
import { productStatusLabel } from "../../logic/labels";
import { PlusIcon } from "../../ui/icons";
import { Empty, PageHeader, Ready, RowLink, rowList } from "../../ui/layout";
import { PhotoThumb } from "../../ui/Photo";

const tone: Record<ProductStatus, TagTone> = { published: "sage", hidden: "outline", draft: "honey" };

export function StatusBadge({ status }: { status: ProductStatus }) {
  return <Tag tone={tone[status]}>{productStatusLabel[status]}</Tag>;
}

function List() {
  const { products } = useAdminData();
  const [filter, setFilter] = useState<string[]>([]);
  const status = filter[0] as ProductStatus | undefined;
  const shown = status ? products.filter((p) => p.status === status) : products;
  const count = (s: ProductStatus) => products.filter((p) => p.status === s).length;

  return (
    <>
      <PageHeader
        title="קטלוג"
        action={
          <Button href="/admin/catalog/new" size="sm" variant="secondary" icon={<PlusIcon size={20} />}>
            מוצר חדש
          </Button>
        }
      />
      <FilterChips
        label="סינון לפי מצב"
        multiple={false}
        bleed
        value={filter}
        onValueChange={setFilter}
        options={(["published", "hidden", "draft"] as const).map((s) => ({ value: s, label: productStatusLabel[s], count: count(s) }))}
      />
      {shown.length === 0 ? (
        <Empty
          message={status ? `אין מוצרים במצב ״${productStatusLabel[status]}״.` : "עוד אין מוצרים. מתחילים מצילום של הפריט."}
          action={
            <Button href="/admin/catalog/new" icon={<PlusIcon size={20} />}>
              להוסיף מוצר
            </Button>
          }
        />
      ) : (
        <ul className={`${rowList} mt-6`} data-testid="catalog-list">
          {shown.map((p) => (
            <li key={p.id}>
              <RowLink href={`/admin/catalog/${p.id}`} className="flex-row items-center gap-3" testId="product-row">
                <PhotoThumb path={p.images[0]?.path} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="line-clamp-2 font-semibold leading-snug">{p.name}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-2">
                    <bdi dir="ltr">{formatPrice(p.price)}</bdi>
                    <StatusBadge status={p.status} />
                  </span>
                </span>
              </RowLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function CatalogList() {
  return (
    <Ready>
      <List />
    </Ready>
  );
}
