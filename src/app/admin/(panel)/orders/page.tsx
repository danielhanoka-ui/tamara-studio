import type { Metadata } from "next";
import { OrderStage } from "@/core/schemas";
import { OrdersBoard } from "@/features/admin/screens/orders/OrdersBoard";

export const metadata: Metadata = { title: "הזמנות" };

export default async function Page({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  const parsed = OrderStage.safeParse(stage);
  return <OrdersBoard stage={parsed.success ? parsed.data : "open"} />;
}
