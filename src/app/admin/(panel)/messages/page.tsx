import type { Metadata } from "next";
import { TemplatesScreen } from "@/features/admin/screens/TemplatesScreen";

export const metadata: Metadata = { title: "הודעות מוכנות" };

export default function Page() {
  return <TemplatesScreen />;
}
