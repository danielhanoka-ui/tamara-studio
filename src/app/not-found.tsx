import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/site/Logo";
import { SpillView } from "@/components/site/SpillView";
import { pageRobots } from "@/features/seo/indexing";

export const metadata: Metadata = { title: "העמוד לא נמצא", robots: pageRobots({ index: false }) };

/**
 * Global 404 for addresses outside every section. Pages inside the site shell (an unknown product or
 * category) use src/app/(site)/not-found.tsx, which keeps the header and footer.
 */
export default function NotFound() {
  return (
    <>
      <header className="border-b border-line px-[var(--gutter)] py-2.5">
        <Logo />
      </header>
      <main id="main">
        <SpillView title="נשפך לנו משהו." line="העמוד הזה לא נמצא. אולי הקישור השתנה, ואולי עוד לא יצקתי אותו." action={<Button href="/shop">לכל העבודות</Button>} />
      </main>
    </>
  );
}
