/**
 * Data contracts for every Firestore collection. Source: docs/06-architecture-gcp.md section 6.5.
 * All reads and writes go through these schemas; types are derived from them, never written by hand.
 */
import { z } from "zod";

const id = z.string().min(1).max(128);
const isoDate = z.string().datetime({ offset: true });
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Latin lowercase slug");
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/* ---------- catalog ---------- */

export const ProductType = z.enum(["handmade", "supplied", "printful"]);
export const ProductStatus = z.enum(["draft", "published", "hidden"]);

export const ProductImage = z.object({
  /** Path inside the public media bucket, without size suffix. */
  path: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().min(1).max(200),
  dominantColor: hex.optional(),
});

export const Price = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("fixed"), amount: z.number().positive() }),
  z.object({ mode: z.literal("from"), amount: z.number().positive() }),
  z.object({ mode: z.literal("quote") }),
]);

export const Customization = z.object({
  key: z.string().min(1).max(40),
  label: z.string().min(1).max(60),
  type: z.enum(["color", "text", "choice", "image", "number"]),
  required: z.boolean().default(false),
  /** For `choice`. */
  options: z.array(z.string().min(1).max(60)).optional(),
  /** For `text`. */
  maxLength: z.number().int().positive().max(200).optional(),
  priceDelta: z.number().nonnegative().optional(),
});

export const Availability = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("in_stock"), qty: z.number().int().nonnegative() }),
  z.object({ mode: z.literal("made_to_order"), leadDays: z.number().int().positive() }),
  z.object({ mode: z.literal("one_of_a_kind"), sold: z.boolean().default(false) }),
]);

export const Product = z.object({
  id,
  type: ProductType,
  status: ProductStatus,
  slug,
  name: z.string().min(1).max(80),
  description: z.string().max(600).default(""),
  categoryIds: z.array(id).default([]),
  images: z.array(ProductImage).default([]),
  video: z.object({ path: z.string(), poster: z.string() }).optional(),
  price: Price,
  includes: z.string().max(200).optional(),
  material: z.string().max(120).optional(),
  dimensions: z.string().max(120).optional(),
  care: z.string().max(400).optional(),
  /** Colours from the materials board that this product can be made in. */
  materialIds: z.array(id).default([]),
  customizations: z.array(Customization).default([]),
  availability: Availability,
  simTemplateId: id.optional(),
  printful: z
    .object({ syncProductId: z.string(), baseCost: z.number().nonnegative().optional(), leadDays: z.number().int().positive().optional() })
    .optional(),
  featured: z.boolean().default(false),
  sort: z.number().default(0),
  /** True for seeded demo content, so it can be told apart from real products. */
  sample: z.boolean().default(false),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const Category = z.object({
  id,
  slug,
  name: z.string().min(1).max(40),
  blurb: z.string().max(200).default(""),
  sort: z.number().default(0),
});

export const MaterialKind = z.enum(["pigment", "metallic", "glitter", "leaf"]);
export const Material = z.object({
  id,
  name: z.string().min(1).max(40),
  kind: MaterialKind,
  color: hex,
  available: z.boolean().default(true),
  sort: z.number().default(0),
});

/* ---------- inquiries ---------- */

/** `TM-` followed by four characters from an alphabet without look-alikes. The human reference; not unique. */
export const InquiryCode = z.string().regex(/^TM-[2-9A-HJ-NP-Z]{4}$/);

/**
 * The inquiry's key: its short code, a hyphen and 18 random characters of the same alphabet (about 89 bits),
 * e.g. `TM-4K7Q-8C2XQ9HJ3MRT6WVPZB`. The document id and the shared link `/i/<token>`; it cannot be guessed.
 * Inquiries Tamara types in herself use the same form, though they never get a public link.
 */
export const InquiryToken = z.string().regex(/^TM-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{18}$/);

export const InquirySource = z.enum(["product", "sim", "list", "custom", "events", "manual"]);
export const InquiryStatus = z.enum(["opened_whatsapp", "new", "in_talk", "quoted", "won", "lost"]);
export const LostReason = z.enum(["price", "timing", "no_reply", "other"]);

export const InquiryItem = z.object({
  productId: id.optional(),
  productName: z.string().min(1).max(80),
  productSlug: slug.optional(),
  /** Customization key → chosen value, in display form. */
  choices: z.record(z.string().max(40), z.string().max(200)).default({}),
  simulationId: id.optional(),
  qty: z.number().int().positive().max(1000).default(1),
});

export const Inquiry = z.object({
  id,
  code: InquiryCode,
  status: InquiryStatus,
  source: InquirySource,
  items: z.array(InquiryItem).max(30),
  note: z.string().max(1000).optional(),
  targetDate: z.string().date().optional(),
  customerId: id.optional(),
  /** Only present when the visitor typed them into a form, or Tamara entered them. */
  contact: z.object({ name: z.string().max(80), phone: z.string().max(20) }).optional(),
  lostReason: LostReason.optional(),
  utm: z.record(z.string().max(40), z.string().max(120)).optional(),
  device: z.enum(["mobile", "desktop", "tablet"]).optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
  firstReplyAt: isoDate.optional(),
});

/**
 * What the browser is allowed to send to POST /api/inquiries. No identity fields. The browser draws the token;
 * the short code is its first seven characters, so it is not sent separately.
 */
export const InquiryBeacon = z
  .object({
    token: InquiryToken,
    source: z.enum(["product", "sim", "list", "custom", "events"]),
    items: z.array(InquiryItem).min(1).max(30),
    utm: z.record(z.string().max(40), z.string().max(120)).optional(),
    device: z.enum(["mobile", "desktop", "tablet"]).optional(),
    /** `custom` and `events` only: the visitor's own words from the request flow. */
    note: z.string().trim().min(1).max(1000).optional(),
    /** `custom` and `events` only: when the visitor needs it, YYYY-MM-DD. */
    targetDate: z.string().date().optional(),
  })
  .refine((b) => (b.note === undefined && b.targetDate === undefined) || b.source === "custom" || b.source === "events", {
    message: "note and targetDate belong to custom and events requests",
    path: ["source"],
  });

/* ---------- orders ---------- */

export const OrderStage = z.enum([
  "awaiting_design_approval",
  "awaiting_payment",
  "in_production",
  "ready",
  "delivered",
  "completed",
  "cancelled",
]);
export const PaymentStatus = z.enum(["unpaid", "deposit", "paid", "refunded"]);
export const PaymentMethod = z.enum(["bit", "transfer", "cash", "paypal"]);
export const Fulfiller = z.enum(["tamara", "printful"]);

export const Delivery = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("pickup"), at: isoDate.optional() }),
  z.object({
    mode: z.literal("shipping"),
    address: z.string().max(200).optional(),
    cost: z.number().nonnegative().optional(),
    tracking: z.string().max(80).optional(),
  }),
]);

