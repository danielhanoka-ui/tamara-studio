"use client";

import { useMemo, useState } from "react";
import { Settings } from "@/core/schemas";
import { missingPlaceholders } from "@/content/placeholders";
import { Button, FieldError, Notice } from "@/components/ui";
import { useAdminData } from "../data/live";
import { saveSettings } from "../data/settings";
import { weekdayLabel } from "../logic/labels";
import { notificationDelivery } from "../notifications";
import { useFeedback } from "../ui/feedback";
import { NumberField, Section, Switch, TextArea, TextField, inputClass } from "../ui/fields";
import { ActionBar, DraftNotice, PageHeader, Ready } from "../ui/layout";
import { useDraft } from "../ui/useDraft";

function Form() {
  const fb = useFeedback();
  const { settings } = useAdminData();
  const draft = useDraft<Settings>("settings", settings);
  // Over the stored settings, so a draft kept from before a field existed (e.g. `legal`) still has every section.
  const s = useMemo<Settings>(() => ({ ...settings, ...(draft.value ?? settings) }), [draft.value, settings]);
  const set = (patch: Partial<Settings>) => draft.update((v) => ({ ...(v ?? s), ...patch }));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(settings), [s, settings]);

  async function save() {
    const parsed = Settings.safeParse(s);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path.join(".") ?? "";
      setError(
        field.startsWith("social")
          ? "קישור לרשת חברתית צריך להתחיל ב־https://"
          : field === "legal.depositPercent"
            ? "שיעור המקדמה צריך להיות בין 0 ל־100"
            : "יש שדה שלא נראה תקין",
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      fb.saved(await saveSettings(parsed.data, settings), "ההגדרות נשמרו");
      draft.clear();
    } catch (e) {
      fb.failed(e);
    } finally {
      setSaving(false);
    }
  }

  const url = (v: string) => (v.trim() ? v.trim() : undefined);
  const missing = missingPlaceholders(s);

  return (
    <>
      <PageHeader title="הגדרות" back={{ href: "/admin/more", label: "עוד" }} />
      {draft.restored && dirty ? <DraftNotice onDiscard={() => draft.discard(settings)} /> : null}
      <div className="flex flex-col gap-8">
        <Section title="זמן מענה ושעות">
          <TextField label="מה כתוב מתחת לכפתור הוואטסאפ" value={s.replyTimeText} maxLength={60} onChange={(e) => set({ replyTimeText: e.target.value })} hint="למשל: בדרך כלל תוך שעתיים" />
          <fieldset className="flex flex-col border-t border-line">
            <legend className="mb-3 text-small font-medium">שעות מענה</legend>
            {s.hours.map((h, day) => (
              <div key={day} className="flex flex-wrap items-center gap-2 border-b border-line px-1 py-2">
                <Switch
                  className="w-full"
                  label={`יום ${weekdayLabel[day]}`}
                  hint={h ? undefined : "סגור"}
                  checked={Boolean(h)}
                  onChange={(open) => set({ hours: s.hours.map((x, i) => (i === day ? (open ? { from: "09:00", to: "18:00" } : null) : x)) })}
                />
                {h ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5">
                      <span>מ־</span>
                      <input type="time" dir="ltr" value={h.from} className={`${inputClass} w-30`} onChange={(e) => set({ hours: s.hours.map((x, i) => (i === day && x ? { ...x, from: e.target.value } : x)) })} aria-label={`יום ${weekdayLabel[day]}, משעה`} />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span>עד</span>
                      <input type="time" dir="ltr" value={h.to} className={`${inputClass} w-30`} onChange={(e) => set({ hours: s.hours.map((x, i) => (i === day && x ? { ...x, to: e.target.value } : x)) })} aria-label={`יום ${weekdayLabel[day]}, עד שעה`} />
                    </label>
                  </div>
                ) : null}
              </div>
            ))}
          </fieldset>
          <Switch label="מצב שבת וחג" hint="באתר מופיע שאחזור אחרי השבת או החג, ולא נשלחות תזכורות" checked={s.shabbatMode} onChange={(shabbatMode) => set({ shabbatMode })} />
        </Section>

        <Section title="חופשה">
          <Switch label="אני בחופשה" checked={s.vacation.active} onChange={(active) => set({ vacation: { ...s.vacation, active } })} />
          {s.vacation.active ? (
            <>
              <TextField label="עד מתי" type="date" ltr value={s.vacation.until ?? ""} onChange={(e) => set({ vacation: { ...s.vacation, until: e.target.value || undefined } })} />
              <TextArea label="ההודעה באתר" maxLength={160} rows={2} value={s.vacation.message ?? ""} onChange={(e) => set({ vacation: { ...s.vacation, message: e.target.value || undefined } })} placeholder="הסטודיו בהפסקה עד 12.3. אפשר לכתוב לי, ואחזור כשאשוב" />
            </>
          ) : null}
        </Section>

        <Section title="קיבולת" id="capacity">
          <Switch
            label="להגביל הזמנות אישיות בחודש"
            hint="המספר מוצג במסך ״היום״, ובאתר כשנשארים מעט מקומות"
            checked={s.monthlyCapacity !== null}
            onChange={(on) => set({ monthlyCapacity: on ? 10 : null })}
          />
          {s.monthlyCapacity !== null ? (
            <NumberField label="כמה הזמנות בחודש" value={s.monthlyCapacity} onValueChange={(v) => set({ monthlyCapacity: v && v >= 1 ? Math.round(v) : 1 })} />
          ) : null}
        </Section>

        <Section title="התראות">
          <Notice tone="info">
            {notificationDelivery.available
              ? "התראות לטלפון ולמייל פעילות."
              : "כרגע פנייה חדשה מופיעה באפליקציה, עם מונה על לשונית ״פניות״ וברשימה במסך ״היום״. התראות לטלפון ולמייל יופעלו כשהשרת יחובר; ההגדרות כאן יישמרו עד אז."}
          </Notice>
          <Switch label="התראה לטלפון" checked={s.notifications.push} onChange={(push) => set({ notifications: { ...s.notifications, push } })} />
          <Switch label="מייל" checked={s.notifications.email} onChange={(email) => set({ notifications: { ...s.notifications, email } })} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="שקט משעה" type="time" ltr value={s.notifications.quietFrom} onChange={(e) => set({ notifications: { ...s.notifications, quietFrom: e.target.value } })} />
            <TextField label="עד שעה" type="time" ltr value={s.notifications.quietTo} onChange={(e) => set({ notifications: { ...s.notifications, quietTo: e.target.value } })} />
          </div>
        </Section>

        <Section title="תזכורות">
          <NumberField label="פנייה בלי מענה, אחרי" suffix="שעות" value={s.reminders.unansweredHours} onValueChange={(v) => set({ reminders: { ...s.reminders, unansweredHours: v && v > 0 ? v : 1 } })} />
          <NumberField label="מחכים לאישור עיצוב, אחרי" suffix="ימים" value={s.reminders.approvalDays} onValueChange={(v) => set({ reminders: { ...s.reminders, approvalDays: v && v > 0 ? v : 1 } })} />
          <NumberField label="תזכורת לפני מסירה" suffix="ימים" value={s.reminders.deliveryDays} onValueChange={(v) => set({ reminders: { ...s.reminders, deliveryDays: v && v > 0 ? v : 1 } })} />
        </Section>

        <Section title="משלוחים">
          <NumberField label="עלות משלוח" suffix="₪" value={s.shipping.cost ?? undefined} onValueChange={(cost) => set({ shipping: { ...s.shipping, cost: cost ?? null } })} hint="ריק: לא מוצג באתר" />
          <TextField label="זמן משלוח, כמו שיופיע באתר" value={s.shipping.daysText ?? ""} maxLength={60} onChange={(e) => set({ shipping: { ...s.shipping, daysText: e.target.value || undefined } })} placeholder="3–5 ימי עסקים" />
        </Section>

        <Section title="רשתות חברתיות">
          <TextField label="אינסטגרם" type="url" ltr value={s.social.instagram ?? ""} onChange={(e) => set({ social: { ...s.social, instagram: url(e.target.value) } })} placeholder="https://instagram.com/…" />
          <TextField label="טיקטוק" type="url" ltr value={s.social.tiktok ?? ""} onChange={(e) => set({ social: { ...s.social, tiktok: url(e.target.value) } })} placeholder="https://tiktok.com/@…" />
          <TextField label="ערוץ וואטסאפ" type="url" ltr value={s.social.whatsappChannel ?? ""} onChange={(e) => set({ social: { ...s.social, whatsappChannel: url(e.target.value) } })} placeholder="https://whatsapp.com/channel/…" />
        </Section>

        <Section title="פרטי העסק">
          <TextField label="שם העסק הרשום" value={s.business.legalName ?? ""} onChange={(e) => set({ business: { ...s.business, legalName: e.target.value || undefined } })} />
          <TextField label="מספר עוסק" ltr inputMode="numeric" value={s.business.taxId ?? ""} onChange={(e) => set({ business: { ...s.business, taxId: e.target.value || undefined } })} />
          <TextArea label="כתובת למשלוח דואר" rows={2} value={s.business.postalAddress ?? ""} onChange={(e) => set({ business: { ...s.business, postalAddress: e.target.value || undefined } })} />
        </Section>

        <Section title="עמודים משפטיים" id="legal">
          <NumberField
            label="שיעור מקדמה"
            suffix="%"
            value={s.legal.depositPercent ?? undefined}
            onValueChange={(v) => set({ legal: { ...s.legal, depositPercent: v ?? null } })}
            hint="מופיע בתקנון, בסעיף על הזמנה בהתאמה אישית"
          />
          <TextField label="תאריך בדיקת הנגישות" type="date" ltr value={s.legal.auditDate ?? ""} onChange={(e) => set({ legal: { ...s.legal, auditDate: e.target.value || undefined } })} />
          <TextField
            label="מי בדק את הנגישות"
            maxLength={80}
            value={s.legal.auditorName ?? ""}
            onChange={(e) => set({ legal: { ...s.legal, auditorName: e.target.value || undefined } })}
            hint="שם הבודק או החברה, כמו שיופיע בהצהרת הנגישות"
          />
          <TextField
            label="תאריך עדכון הנוסחים"
            type="date"
            ltr
            value={s.legal.updatedDate ?? ""}
            onChange={(e) => set({ legal: { ...s.legal, updatedDate: e.target.value || undefined } })}
            hint="מופיע בראש כל עמוד משפטי"
          />
          <Switch
            label="הנוסחים אושרו על ידי עורך דין"
            hint="כשמופעל, ההודעה ״טיוטה״ יורדת מהתקנון, הפרטיות, הביטולים והנגישות"
            checked={s.legal.approved}
            onChange={(approved) => set({ legal: { ...s.legal, approved } })}
          />
          <p data-testid="legal-missing" className="text-small leading-snug text-fg-2">
            {missing.length > 0
              ? `שדה שלא מולא מופיע באתר מסומן במסגרת מקווקוות, גם אחרי האישור. עוד לא מולאו: ${missing.join(", ")}.`
              : "כל השדות של העמודים המשפטיים מולאו."}
          </p>
        </Section>
      </div>
      {error ? (
        <div role="alert" className="mt-4">
          <FieldError>{error}</FieldError>
        </div>
      ) : null}
      <ActionBar>
        <Button className="flex-1" disabled={saving || !dirty} onClick={save}>
          {dirty ? "לשמור הגדרות" : "הכל שמור"}
        </Button>
      </ActionBar>
    </>
  );
}

export function SettingsScreen() {
  return (
    <Ready>
      <Form />
    </Ready>
  );
}
