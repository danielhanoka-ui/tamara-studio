import type { Metadata } from "next";
import { InquiryDetail } from "@/features/admin/screens/inquiries/InquiryDetail";

export const metadata: Metadata = { title: "פנייה" };

/**
 * Opened by document id, e.g. /admin/inquiries/TM-7K3Q-8C2XQ9HJ3MRT6WVPZB: the admin lists and the owner link on
 * the public shared page both use it. A bare short code (/admin/inquiries/TM-7K3Q, typed by hand) still finds the
 * inquiry when the code is unambiguous.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InquiryDetail id={decodeURIComponent(id)} />;
}
