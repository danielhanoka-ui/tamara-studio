import type { Metadata } from "next";
import { ProductScreen } from "@/features/admin/screens/catalog/ProductScreen";

export const metadata: Metadata = { title: "מוצר חדש" };

export default function Page() {
  return <ProductScreen id={null} />;
}
