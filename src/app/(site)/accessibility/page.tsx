import type { Metadata } from "next";
import { accessibilityDoc } from "@/content/accessibility";
import { LegalPage, legalMetadata } from "@/content/LegalPage";

export function generateMetadata(): Promise<Metadata> {
  return legalMetadata(accessibilityDoc, "הצהרת הנגישות של האתר.");
}

export default function AccessibilityPage() {
  return <LegalPage doc={accessibilityDoc} />;
}
