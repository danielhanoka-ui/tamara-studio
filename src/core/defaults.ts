import type { MessageTemplate, Settings } from "@/core/schemas";

const day = { from: "09:00", to: "20:00" };

export const defaultSettings: Settings = {
  replyTimeText: "בדרך כלל תוך שעתיים",
  hours: [day, day, day, day, day, { from: "09:00", to: "13:00" }, null],
  shabbatMode: false,
  vacation: { active: false },
  monthlyCapacity: null,
  notifications: { push: true, email: true, quietFrom: "21:00", quietTo: "08:00" },
  reminders: { unansweredHours: 4, approvalDays: 2, deliveryDays: 2 },
  shipping: { cost: null },
  social: {},
  business: {},
  legal: { approved: false, depositPercent: null },
};

/**
 * Opening wording from docs/05-admin-automations.md section 5.6. Tamara edits these in the admin.
 *
 * ORDER PAGE: the spec's sentences with {קישור} ("אפשר לעקוב כאן", "מציצים ומאשרים כאן", the review link) are
 * left out until the customer's order page /o/<token> exists (T401); a link to a page that does not exist yet
 * must not reach a customer. When it does, restore them from docs/05 section 5.6 together with the {קישור}
 * value in src/features/admin/logic/messages.ts.
 */
export const defaultMessageTemplates: MessageTemplate[] = [
  { key: "order_confirmed", title: "אישור הזמנה", body: "היי {שם}, איזה כיף. סיכמנו: {פריטים}, {מחיר} ₪." },
  { key: "design_approval", title: "בקשת אישור עיצוב", body: "היי {שם}, הכנתי הדמיה של {פריטים}. אשלח אותה כאן בצ׳אט, וכשמאשרים אני מתחילה לצקת." },
  { key: "ready_for_pickup", title: "מוכן לאיסוף", body: "היי {שם}, {פריטים} מוכן ומחכה לך. מתי נוח לאסוף? אני בחדרה, אשלח כתובת כשנקבע" },
  { key: "shipped", title: "נשלח", body: "היי {שם}, החבילה יצאה לדרך. מספר מעקב: {מעקב}" },
  { key: "review_request", title: "בקשת חוות דעת", body: "היי {שם}, מקווה ש{פריטים} מצא מקום יפה בבית. אשמח לתמונה ולכמה מילים." },
];
