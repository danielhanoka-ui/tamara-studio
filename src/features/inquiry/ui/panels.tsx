"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, TextArea } from "@/components/ui/Field";
import { Subtitle } from "@/components/ui/Typography";
import { site } from "@/core/site";
import { QrCode } from "@/features/inquiry/ui/QrCode";
import { Sheet } from "@/features/inquiry/ui/Sheet";
import type { HandoffSession } from "@/features/inquiry/useWhatsAppHandoff";

/** Small presentational panels for the hand-off. Copy from docs/01 sections 1.7 and 1.8. */

async function copyText(text: string, fallbackField: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!fallbackField) return false;
    fallbackField.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}

function CopyMessage({ message }: { message: string }) {
  const fieldId = useId();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <div className="flex flex-col gap-3">
      <Field label="ההודעה" id={fieldId}>
        <TextArea readOnly value={message} rows={5} dir="auto" />
      </Field>
      <Button onClick={async () => setState((await copyText(message, document.getElementById(fieldId) as HTMLTextAreaElement | null)) ? "copied" : "failed")}>
        להעתיק את ההודעה
      </Button>
      <p role="status" className="min-h-6 text-small text-fg-2">
        {state === "copied" ? "ההודעה הועתקה. אפשר להדביק אותה בצ׳אט עם תמרה." : state === "failed" ? "לא הצלחנו להעתיק. אפשר לסמן את הטקסט ולהעתיק ידנית." : ""}
      </p>
    </div>
  );
}

function Code({ code }: { code: string }) {
  return (
    <p className="text-small text-fg-2">
      קוד הפנייה: <bdi dir="ltr" className="font-semibold text-fg">{code}</bdi>
    </p>
  );
}

export function DesktopPanel({ session, onClose, onWeb }: { session: HandoffSession; onClose: () => void; onWeb: () => void }) {
  const titleId = useId();
  return (
    <Sheet open onClose={onClose} titleId={titleId}>
      <Subtitle as="h2" id={titleId}>
        ממשיכים בטלפון
      </Subtitle>
      <p>סורקים את הקוד במצלמת הטלפון, וההודעה נפתחת בוואטסאפ מוכנה לשליחה.</p>
      <QrCode value={session.waUrl} label="קוד QR שפותח את ההודעה לתמרה בוואטסאפ בטלפון" />
      <Code code={session.code} />
      <Button href={session.webUrl} variant="secondary" target="_blank" rel="noopener noreferrer" onClick={onWeb}>
        להמשיך ב־<bdi dir="ltr">WhatsApp Web</bdi>
      </Button>
    </Sheet>
  );
}

export function InAppFallbackPanel({ session, onClose }: { session: HandoffSession; onClose: () => void }) {
  const titleId = useId();
  return (
    <Sheet open onClose={onClose} titleId={titleId}>
      <Subtitle as="h2" id={titleId}>
        וואטסאפ לא נפתח מכאן
      </Subtitle>
      <p>
        הדפדפן של האפליקציה לא תמיד מעביר לוואטסאפ. אפשר להעתיק את ההודעה ולשלוח אותה לתמרה ב־<bdi dir="ltr">{site.phoneDisplay}</bdi>, או
        לפתוח את העמוד בדפדפן הרגיל (בתפריט <bdi dir="ltr">⋯</bdi> של האפליקציה) ולנסות שוב.
      </p>
      <CopyMessage message={session.message} />
      <Button href={session.waUrl} variant="secondary">
        לנסות שוב דרך הקישור
      </Button>
      <Code code={session.code} />
    </Sheet>
  );
}

export function AfterPanel({ session, onClose, onResend }: { session: HandoffSession; onClose: () => void; onResend: () => void }) {
  const titleId = useId();
  return (
    <Sheet open onClose={onClose} titleId={titleId}>
      <Subtitle as="h2" id={titleId}>
        ההודעה מוכנה אצלך בוואטסאפ
      </Subtitle>
      <p>אם לא נשלחה, אפשר לשלוח שוב.</p>
      <Button variant="whatsapp" onClick={onResend}>
        לשלוח שוב
      </Button>
      <div>
        <h3 className="font-display text-lead font-semibold">מה קורה עכשיו</h3>
        <ol className="mt-2 list-decimal space-y-1 ps-5">
          <li>אני בודקת זמינות.</li>
          <li>חוזרת אליכם עם מחיר וזמן הכנה.</li>
          <li>מתאמים יחד תשלום ומסירה.</li>
        </ol>
      </div>
      <Code code={session.code} />
    </Sheet>
  );
}
