import { waLink } from "@/core/whatsapp";

/** A plain "hello" chat, for the header, the bottom bar and the footer. Product questions use AskOnWhatsApp. */
export const studioChatHref = waLink("היי תמרה 😊");

/** Desktop navigation (docs/01 section 1.5). The simulator entry joins when /design exists. */
export const mainNav = [
  { href: "/c/home-decor", label: "עיצוב לבית" },
  { href: "/c/judaica", label: "יודאיקה" },
  { href: "/c/gifts", label: "מתנות" },
  { href: "/about", label: "הסיפור שלי" },
] as const;

/**
 * The full-screen menu below 75rem: the destinations of the former phone bottom bar (home, catalogue, my list)
 * and the four sections. "הרשימה שלי" is added by the header, with its count.
 */
export const menuNav = [{ href: "/", label: "בית" }, { href: "/shop", label: "קטלוג" }, ...mainNav] as const;

export const legalLinks = [
  { href: "/terms", label: "תקנון" },
  { href: "/returns", label: "ביטולים והחזרות" },
  { href: "/privacy", label: "פרטיות" },
  { href: "/accessibility", label: "הצהרת נגישות" },
] as const;

export const footerLinks = [
  { href: "/shop", label: "כל העבודות" },
  { href: "/custom", label: "הזמנה אישית" },
  { href: "/events", label: "הזמנות לאירועים" },
  { href: "/about", label: "הסיפור שלי" },
  { href: "/care", label: "טיפול ושמירה" },
  { href: "/delivery", label: "איסוף, משלוחים ותשלום" },
  { href: "/faq", label: "שאלות נפוצות" },
] as const;
