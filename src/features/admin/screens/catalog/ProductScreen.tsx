"use client";

import { Button } from "@/components/ui";
import { useAdminData } from "../../data/live";
import { Empty, Ready } from "../../ui/layout";
import { ProductEditor } from "./ProductEditor";

function Edit({ id }: { id: string }) {
  const { products } = useAdminData();
  const product = products.find((p) => p.id === id);
  if (!product) return <Empty message="המוצר הזה לא נמצא." action={<Button href="/admin/catalog">לקטלוג</Button>} />;
  return <ProductEditor key={product.id} product={product} />;
}

export function ProductScreen({ id }: { id: string | null }) {
  return <Ready>{id ? <Edit id={id} /> : <ProductEditor product={null} />}</Ready>;
}
