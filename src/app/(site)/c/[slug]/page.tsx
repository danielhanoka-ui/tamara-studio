import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogPage } from "@/features/catalog/CatalogPage";
import { getCatalogCategories } from "@/features/catalog/data";
import type { SearchParams } from "@/features/catalog/filters";
import { breadcrumbJsonLd, JsonLd, pageMetadata } from "@/features/seo";
import { site } from "@/core/site";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> };

async function findCategory(slug: string) {
  return (await getCatalogCategories()).find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory((await params).slug);
  if (!category) return { title: "לא נמצא", robots: { index: false, follow: false } };
  return pageMetadata({ title: category.name, description: category.blurb || site.description, path: `/c/${category.slug}` });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();
  const crumbs = [
    { name: "דף הבית", path: "/" },
    { name: "כל העבודות", path: "/shop" },
    { name: category.name, path: `/c/${category.slug}` },
  ];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <CatalogPage category={category} basePath={`/c/${category.slug}`} searchParams={await searchParams} />
    </>
  );
}
