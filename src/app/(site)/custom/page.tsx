import type { Metadata } from "next";
import { SiteNotice } from "@/components/ui/SiteNotice";
import { capacityNotice } from "@/components/site/notices";
import { pickReplySettings } from "@/features/inquiry/reply-time";
import { CustomRequest } from "@/features/catalog/CustomRequest";
import { getAvailableColors, getSiteSettings } from "@/features/catalog/data";
import { occasionLabel } from "@/features/catalog/requests";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: "הזמנה אישית",
  description: "מגש, תחתיות, יודאיקה או שלט בגוונים ובהקדשה שבוחרים. שלושה צעדים קצרים, והפרטים מגיעים אליי בוואטסאפ.",
  alternates: { canonical: "/custom" },
};

type Props = { searchParams: Promise<{ occasion?: string | string[] }> };

/** Reads the occasion from the link, so it renders per request; the data comes from the catalog cache. */
export default async function CustomPage({ searchParams }: Props) {
  const raw = (await searchParams).occasion;
  const occasion = occasionLabel(Array.isArray(raw) ? raw[0] : raw);
  const [colors, settings] = await Promise.all([getAvailableColors(), getSiteSettings()]);
  const capacity = capacityNotice(settings);
  return (
    <>
      {capacity ? (
        <SiteNotice tone="info" label="הזמנות אישיות החודש">
          {capacity}
        </SiteNotice>
      ) : null}
      <WorkingHead title="הזמנה אישית" lead="מספרים לי מה מחפשים, ואני חוזרת עם רעיון, מחיר וזמן הכנה. בלי התחייבות." />
      <WorkingBody>
        <CustomRequest colors={colors} reply={pickReplySettings(settings)} occasion={occasion} />
      </WorkingBody>
    </>
  );
}
