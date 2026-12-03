import type { Metadata } from "next";
import { CatalogList } from "@/features/admin/screens/catalog/CatalogList";

export const metadata: Metadata = { title: "קטלוג" };

export default function Page() {
  return <CatalogList />;
}
