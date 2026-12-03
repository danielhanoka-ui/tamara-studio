"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { defaultSettings } from "@/core/defaults";
import type { InquiryBeacon, InquiryItem } from "@/core/schemas";
import type { InquiryDetails } from "@/features/inquiry/handoff";
import { pickReplySettings, type ReplySettings } from "@/features/inquiry/reply-time";
import { AfterPanel, DesktopPanel, InAppFallbackPanel } from "@/features/inquiry/ui/panels";
import { useReplyLine } from "@/features/inquiry/useReplyLine";
import { useWhatsAppHandoff } from "@/features/inquiry/useWhatsAppHandoff";

const fallbackReply = pickReplySettings(defaultSettings);
const noopSubscribe = () => () => {};

export type AskOnWhatsAppProps = {
  /** What the visitor is asking about. Names and choices are display text; the server re-checks product ids. */
  items: InquiryItem[];
  source: InquiryBeacon["source"];
  /** `custom` and `events` only: the free-text note and target date stored with the inquiry. */
  details?: InquiryDetails;
  /** From `pickReplySettings(await getSettings())` on the server. Defaults to the studio defaults. */
  reply?: ReplySettings;
  label?: string;
  /** Hide the reassurance line, e.g. when the page shows it elsewhere. */
  hideReplyLine?: boolean;
  className?: string;
};

/** The primary call to action: "ask Tamara on WhatsApp", with the whole hand-off from docs/01 section 1.7. */
export function AskOnWhatsApp({ items, source, details, reply = fallbackReply, label = "לשאול את תמרה בוואטסאפ", hideReplyLine, className = "" }: AskOnWhatsAppProps) {
  const handoff = useWhatsAppHandoff({ items, source, details });
  const line = useReplyLine(reply);
  const { session, phase } = handoff;
  /** Marks the button once React handles its clicks (tests wait for it). */
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <Button variant="whatsapp" fullWidth onClick={handoff.start} disabled={items.length === 0} data-testid="ask-on-whatsapp" data-hydrated={hydrated ? "" : undefined}>
        {label}
      </Button>
      {hideReplyLine ? null : (
        <p className="text-center text-small text-fg-2" data-reply-kind={line.kind}>
          {line.text}
        </p>
      )}
      {session && phase === "desktop" ? <DesktopPanel session={session} onClose={handoff.dismiss} onWeb={handoff.markLeftForWeb} /> : null}
      {session && phase === "in_app_fallback" ? <InAppFallbackPanel session={session} onClose={handoff.dismiss} /> : null}
      {session && phase === "after" ? <AfterPanel session={session} onClose={handoff.dismiss} onResend={handoff.resend} /> : null}
    </div>
  );
}
