import type { Metadata } from "next";
import { ProductScreen } from "@/features/admin/screens/catalog/ProductScreen";

export const metadata: Metadata = { title: "עריכת מוצר" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductScreen id={decodeURIComponent(id)} />;
}
