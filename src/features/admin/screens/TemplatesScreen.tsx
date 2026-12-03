"use client";

import { useRef, useState } from "react";
import type { MessageTemplate, MessageTemplateKey } from "@/core/schemas";
import { Button } from "@/components/ui";
import { defaultMessageTemplates } from "@/core/defaults";
import { useAdminData } from "../data/live";
import { saveTemplate } from "../data/settings";
import { placeholders } from "../logic/messages";
import { useFeedback } from "../ui/feedback";
import { Section, TextField, inputClass } from "../ui/fields";
import { PageHeader, Ready } from "../ui/layout";

function Editor({ template }: { template: MessageTemplate }) {
  const fb = useFeedback();
  const [t, setT] = useState(template);
  const area = useRef<HTMLTextAreaElement>(null);
  const dirty = t.title !== template.title || t.body !== template.body;
  const original = defaultMessageTemplates.find((d) => d.key === template.key);

  function insert(p: string) {
    const el = area.current;
    const token = `{${p}}`;
    const at = el?.selectionStart ?? t.body.length;
    const end = el?.selectionEnd ?? at;
    const body = `${t.body.slice(0, at)}${token}${t.body.slice(end)}`.slice(0, 1000);
    setT({ ...t, body });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + token.length, at + token.length);
    });
  }

  return (
    <Section title={template.title}>
      <TextField label="שם התבנית" value={t.title} maxLength={60} onChange={(e) => setT({ ...t, title: e.target.value })} />
      <div className="flex flex-col gap-2">
        <label htmlFor={`body-${t.key}`} className="text-small font-medium">
          הנוסח
        </label>
        <textarea id={`body-${t.key}`} ref={area} rows={5} maxLength={1000} value={t.body} onChange={(e) => setT({ ...t, body: e.target.value })} className={`${inputClass} min-h-28 leading-normal`} />
      </div>
      <div role="group" aria-label="להוסיף לנוסח" className="flex flex-wrap gap-2">
        {placeholders.map((p) => (
          <Button key={p} variant="secondary" size="sm" onClick={() => insert(p)}>
            + {p}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          size="sm"
          className="flex-1"
          disabled={!dirty || !t.title.trim()}
          onClick={async () => {
            try {
              fb.saved(await saveTemplate({ ...t, title: t.title.trim() }), "הנוסח נשמר");
            } catch (e) {
              fb.failed(e);
            }
          }}
        >
          לשמור
        </Button>
        {original && original.body !== t.body ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              if (await fb.confirm({ title: "לחזור לנוסח המקורי?", body: "מה שכתבת כאן יוחלף.", confirm: "לחזור למקור" })) setT({ ...t, body: original.body });
            }}
          >
            לנוסח המקורי
          </Button>
        ) : null}
      </div>
    </Section>
  );
}

function List() {
  const { templates } = useAdminData();
  return (
    <>
      <PageHeader
        title="הודעות מוכנות"
        back={{ href: "/admin/more", label: "עוד" }}
        sub="כשפותחים הודעה מהזמנה, הסוגריים מתמלאים לבד: שם, פריטים, מחיר, מספר מעקב ומועד איסוף."
      />
      <div className="flex flex-col gap-8">
        {(Object.keys(templates) as MessageTemplateKey[]).map((k) => (
          <Editor key={`${k}-${templates[k].body}`} template={templates[k]} />
        ))}
      </div>
    </>
  );
}

export function TemplatesScreen() {
  return (
    <Ready>
      <List />
    </Ready>
  );
}
