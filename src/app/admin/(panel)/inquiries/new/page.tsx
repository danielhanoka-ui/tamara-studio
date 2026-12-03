import type { Metadata } from "next";
import { NewInquiry } from "@/features/admin/screens/inquiries/NewInquiry";

export const metadata: Metadata = { title: "פנייה חדשה" };

export default function Page() {
  return <NewInquiry />;
}
