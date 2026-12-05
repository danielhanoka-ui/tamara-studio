import type { Metadata } from "next";
import { getSiteSettings } from "@/features/catalog/data";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";
import { isLegalDraft, legalDescription, placeholderValues } from "./placeholders";
import { Blocks, DraftNotice, Prose } from "./Prose";
import type { LegalDocument } from "./types";

/**
 * Metadata for a legal page. The description says "טיוטה" until Tamara marks the texts as approved by a lawyer
 * in the admin settings. Settings come through the catalog cache, which a settings save clears.
 */
export async function legalMetadata(doc: LegalDocument, description: string): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: doc.title,
    description: legalDescription(description, settings),
    robots: { index: false, follow: false },
  };
}

/**
 * A legal page (terms, returns, privacy, accessibility): the working head, the draft notice while the texts are
 * unapproved, and the clauses with their placeholders filled from the admin settings
 * (src/content/placeholders.ts). A placeholder whose setting is empty stays marked.
 */
export async function LegalPage({ doc }: { doc: LegalDocument }) {
  const settings = await getSiteSettings();
  return (
    <>
      <WorkingHead title={doc.title} />
      <WorkingBody className="flex flex-col gap-8">
        {isLegalDraft(settings) ? <DraftNotice /> : null}
        <Prose>
          <Blocks blocks={doc.blocks} values={placeholderValues(settings)} />
        </Prose>
      </WorkingBody>
    </>
  );
}
