import type { Metadata } from "next";
import { MaterialsBoard } from "@/features/admin/screens/MaterialsBoard";

export const metadata: Metadata = { title: "לוח הגוונים" };

export default function Page() {
  return <MaterialsBoard />;
}
