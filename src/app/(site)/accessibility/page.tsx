import type { Metadata } from "next";
import { Notice } from "@/components/ui/Notice";
import { Blocks, Prose } from "@/content/Prose";
import { accessibilityDoc } from "@/content/accessibility";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: accessibilityDoc.title,
  description: "הצהרת הנגישות של האתר. טיוטה, ממתינה לאישור עורך דין.",
  robots: { index: false, follow: false },
};

export default function AccessibilityPage() {
  return (
    <>
      <WorkingHead title={accessibilityDoc.title} />
      <WorkingBody className="flex flex-col gap-8">
        <Notice tone="warning" role="note" className="mx-auto w-full max-w-[65ch]">
          טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.
        </Notice>
        <Prose>
          <Blocks blocks={accessibilityDoc.blocks} />
        </Prose>
      </WorkingBody>
    </>
  );
}
