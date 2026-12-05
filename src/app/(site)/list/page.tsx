import type { Metadata } from "next";
import { connection } from "next/server";
import { getSettings } from "@/core/data";
import { getCatalogProducts } from "@/features/catalog/data";
import { MyList } from "@/features/inquiry/list/MyList";
import { pickReplySettings } from "@/features/inquiry/reply-time";
import { pageRobots } from "@/features/seo/indexing";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: "הרשימה שלי",
  description: "הפריטים ששמרתם, במקום אחד. שולחים לתמרה בהודעה אחת.",
  // The content lives in each visitor's browser; there is nothing here for a search engine.
  robots: pageRobots({ index: false, follow: true }),
};

export default async function ListPage() {
  await connection();
  const [settings, products] = await Promise.all([getSettings(), getCatalogProducts().catch(() => null)]);
  const reply = pickReplySettings(settings);
  // Product id → current address. A saved item that is no longer on the site is shown without a link.
  const live = products ? Object.fromEntries(products.map((p) => [p.id, p.slug])) : undefined;
  return (
    <>
      <WorkingHead title="הרשימה שלי" lead="נשמרת בדפדפן הזה, בלי הרשמה." />
      <WorkingBody>
        <MyList reply={reply} live={live} />
      </WorkingBody>
    </>
  );
}
