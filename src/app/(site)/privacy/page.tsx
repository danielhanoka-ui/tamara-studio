import type { Metadata } from "next";
import { Notice } from "@/components/ui/Notice";
import { Blocks, Prose } from "@/content/Prose";
import { privacyDoc } from "@/content/privacy";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: privacyDoc.title,
  description: "מדיניות הפרטיות של האתר. טיוטה, ממתינה לאישור עורך דין.",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <>
      <WorkingHead title={privacyDoc.title} />
      <WorkingBody className="flex flex-col gap-8">
        <Notice tone="warning" role="note" className="mx-auto w-full max-w-[65ch]">
          טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.
        </Notice>
        <Prose>
          <Blocks blocks={privacyDoc.blocks} />
        </Prose>
      </WorkingBody>
    </>
  );
}
