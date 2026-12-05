/**
 * The one way server code reads and writes Firestore. Every document is validated on the way out, so a
 * malformed document surfaces here and not as a broken page. Public pages must use only the `list*` and
 * `get*` functions that filter to published content.
 */
import "server-only";
import { isDemoData } from "@/core/demo";
import { sampleCategories, sampleMaterials, sampleProducts } from "@/core/sample-data";
import { db } from "@/core/firebase/admin";
import {
  Category,
  collections,
  Inquiry,
  type InquiryBeacon,
  type InquiryStatus,
  InquiryToken,
  Material,
  Product,
  Settings,
} from "@/core/schemas";
import { defaultSettings } from "@/core/defaults";
import { inquiryCodeOf } from "@/core/whatsapp";

export {
  consumeRateLimit,
  decideRateLimit,
  globalCap,
  rateLimitClientKey,
  rateLimitSalt,
  RateLimitMisconfigured,
  type RateLimitPolicy,
} from "@/core/data/rate-limit";
export { deleteStaffMember, listStaffMembers, upsertStaffMember, type StaffRecord } from "@/core/data/staff";
export { getPageContent } from "@/core/data/content";

function parseAll<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: unknown } }, docs: FirebaseFirestore.QueryDocumentSnapshot[], label: string): T[] {
  const out: T[] = [];
  for (const d of docs) {
    const r = schema.safeParse({ id: d.id, ...d.data() });
    if (r.success) out.push(r.data);
    else console.error(`[data] invalid ${label} document ${d.id}`, r.error);
  }
  return out;
}

/* ---------- demo mode (src/core/demo.ts): the sample catalog, nothing persisted ---------- */

const demoProducts = (): Product[] => sampleProducts.filter((p) => p.status === "published").sort((a, b) => a.sort - b.sort);

/** Inquiries of this server instance only. Capped so a demo cannot grow without bound. */
function demoInquiries(): Map<string, Inquiry> {
  const g = globalThis as { __tamaraDemoInquiries?: Map<string, Inquiry> };
  return (g.__tamaraDemoInquiries ??= new Map());
}

function demoStoreInquiry(beacon: InquiryBeacon): BeaconOutcome {
  const store = demoInquiries();
  const existing = store.get(beacon.token);
  if (existing) return sameBeaconContent(existing as unknown as Record<string, unknown>, beacon) ? "duplicate" : "conflict";
  if (store.size >= 500) store.delete(store.keys().next().value as string);
  const now = new Date().toISOString();
  store.set(beacon.token, {
    id: beacon.token,
    code: inquiryCodeOf(beacon.token),
    status: initialInquiryStatus(beacon.source),
    source: beacon.source,
    items: beacon.items,
    ...(beacon.utm !== undefined ? { utm: beacon.utm } : {}),
    ...(beacon.device !== undefined ? { device: beacon.device } : {}),
    ...(beacon.note !== undefined ? { note: beacon.note } : {}),
    ...(beacon.targetDate !== undefined ? { targetDate: beacon.targetDate } : {}),
    createdAt: now,
    updatedAt: now,
  });
  return "created";
}

/* ---------- catalog (public) ---------- */

export async function listPublishedProducts(): Promise<Product[]> {
  if (isDemoData()) return demoProducts();
  const snap = await db().collection(collections.products).where("status", "==", "published").get();
  return parseAll(Product, snap.docs, "product").sort((a, b) => a.sort - b.sort);
}

export async function getPublishedProductBySlug(slug: string): Promise<Product | null> {
  if (isDemoData()) return demoProducts().find((p) => p.slug === slug) ?? null;
  const snap = await db().collection(collections.products).where("slug", "==", slug).where("status", "==", "published").limit(1).get();
  return parseAll(Product, snap.docs, "product")[0] ?? null;
}

/**
 * Published products among `ids`, keyed by id. Unknown, draft and hidden ids are simply absent, so callers
 * can tell a real catalog item from an id a browser made up.
 */
export async function getPublishedProductsByIds(ids: readonly string[]): Promise<Map<string, Product>> {
  if (isDemoData()) return new Map(demoProducts().filter((p) => ids.includes(p.id)).map((p) => [p.id, p]));
  const unique = [...new Set(ids)].filter((x) => x.length > 0 && x.length <= 128 && !x.includes("/"));
  const out = new Map<string, Product>();
  if (unique.length === 0) return out;
  const snaps = await db().getAll(...unique.map((x) => db().collection(collections.products).doc(x)));
  for (const s of snaps) {
    if (!s.exists) continue;
    const r = Product.safeParse({ id: s.id, ...s.data() });
    if (!r.success) console.error(`[data] invalid product document ${s.id}`, r.error);
    else if (r.data.status === "published") out.set(r.data.id, r.data);
  }
  return out;
}

