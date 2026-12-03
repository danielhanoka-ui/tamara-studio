/** Hebrew names for every enum the admin shows. Wording of statuses from docs/05 section 5.3. */
import type {
  Fulfiller,
  InquirySource,
  InquiryStatus,
  LostReason,
  MaterialKind,
  MessageTemplateKey,
  OrderStage,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  ProductType,
} from "@/core/schemas";

export const inquiryStatusLabel: Record<InquiryStatus, string> = {
  opened_whatsapp: "פתחו וואטסאפ",
  new: "חדשה",
  in_talk: "בשיחה",
  quoted: "נשלחה הצעה",
  won: "נסגרה כהזמנה",
  lost: "לא רלוונטית",
};

export const inquiryStatusOrder: InquiryStatus[] = ["new", "opened_whatsapp", "in_talk", "quoted", "won", "lost"];

export const lostReasonLabel: Record<LostReason, string> = {
  price: "מחיר",
  timing: "זמן",
  no_reply: "לא ענו",
  other: "אחר",
};

export const inquirySourceLabel: Record<InquirySource, string> = {
  product: "כפתור וואטסאפ בעמוד מוצר",
  sim: "מההדמיה",
  list: "מהרשימה שלי",
  custom: "טופס הזמנה אישית",
  events: "טופס אירועים",
  manual: "הוזנה ידנית",
};

export const orderStageLabel: Record<OrderStage, string> = {
  awaiting_design_approval: "מחכה לאישור עיצוב",
  awaiting_payment: "מחכה לתשלום",
  in_production: "בהכנה",
  ready: "מוכנה",
  delivered: "נמסרה",
  completed: "הושלמה",
  cancelled: "בוטלה",
};

export const orderStageOrder: OrderStage[] = [
  "awaiting_design_approval",
  "awaiting_payment",
  "in_production",
  "ready",
  "delivered",
  "completed",
  "cancelled",
];

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  unpaid: "לא שולם",
  deposit: "מקדמה",
  paid: "שולם",
  refunded: "הוחזר",
};

/** Latin brand names stay Latin; the UI wraps them in <bdi>. */
export const paymentMethodLabel: Record<PaymentMethod, string> = {
  bit: "Bit",
  transfer: "העברה בנקאית",
  cash: "מזומן",
  paypal: "PayPal",
};

export const fulfillerLabel: Record<Fulfiller, string> = {
  tamara: "אני מכינה",
  printful: "Printful",
};

export const productStatusLabel: Record<ProductStatus, string> = {
  published: "מפורסם",
  hidden: "מוסתר",
  draft: "טיוטה",
};

/** Step 1 of "הוספת מוצר" (docs/05 section 5.2). */
export const productTypeChoice: Record<ProductType, { title: string; hint: string }> = {
  handmade: { title: "אני מכינה", hint: "יציקה, גבס, עבודת יד שלי" },
  supplied: { title: "אני מספקת", hint: "פריט מוכן שאני מוכרת" },
  printful: { title: "Printful", hint: "מודפס לפי הזמנה ונשלח ישירות" },
};

export const materialKindLabel: Record<MaterialKind, string> = {
  pigment: "פיגמנטים",
  metallic: "מתכתיים",
  glitter: "נצנצים",
  leaf: "עלים",
};

export const templateKeyLabel: Record<MessageTemplateKey, string> = {
  order_confirmed: "אישור הזמנה",
  design_approval: "בקשת אישור עיצוב",
  ready_for_pickup: "מוכן לאיסוף",
  shipped: "נשלח",
  review_request: "בקשת חוות דעת",
};

export const weekdayLabel = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"] as const;
