import type { Metadata } from "next";
import { LegalPage, legalMetadata } from "@/content/LegalPage";
import { termsDoc } from "@/content/terms";

export function generateMetadata(): Promise<Metadata> {
  return legalMetadata(termsDoc, "התקנון ותנאי השימוש באתר.");
}

export default function TermsPage() {
  return <LegalPage doc={termsDoc} />;
}