export const Order = z.object({
  id,
  /** Unguessable token for the customer-facing order page. */
  token: z.string().min(22),
  inquiryId: id.optional(),
  customerId: id,
  items: z.array(InquiryItem).min(1),
  agreedPrice: z.number().nonnegative(),
  stage: OrderStage,
  payment: z.object({
    status: PaymentStatus,
    method: PaymentMethod.optional(),
    amountPaid: z.number().nonnegative().default(0),
    paidAt: isoDate.optional(),
  }),
  fulfiller: Fulfiller,
  delivery: Delivery,
  designApproval: z.object({ approvedAt: isoDate, simulationId: id.optional() }).optional(),
  printful: z
    .object({
      state: z.enum(["none", "queued", "submitted", "failed"]).default("none"),
      orderId: z.string().optional(),
      trackingUrl: z.string().url().optional(),
      lastError: z.string().optional(),
    })
    .default({ state: "none" }),
  notes: z.string().max(2000).optional(),
  /** The day Tamara promised the order for (from the inquiry's target date, or set by her). */
  dueDate: z.string().date().optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const Customer = z.object({
  id,
  name: z.string().min(1).max(80),
  /** E.164, e.g. +972501234567. */
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  notes: z.string().max(1000).optional(),
  marketingConsent: z.object({ at: isoDate, wording: z.string() }).optional(),
  createdAt: isoDate,
});

export const MessageTemplateKey = z.enum(["order_confirmed", "design_approval", "ready_for_pickup", "shipped", "review_request"]);
export const MessageTemplate = z.object({ key: MessageTemplateKey, title: z.string(), body: z.string().max(1000) });

/* ---------- settings ---------- */

export const Settings = z.object({
  /** Shown under the WhatsApp button, e.g. "בדרך כלל תוך שעתיים". */
  replyTimeText: z.string().max(60).default("בדרך כלל תוך שעתיים"),
  /** Opening hours in Asia/Jerusalem, per weekday 0 (Sunday) to 6. `null` means closed. */
  hours: z.array(z.object({ from: z.string(), to: z.string() }).nullable()).length(7),
  shabbatMode: z.boolean().default(false),
  vacation: z.object({ active: z.boolean(), until: z.string().date().optional(), message: z.string().max(160).optional() }).default({ active: false }),
  /** Custom orders Tamara accepts per month. `null` hides the capacity note. */
  monthlyCapacity: z.number().int().positive().nullable().default(null),
  notifications: z.object({ push: z.boolean().default(true), email: z.boolean().default(true), quietFrom: z.string().default("21:00"), quietTo: z.string().default("08:00") }),
  reminders: z.object({ unansweredHours: z.number().positive().default(4), approvalDays: z.number().positive().default(2), deliveryDays: z.number().positive().default(2) }),
  shipping: z.object({ cost: z.number().nonnegative().nullable().default(null), daysText: z.string().max(60).optional() }),
  social: z.object({ instagram: z.string().url().optional(), tiktok: z.string().url().optional(), whatsappChannel: z.string().url().optional() }).default({}),
  business: z.object({ legalName: z.string().optional(), taxId: z.string().optional(), postalAddress: z.string().optional() }).default({}),
  /**
   * Values for the legal pages' placeholders (src/content/placeholders.ts) and whether a lawyer approved the
   * texts. Defaulted, so a settings document saved before these fields existed still parses.
   */
  legal: z
    .object({
      approved: z.boolean().default(false),
      depositPercent: z.number().min(0).max(100).nullable().default(null),
      auditDate: z.string().date().optional(),
      auditorName: z.string().max(80).optional(),
      updatedDate: z.string().date().optional(),
    })
    .default({ approved: false, depositPercent: null }),
});

/* ---------- audit log ---------- */

/**
 * One entry in `events`: who changed what, when. Written by the admin in the same batch as the change it
 * describes. `changes` holds field paths with old and new values in neutral form (enum values, ids, numbers
 * as strings); never message text.
 */
export const AdminEvent = z.object({
  id,
  entity: z.enum(["order", "inquiry", "customer", "product", "category", "material", "settings", "template", "content"]),
  entityId: id,
  action: z.string().min(1).max(40),
  by: z.object({ uid: z.string().max(128), email: z.string().max(200).optional() }),
  at: isoDate,
  changes: z
    .array(z.object({ field: z.string().max(60), from: z.string().max(300).optional(), to: z.string().max(300).optional() }))
    .max(40)
    .default([]),
  /** Small extra facts, e.g. `{ template: "shipped" }` for a prepared message. */
  detail: z.record(z.string().max(40), z.string().max(200)).optional(),
});

/* ---------- abuse protection ---------- */

/**
 * A fixed-window counter in `rateLimits`. The document id is a scope plus a salted hash of the client
 * (never a raw IP address). `expiresAt` is what the Firestore TTL policy deletes on.
 */
export const RateLimitCounter = z.object({
  count: z.number().int().nonnegative(),
  /** Epoch milliseconds. */
  windowStart: z.number().int().nonnegative(),
  expiresAt: z.date(),
});

/* ---------- staff (server only) ---------- */

/**
 * `staff/{uid}`: written by the server when it grants an owner or support session, and deleted when the e-mail
 * leaves ADMIN_EMAILS / SUPPORT_EMAILS. Firestore and Storage rules require this document as well as the `role`
 * claim, so removing someone takes effect without waiting for their token to expire. No client reads or writes it.
 */
export const StaffMember = z.object({
  email: z.string().min(3).max(200),
  role: z.enum(["owner", "support"]),
  updatedAt: isoDate,
});

/* ---------- derived types ---------- */

export type Product = z.infer<typeof Product>;
export type ProductImage = z.infer<typeof ProductImage>;
export type Price = z.infer<typeof Price>;
export type Customization = z.infer<typeof Customization>;
export type Availability = z.infer<typeof Availability>;
export type Category = z.infer<typeof Category>;
export type Material = z.infer<typeof Material>;
export type Inquiry = z.infer<typeof Inquiry>;
export type InquiryItem = z.infer<typeof InquiryItem>;
export type InquiryBeacon = z.infer<typeof InquiryBeacon>;
export type InquiryStatus = z.infer<typeof InquiryStatus>;
export type Order = z.infer<typeof Order>;
export type OrderStage = z.infer<typeof OrderStage>;
export type Customer = z.infer<typeof Customer>;
export type MessageTemplate = z.infer<typeof MessageTemplate>;
export type Settings = z.infer<typeof Settings>;
export type RateLimitCounter = z.infer<typeof RateLimitCounter>;
export type AdminEvent = z.infer<typeof AdminEvent>;
export type StaffMember = z.infer<typeof StaffMember>;
export type ProductStatus = z.infer<typeof ProductStatus>;
export type ProductType = z.infer<typeof ProductType>;
export type MaterialKind = z.infer<typeof MaterialKind>;
export type LostReason = z.infer<typeof LostReason>;
export type InquirySource = z.infer<typeof InquirySource>;
export type PaymentStatus = z.infer<typeof PaymentStatus>;
export type PaymentMethod = z.infer<typeof PaymentMethod>;
export type Fulfiller = z.infer<typeof Fulfiller>;
export type Delivery = z.infer<typeof Delivery>;
export type MessageTemplateKey = z.infer<typeof MessageTemplateKey>;

export const collections = {
  products: "products",
  categories: "categories",
  materials: "materials",
  inquiries: "inquiries",
  orders: "orders",
  customers: "customers",
  messageTemplates: "messageTemplates",
  settings: "settings",
  events: "events",
  rateLimits: "rateLimits",
  staff: "staff",
  /** Editable site copy, one document per page (./content.ts). */
  content: "content",
} as const;

export * from "./content";
