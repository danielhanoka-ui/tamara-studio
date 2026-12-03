/** Showcase data only. Mirrors a few of the seeded sample products (scripts/seed.ts); not real catalog content. */
import type { Material, Product } from "@/core/schemas";

const now = "2026-01-01T00:00:00.000Z";
const img = (n: number, alt: string) => ({ path: `/graphics/sample/product-${n}.svg`, width: 800, height: 1000, alt });
const base = {
  status: "published" as const,
  sample: true,
  createdAt: now,
  updatedAt: now,
  customizations: [],
  materialIds: [],
  categoryIds: [],
  description: "",
  featured: false,
  sort: 0,
};

export const sampleProducts: Product[] = [
  { ...base, id: "round-tray", type: "handmade", slug: "round-epoxy-tray", name: "מגש אפוקסי עגול", images: [img(1, "מגש אפוקסי עגול, מבט מלמעלה (תמונת דוגמה)")], price: { mode: "from", amount: 180 }, availability: { mode: "made_to_order", leadDays: 7 } },
  { ...base, id: "coasters", type: "handmade", slug: "epoxy-coasters-set", name: "סט תחתיות אפוקסי", images: [img(2, "ארבע תחתיות אפוקסי עגולות (תמונת דוגמה)")], price: { mode: "fixed", amount: 120 }, availability: { mode: "in_stock", qty: 3 } },
  { ...base, id: "ocean-piece", type: "handmade", slug: "ocean-wall-piece", name: "יצירת קיר ״ים״", images: [img(7, "יצירת קיר בגווני כחול ולבן (תמונת דוגמה)")], price: { mode: "fixed", amount: 480 }, availability: { mode: "one_of_a_kind", sold: false } },
  { ...base, id: "challah-board", type: "handmade", slug: "challah-tray", name: "מגש חלה", images: [img(6, "מגש חלה מלבני (תמונת דוגמה)")], price: { mode: "quote" }, availability: { mode: "made_to_order", leadDays: 12 } },
  { ...base, id: "print-poster", type: "printful", slug: "blessing-print", name: "הדפס ברכת הבית", images: [img(5, "הדפס ברכת הבית (תמונת דוגמה)")], price: { mode: "fixed", amount: 140 }, availability: { mode: "made_to_order", leadDays: 9 } },
  { ...base, id: "vase-sold", type: "supplied", slug: "plaster-bud-vase", name: "אגרטל גבס קטן", images: [img(3, "אגרטל גבס קטן בגוון בהיר (תמונת דוגמה)")], price: { mode: "fixed", amount: 90 }, availability: { mode: "in_stock", qty: 0 } },
];

export const sampleMaterials: Material[] = [
  { id: "sea-blue", name: "כחול ים", kind: "pigment", color: "#3F7CAC", available: true, sort: 1 },
  { id: "blush", name: "ורוד סומק", kind: "pigment", color: "#E8A9A0", available: true, sort: 2 },
  { id: "sage", name: "ירוק מרווה", kind: "pigment", color: "#8DA487", available: true, sort: 3 },
  { id: "honey", name: "דבש", kind: "pigment", color: "#E2A52B", available: true, sort: 4 },
  { id: "pearl", name: "לבן פנינה", kind: "metallic", color: "#F4EFE6", available: true, sort: 5 },
  { id: "charcoal", name: "אפור פחם", kind: "pigment", color: "#4A4543", available: true, sort: 6 },
  { id: "plum", name: "סגול שזיף", kind: "pigment", color: "#6E4A6B", available: false, sort: 7 },
  { id: "gold-leaf", name: "עלי זהב", kind: "leaf", color: "#C9A227", available: true, sort: 8 },
  { id: "night-glitter", name: "נצנצי לילה", kind: "glitter", color: "#2E3A59", available: true, sort: 9 },
];
