"use client";

import { useMemo, useState } from "react";
import type { ReplySettings } from "@/features/inquiry/reply-time";
import { AskOnWhatsApp } from "@/features/inquiry/AskOnWhatsApp";
import { DateInput, NoteInput, NumberInput, PillRadios, todayIso } from "./fields";
import { clampQty, eventRequestItem, eventTypes } from "./requests";

/** The short events form (docs/01 section 1.6): event type, quantity, date, budget per item. */
export function EventsRequest({ reply }: { reply: ReplySettings }) {
  const [eventType, setEventType] = useState("");
  const [qty, setQty] = useState("");
  const [date, setDate] = useState("");
  const [budget, setBudget] = useState("");
  const [note, setNote] = useState("");

  const ready = eventType !== "" && clampQty(qty, 0) > 0;
  const item = useMemo(() => eventRequestItem({ eventType, qty: clampQty(qty), date, budget, note }), [eventType, qty, date, budget, note]);
  const items = useMemo(() => (ready ? [item] : []), [ready, item]);
  const details = useMemo(() => ({ note, targetDate: date }), [note, date]);

  return (
    <form className="flex flex-col gap-10" onSubmit={(e) => e.preventDefault()} aria-label="פרטי האירוע">
      <PillRadios legend="סוג האירוע" name="event-type" options={eventTypes} value={eventType} onChange={setEventType} />
      <NumberInput label="כמה פריטים?" value={qty} onChange={setQty} required hint="מספר משוער מספיק" />
      <DateInput label="תאריך האירוע" value={date} onChange={setDate} min={todayIso()} />
      <NumberInput label="תקציב לפריט" value={budget} onChange={setBudget} prefix="₪" max={100000} hint="בערך, כדי שאציע את מה שמתאים" />
      <NoteInput label="עוד משהו" value={note} onChange={setNote} placeholder="למשל: שם הזוג על כל פריט" />
      <div className="flex flex-col gap-3 border-t border-line pt-8">
        {!ready ? (
          <p className="text-small text-fg-2" id="events-missing">
            כדי לשלוח, בוחרים סוג אירוע וכותבים כמות.
          </p>
        ) : null}
        <AskOnWhatsApp source="events" items={items} details={details} reply={reply} label="לשלוח לתמרה בוואטסאפ" />
      </div>
    </form>
  );
}
