import type { Metadata } from "next";
import { OrderDetail } from "@/features/admin/screens/orders/OrderDetail";

export const metadata: Metadata = { title: "הזמנה" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetail id={decodeURIComponent(id)} />;
}
