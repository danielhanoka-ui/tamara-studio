import type { Metadata } from "next";
import { Notice } from "@/components/ui/Notice";
import { Blocks, Prose } from "@/content/Prose";
import { termsDoc } from "@/content/terms";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: termsDoc.title,
  description: "התקנון ותנאי השימוש באתר. טיוטה, ממתינה לאישור עורך דין.",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <>
      <WorkingHead title={termsDoc.title} />
      <WorkingBody className="flex flex-col gap-8">
        <Notice tone="warning" role="note" className="mx-auto w-full max-w-[65ch]">
          טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.
        </Notice>
        <Prose>
          <Blocks blocks={termsDoc.blocks} />
        </Prose>
      </WorkingBody>
    </>
  );
}
