import type { Metadata } from "next";
import { Notice } from "@/components/ui/Notice";
import { Blocks, Prose } from "@/content/Prose";
import { returnsDoc } from "@/content/returns";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: returnsDoc.title,
  description: "מדיניות הביטולים וההחזרות. טיוטה, ממתינה לאישור עורך דין.",
  robots: { index: false, follow: false },
};

export default function ReturnsPage() {
  return (
    <>
      <WorkingHead title={returnsDoc.title} />
      <WorkingBody className="flex flex-col gap-8">
        <Notice tone="warning" role="note" className="mx-auto w-full max-w-[65ch]">
          טיוטה. הנוסח ממתין לאישור עורך דין ואינו מחייב.
        </Notice>
        <Prose>
          <Blocks blocks={returnsDoc.blocks} />
        </Prose>
      </WorkingBody>
    </>
  );
}
