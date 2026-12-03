import type { Metadata } from "next";
import { CustomersList } from "@/features/admin/screens/Customers";

export const metadata: Metadata = { title: "לקוחות" };

export default function Page() {
  return <CustomersList />;
}
