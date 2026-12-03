import { Button } from "@/components/ui/Button";
import { getSessionUser } from "@/core/auth/server";

/**
 * OWNER SLOT (docs/01 section 1.6, "עמוד פנייה משותף"): for a signed-in owner or support user (a verified
 * session cookie of an allowlisted account), a link to the same inquiry in /admin, by its document id (the
 * admin opens inquiries by id; the short code is not unique). Everyone else gets nothing.
 * The output differs per viewer, so the page that renders it must stay `no-store` (it is: `connection()`).
 */
export async function OwnerActionsSlot({ inquiryId }: { inquiryId: string }) {
  const user = await getSessionUser();
  if (!user) return null;
  return (
    <Button href={`/admin/inquiries/${inquiryId}`} variant="ghost" data-testid="owner-actions" className="self-start">
      לפתוח באזור הניהול
    </Button>
  );
}
