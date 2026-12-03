import type { ReactNode } from "react";
import { EnvironmentBanner } from "@/components/ui/EnvironmentBanner";
import { SiteNotice } from "@/components/ui/SiteNotice";
import { vacationNotice } from "@/components/site/notices";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { isDemoData } from "@/core/demo";
import { getSiteSettings } from "@/features/catalog/data";

/**
 * Shell for every public page. Settings (notices, footer details) are read through the catalog's
 * 60-second cache, which the admin clears on every public change (docs/06 section 6.4), so a notice Tamara
 * turns on appears without a deploy. Nothing is read at build time (src/features/catalog/data.ts): pages are
 * rendered on request. Personal pages opt out of caching with `connection()`.
 *
 * Order: the demo bar (a thin dark environment banner), the vacation notice, the sticky header (which holds the
 * phone menu, my list and WhatsApp; there is no bottom bar), the page, the colophon.
 */
export const revalidate = 60;

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const settings = await getSiteSettings();
  const vacation = vacationNotice(settings);
  return (
    <>
      {isDemoData() ? <EnvironmentBanner lead="אתר הדגמה.">המוצרים, המחירים והתמונות כאן הם דוגמה בלבד.</EnvironmentBanner> : null}
      {vacation ? <SiteNotice tone="vacation">{vacation}</SiteNotice> : null}
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} />
    </>
  );
}
