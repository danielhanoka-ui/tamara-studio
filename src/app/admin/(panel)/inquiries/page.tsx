import type { Metadata } from "next";
import { InquiriesList } from "@/features/admin/screens/inquiries/InquiriesList";

export const metadata: Metadata = { title: "פניות" };

export default function Page() {
  return <InquiriesList />;
}
