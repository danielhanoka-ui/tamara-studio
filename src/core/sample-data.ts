/**
 * Sample catalog content. Used by the emulator seed script and by the demo deployment (src/core/demo.ts).
 * Every product is marked `sample: true` and uses the labelled placeholder images; none of it is real.
 */
import type { Category, Material, Product } from "@/core/schemas";

const now = "2026-11-29T00:00:00.000Z";

export const sampleCategories: Category[] = [
  { id: "home-decor", slug: "home-decor", name: "עיצוב לבית", blurb: "מגשים, תחתיות ופריטים שמשמחים את הבית.", sort: 1 },
  { id: "judaica", slug: "judaica", name: "יודאיקה", blurb: "פמוטים, ברכות ופריטים לשבת ולחג.", sort: 2 },
  { id: "gifts", slug: "gifts", name: "מתנות", blurb: "רעיונות למתנה, לפי אירוע ותקציב.", sort: 3 },
];

export const sampleMaterials: Material[] = [
  { id: "sea-blue", name: "כחול ים", kind: "pigment", color: "#3F7CAC", available: true, sort: 1 },
  { id: "blush", name: "ורוד סומק", kind: "pigment", color: "#E8A9A0", available: true, sort: 2 },
  { id: "sage", name: "ירוק מרווה", kind: "pigment", color: "#8DA487", available: true, sort: 3 },
  { id: "honey", name: "דבש", kind: "pigment", color: "#E2A52B", available: true, sort: 4 },
  { id: "pearl", name: "לבן פנינה", kind: "pigment", color: "#F4EFE6", available: true, sort: 5 },
  { id: "charcoal", name: "אפור פחם", kind: "pigment", color: "#4A4543", available: true, sort: 6 },
  { id: "plum", name: "סגול שזיף", kind: "pigment", color: "#6E4A6B", available: false, sort: 7 },
  { id: "gold-leaf", name: "עלי זהב", kind: "leaf", color: "#C9A227", available: true, sort: 8 },
];

const colors = ["sea-blue", "blush", "sage", "honey", "pearl", "charcoal", "plum"];
const img = (n: number, alt: string) => ({ path: `/graphics/sample/product-${n}.svg`, width: 800, height: 1000, alt });
const colorChoice = { key: "גוון", label: "גוון", type: "color" as const, required: true };
const dedication = { key: "הקדשה", label: "הקדשה", type: "text" as const, required: false, maxLength: 24, priceDelta: 20 };

const base = { status: "published" as const, sample: true, createdAt: now, updatedAt: now, customizations: [], materialIds: [], categoryIds: [], images: [], description: "", featured: false, sort: 0 };

export const sampleProducts: Product[] = [
  { ...base, id: "round-tray", type: "handmade", slug: "round-epoxy-tray", name: "מגש אפוקסי עגול", description: "מגש הגשה עגול ביציקת יד, עם שוליים מוזהבים.", categoryIds: ["home-decor", "gifts"], images: [img(1, "מגש אפוקסי עגול, מבט מלמעלה (תמונת דוגמה)")], price: { mode: "from", amount: 180 }, includes: "מגש אחד, קוטר 30 ס״מ", material: "אפוקסי", dimensions: "קוטר 30 ס״מ", materialIds: colors, customizations: [colorChoice, dedication], availability: { mode: "made_to_order", leadDays: 7 }, featured: true, sort: 1 },
  { ...base, id: "coasters", type: "handmade", slug: "epoxy-coasters-set", name: "סט תחתיות אפוקסי", description: "ארבע תחתיות תואמות, כל אחת מעט שונה.", categoryIds: ["home-decor", "gifts"], images: [img(2, "ארבע תחתיות אפוקסי עגולות (תמונת דוגמה)")], price: { mode: "fixed", amount: 120 }, includes: "4 תחתיות", material: "אפוקסי", dimensions: "קוטר 10 ס״מ", materialIds: colors, customizations: [colorChoice], availability: { mode: "in_stock", qty: 3 }, featured: true, sort: 2 },
  { ...base, id: "plaster-vase", type: "handmade", slug: "plaster-bud-vase", name: "אגרטל גבס קטן", description: "אגרטל לענף יבש, בגימור מט.", categoryIds: ["home-decor"], images: [img(3, "אגרטל גבס קטן בגוון בהיר (תמונת דוגמה)")], price: { mode: "fixed", amount: 90 }, material: "גבס", dimensions: "גובה 14 ס״מ", materialIds: ["pearl", "blush", "sage"], customizations: [colorChoice], availability: { mode: "in_stock", qty: 5 }, featured: true, sort: 3 },
  { ...base, id: "candlesticks", type: "handmade", slug: "shabbat-candlesticks", name: "פמוטים לשבת", description: "זוג פמוטים ביציקת יד.", categoryIds: ["judaica", "gifts"], images: [img(4, "זוג פמוטים לשבת (תמונת דוגמה)")], price: { mode: "from", amount: 160 }, includes: "זוג פמוטים", material: "גבס ואפוקסי", dimensions: "גובה 9 ס״מ", materialIds: colors, customizations: [colorChoice], availability: { mode: "made_to_order", leadDays: 10 }, featured: true, sort: 4 },
  { ...base, id: "home-blessing", type: "handmade", slug: "home-blessing-plaque", name: "ברכת הבית עם שם משפחה", description: "ברכת הבית בהתאמה אישית, עם שם המשפחה.", categoryIds: ["judaica", "gifts"], images: [img(5, "שלט ברכת הבית עם שם משפחה (תמונת דוגמה)")], price: { mode: "from", amount: 220 }, material: "אפוקסי", dimensions: "20 × 30 ס״מ", materialIds: colors, customizations: [colorChoice, { ...dedication, key: "שם משפחה", label: "שם משפחה", required: true, priceDelta: 0 }], availability: { mode: "made_to_order", leadDays: 10 }, featured: true, sort: 5 },
  { ...base, id: "challah-board", type: "handmade", slug: "challah-tray", name: "מגש חלה", description: "מגש מלבני לשולחן השבת.", categoryIds: ["judaica"], images: [img(6, "מגש חלה מלבני (תמונת דוגמה)")], price: { mode: "quote" }, material: "אפוקסי", dimensions: "25 × 40 ס״מ", materialIds: colors, customizations: [colorChoice, dedication], availability: { mode: "made_to_order", leadDays: 12 }, sort: 6 },
  { ...base, id: "ocean-piece", type: "handmade", slug: "ocean-wall-piece", name: "יצירת קיר ״ים״", description: "יציקה חד־פעמית בגווני ים.", categoryIds: ["home-decor"], images: [img(7, "יצירת קיר בגווני כחול ולבן (תמונת דוגמה)")], price: { mode: "fixed", amount: 480 }, material: "אפוקסי על עץ", dimensions: "קוטר 40 ס״מ", availability: { mode: "one_of_a_kind", sold: false }, featured: true, sort: 7 },
  { ...base, id: "draft-bowl", type: "handmade", status: "draft", slug: "draft-bowl", name: "קערה (טיוטה)", images: [img(8, "קערה (תמונת דוגמה)")], price: { mode: "quote" }, availability: { mode: "made_to_order", leadDays: 7 }, sort: 8 },
];
