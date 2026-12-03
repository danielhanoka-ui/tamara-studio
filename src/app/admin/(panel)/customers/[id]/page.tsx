import type { Metadata } from "next";
import { CustomerDetail } from "@/features/admin/screens/Customers";

export const metadata: Metadata = { title: "לקוח" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerDetail id={decodeURIComponent(id)} />;
}
