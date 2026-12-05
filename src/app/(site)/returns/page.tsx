import type { Metadata } from "next";
import { LegalPage, legalMetadata } from "@/content/LegalPage";
import { returnsDoc } from "@/content/returns";

export function generateMetadata(): Promise<Metadata> {
  return legalMetadata(returnsDoc, "מדיניות הביטולים וההחזרות.");
}

export default function ReturnsPage() {
  return <LegalPage doc={returnsDoc} />;
}