export async function listCategories(): Promise<Category[]> {
  if (isDemoData()) return [...sampleCategories].sort((a, b) => a.sort - b.sort);
  const snap = await db().collection(collections.categories).get();
  return parseAll(Category, snap.docs, "category").sort((a, b) => a.sort - b.sort);
}

/** Only colours Tamara currently has. The materials board is the source of truth for options. */
export async function listAvailableMaterials(): Promise<Material[]> {
  if (isDemoData()) return sampleMaterials.filter((m) => m.available).sort((a, b) => a.sort - b.sort);
  const snap = await db().collection(collections.materials).where("available", "==", true).get();
  return parseAll(Material, snap.docs, "material").sort((a, b) => a.sort - b.sort);
}

export async function getSettings(): Promise<Settings> {
  if (isDemoData()) return defaultSettings;
  const doc = await db().collection(collections.settings).doc("main").get();
  if (!doc.exists) return defaultSettings;
  const r = Settings.safeParse(doc.data());
  if (!r.success) {
    console.error("[data] invalid settings document", r.error);
    return defaultSettings;
  }
  return r.data;
}

/* ---------- inquiries ---------- */

/** The fields of an inquiry that a repeated beacon must match for it to count as the same inquiry. */
export function sameBeaconContent(stored: Record<string, unknown> | undefined, beacon: InquiryBeacon): boolean {
  if (!stored) return false;
  const pick = (v: Record<string, unknown>) => JSON.stringify([v.source, v.items, v.note ?? null, v.targetDate ?? null]);
  return pick(stored) === pick(beacon as unknown as Record<string, unknown>);
}

/**
 * Custom-order and events requests are a visitor's own words through a form: they are stored as `new`, like an
 * inquiry Tamara typed in, and never age out of "waiting for reply" (docs/05 section 5.3). A product, list or
 * simulation click only shows that WhatsApp opened: `opened_whatsapp`.
 */
export function initialInquiryStatus(source: InquiryBeacon["source"]): InquiryStatus {
  return source === "custom" || source === "events" ? "new" : "opened_whatsapp";
}

export type BeaconOutcome =
  /** Stored now. */
  | "created"
  /** A repeat of a beacon already stored (the visitor pressed "send again"): nothing changed. */
  | "duplicate"
  /** The token is taken by a different inquiry. Practically impossible; refused, and nothing is shown. */
  | "conflict";

/**
 * Stores an inquiry created by a WhatsApp click under its unguessable token. Never overwrites: a repeated
 * beacon leaves an inquiry Tamara may already be handling as it is, and a different inquiry under the same
 * token is refused rather than merged, so no visitor's link can ever show another visitor's inquiry.
 */
export async function createInquiryFromBeacon(beacon: InquiryBeacon): Promise<BeaconOutcome> {
  if (isDemoData()) return demoStoreInquiry(beacon);
  const ref = db().collection(collections.inquiries).doc(beacon.token);
  const now = new Date().toISOString();
  try {
    await ref.create({
      code: inquiryCodeOf(beacon.token),
      status: initialInquiryStatus(beacon.source),
      source: beacon.source,
      items: beacon.items,
      utm: beacon.utm,
      device: beacon.device,
      ...(beacon.note !== undefined ? { note: beacon.note } : {}),
      ...(beacon.targetDate !== undefined ? { targetDate: beacon.targetDate } : {}),
      createdAt: now,
      updatedAt: now,
    });
    return "created";
  } catch (e) {
    if ((e as { code?: number }).code !== 6) throw e; // 6: ALREADY_EXISTS
    const existing = await ref.get();
    return sameBeaconContent(existing.data(), beacon) ? "duplicate" : "conflict";
  }
}

/** Whether an inquiry has a public page: only those that came through a link. Typed-in ones never had one. */
export function isShareable(inquiry: Pick<Inquiry, "source">): boolean {
  return inquiry.source !== "manual";
}

/**
 * The inquiry behind a shared link `/i/<token>`, or null for a malformed token, an unknown one, or an
 * inquiry Tamara typed in herself (it never had a public link).
 */
export async function getSharedInquiry(token: string): Promise<Inquiry | null> {
  if (isDemoData()) return demoInquiries().get(token) ?? null;
  if (!InquiryToken.safeParse(token).success) return null;
  const doc = await db().collection(collections.inquiries).doc(token).get();
  if (!doc.exists) return null;
  const r = Inquiry.safeParse({ id: doc.id, ...doc.data() });
  return r.success && isShareable(r.data) ? r.data : null;
}
