import type { Metadata } from "next";
import { CategoriesScreen } from "@/features/admin/screens/CategoriesScreen";

export const metadata: Metadata = { title: "קטגוריות" };

type Props = { searchParams: Promise<{ new?: string; product?: string }> };

/** `?new=1` opens the form for a new category; `?product=<id>` (from the product editor) links back to that product. */
export default async function Page({ searchParams }: Props) {
  const { new: startNew, product } = await searchParams;
  const backToProduct = typeof product === "string" && /^(?:new|[A-Za-z0-9_-]{1,128})$/.test(product) ? product : undefined;
  return <CategoriesScreen startNew={startNew === "1"} backToProduct={backToProduct} />;
}
