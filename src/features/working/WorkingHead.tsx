import type { ReactNode } from "react";
import { Band } from "@/components/ui/Band";
import { Lead, Title } from "@/components/ui/Typography";

/**
 * The head of a working page (docs/02 section 2.8): a flat burgundy band with the title at the working size and one
 * line under it. No texture, no picture. The page's one `h1`. Pair it with `WorkingBody` for the paper below.
 */
export function WorkingHead({ title, lead, id }: { title: ReactNode; lead?: ReactNode; id?: string }) {
  return (
    <Band ground="burgundy" as="header" texture={false} padded={false} className="py-[clamp(2.5rem,6vw,4.5rem)]">
      <div className="mx-auto max-w-[var(--container-narrow)]">
        <Title as="h1" working id={id}>
          {title}
        </Title>
        {lead ? <Lead className="mt-3">{lead}</Lead> : null}
      </div>
    </Band>
  );
}

/** One calm column on paper under a `WorkingHead`: the narrow container, the page gutter, generous space. */
export function WorkingBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[var(--container-narrow)] px-[var(--gutter)] py-10 md:py-14 ${className}`}>{children}</div>;
}
