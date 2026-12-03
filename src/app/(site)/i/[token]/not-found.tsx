import { Button } from "@/components/ui/Button";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export default function InquiryNotFound() {
  return (
    <>
      {/* The not-found view does not receive the route metadata, so it carries its own title. */}
      <title>הפנייה לא נמצאה</title>
      <WorkingHead title="לא מצאנו את הפנייה הזו" lead="אולי הקישור נקטע בדרך. אפשר לכתוב לי בוואטסאפ, ואמצא אותה לפי הקוד." />
      <WorkingBody>
        <Button href="/shop" variant="secondary">
          לקטלוג
        </Button>
      </WorkingBody>
    </>
  );
}
