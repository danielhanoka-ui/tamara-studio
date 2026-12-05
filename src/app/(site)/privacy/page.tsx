import type { Metadata } from "next";
import { LegalPage, legalMetadata } from "@/content/LegalPage";
import { privacyDoc } from "@/content/privacy";

export function generateMetadata(): Promise<Metadata> {
  return legalMetadata(privacyDoc, "מדיניות הפרטיות של האתר.");
}

export default function PrivacyPage() {
  return <LegalPage doc={privacyDoc} />;
}
