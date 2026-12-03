"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ColorDropGroup } from "@/components/ui/ColorDropGroup";
import { cx } from "@/components/ui/cx";
import { DedicationField } from "@/components/ui/DedicationField";
import { FieldError } from "@/components/ui/Field";
import { CheckIcon } from "@/components/ui/icons";
import { Note } from "@/components/ui/Notice";
import type { Material } from "@/core/schemas";
import { AskOnWhatsApp } from "@/features/inquiry/AskOnWhatsApp";
import type { ReplySettings } from "@/features/inquiry/reply-time";
import { DateInput, NoteInput, NumberInput, todayIso } from "./fields";
import { clampQty, customKinds, customRequestItem, displayDate } from "./requests";

type Step = 1 | 2 | 3;

/**
 * /custom as three short screens instead of one long form (docs/01 section 1.6): what are you looking for
 * (chosen from pictures) → details → summary and send on WhatsApp. Nothing is sent before the last tap.
 */
export function CustomRequest({ colors, reply, occasion }: { colors: Material[]; reply: ReplySettings; occasion?: string }) {
  const [step, setStep] = useState<Step>(1);
  const [kind, setKind] = useState("");
  const [kindError, setKindError] = useState(false);
  const [qty, setQty] = useState("1");
  const [color, setColor] = useState<string | null>(null);
  const [dedication, setDedication] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [note, setNote] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef<Step>(1);

  useEffect(() => {
    // Move focus to the new screen's title, so keyboard and screen-reader users land on it.
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus();
  }, [step]);

  const colorName = colors.find((m) => m.id === color)?.name;
  const item = useMemo(
    () => customRequestItem({ kind, occasion, qty: clampQty(qty), color: colorName, dedication, targetDate, note }),
    [kind, occasion, qty, colorName, dedication, targetDate, note],
  );
  const items = useMemo(() => [item], [item]);
  const details = useMemo(() => ({ note, targetDate }), [note, targetDate]);

  function next() {
    if (step === 1 && !kind) {
      setKindError(true);
      return;
    }
    setStep((s) => (s < 3 ? ((s + 1) as Step) : s));
  }
  const back = () => setStep((s) => (s > 1 ? ((s - 1) as Step) : s));

  const titles: Record<Step, string> = { 1: "מה מחפשים?", 2: "כמה פרטים", 3: "הכל מוכן לשליחה" };

  return (
    <div className="flex flex-col gap-10">
      <div>
        <p className="text-small font-semibold text-fg-2">
          שלב <bdi>{step}</bdi> מתוך <bdi>3</bdi>
        </p>
        {/* A small print run of the three steps: done is filled, the current one has a heavy outline, the rest are thin. */}
        <ol aria-hidden="true" className="mt-3 flex gap-2">
          {[1, 2, 3].map((n) => (
            <li
              key={n}
              className={cx(
                "flex h-11 w-9 items-center justify-center font-display text-lead font-extrabold",
                n < step ? "border border-fg bg-fg text-band" : n === step ? "border-[2.5px] border-action text-fg" : "border border-line-strong text-fg-2",
              )}
            >
              {n}
            </li>
          ))}
        </ol>
        <h2 ref={heading} tabIndex={-1} className="mt-8 font-display text-subtitle leading-[1.25] font-bold text-balance text-fg focus:outline-none focus-visible:outline-none">
          {titles[step]}
        </h2>
        {occasion && step === 1 ? <p className="mt-2 text-fg-2">מתנה ל{occasion}. מה הכי מתאים?</p> : null}
      </div>

      {step === 1 ? (
        <fieldset aria-describedby={kindError ? "kind-error" : undefined}>
          <legend className="sr-only">סוג הפריט</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-6">
            {customKinds.map((k) => (
              <label key={k.key} className="relative block cursor-pointer">
                <input
                  type="radio"
                  name="kind"
                  value={k.label}
                  checked={kind === k.label}
                  onChange={() => {
                    setKind(k.label);
                    setKindError(false);
                  }}
                  className="peer sr-only"
                />
                <span className="relative block aspect-[4/5] overflow-hidden border border-line bg-line peer-checked:outline-[3px] peer-checked:outline-offset-2 peer-checked:outline-fg peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-3 peer-focus-visible:outline-focus">
                  <Image src={k.image} alt="" fill sizes="(min-width: 768px) 30vw, 45vw" className="object-cover" />
                </span>
                <span className="absolute top-2 end-2 hidden size-8 items-center justify-center bg-fg text-band peer-checked:flex">
                  <CheckIcon size={18} />
                </span>
                <span className="mt-2 block text-body font-semibold">{k.label}</span>
              </label>
            ))}
          </div>
          {kindError ? (
            <FieldError id="kind-error" className="mt-4">
              צריך לבחור מה מחפשים, אפשר גם ״משהו אחר״
            </FieldError>
          ) : null}
        </fieldset>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-8">
          <NumberInput label="כמות" value={qty} onChange={setQty} required />
          {colors.length ? <ColorDropGroup label="גוון" materials={colors} value={color} onValueChange={(id) => setColor(id)} /> : null}
          <DedicationField label="הקדשה או שם" value={dedication} onValueChange={setDedication} maxLength={40} />
          <DateInput label="עד מתי צריך?" value={targetDate} onChange={setTargetDate} min={todayIso()} hint="אם יש תאריך, אבדוק שאפשר להספיק" />
          <NoteInput label="עוד משהו שחשוב לדעת" value={note} onChange={setNote} placeholder="מידה, סגנון, למי זה מיועד" />
          <Note>יש תמונת השראה? אפשר לשלוח לי אותה בוואטסאפ, מיד אחרי שההודעה נפתחת.</Note>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="flex flex-col gap-6">
          <dl className="border border-line-strong border-t-[3px] border-t-fg bg-raised px-5 py-1" data-testid="custom-summary">
            <SummaryRow label="מה" value={<span className="font-semibold">{kind}</span>} />
            {occasion ? <SummaryRow label="אירוע" value={occasion} /> : null}
            <SummaryRow
              label="כמות"
              value={
                <bdi>{clampQty(qty)}</bdi>
              }
            />
            {colorName ? <SummaryRow label="גוון" value={colorName} /> : null}
            {dedication.trim() ? <SummaryRow label="הקדשה" value={dedication} /> : null}
            {targetDate ? <SummaryRow label="עד" value={<bdi>{displayDate(targetDate)}</bdi>} /> : null}
            {note.trim() ? <SummaryRow label="הערה" value={<span className="whitespace-pre-line">{note}</span>} /> : null}
          </dl>
          <p className="text-fg-2">ההודעה נפתחת אצלכם בוואטסאפ, ושולחים אותה בעצמכם. בלי שם ובלי טלפון באתר.</p>
          <AskOnWhatsApp source="custom" items={items} details={details} reply={reply} label="לשלוח לתמרה בוואטסאפ" />
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3 border-t border-line pt-6">
        {step > 1 ? (
          <Button variant="secondary" size="sm" onClick={back}>
            חזרה
          </Button>
        ) : (
          <span />
        )}
        {step < 3 ? <Button onClick={next}>{step === 1 ? "להמשיך לפרטים" : "לסיכום"}</Button> : null}
      </div>
    </div>
  );
}

/** One row of the summary slip: the label at the inline start, the value at the inline end, a hairline between rows. */
function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-5 border-b border-line py-3 last:border-b-0">
      <dt className="text-fg-2">{label}</dt>
      <dd className="min-w-0 text-end">{value}</dd>
    </div>
  );
}
