import type { ReactNode } from "react";
import { Band } from "@/components/ui/Band";
import { Print } from "@/components/ui/Print";
import { Lead } from "@/components/ui/Typography";
import { PageTitle } from "@/content/PageHead";

/**
 * 404 and error pages (docs/01 section 1.6, T112), composed as a page head: the spec's sentence as the statement,
 * one line, one action, and one ornament: the winding pour line as a small two-layer print. Usable from the client
 * error boundary too (no server-only code).
 */
export function SpillView({ title, line, action }: { title: string; line: string; action: ReactNode }) {
  return (
    <Band ground="paper" padded={false} className="flex min-h-[60svh] items-center pt-[clamp(3rem,8vw,8rem)] pb-[clamp(4rem,10vw,10rem)]">
      <div className="mx-auto grid w-full max-w-[var(--container)] gap-x-[var(--gutter)] gap-y-12 main:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] main:items-end">
        <div className="flex min-w-0 flex-col gap-6">
          <PageTitle>{title}</PageTitle>
          <Lead>{line}</Lead>
          <div className="mt-2">{action}</div>
        </div>
        <Print label="איור: קו שפיכה של שרף" width={240} height={48} ornament="pour" className="w-[min(70%,24rem)] main:mb-6 main:w-full main:max-w-[24rem]" />
      </div>
    </Band>
  );
}
