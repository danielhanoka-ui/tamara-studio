/** Site-wide constants. Business details shown to visitors live in Firestore `settings/main`. */
export const site = {
  name: "תמרה · סטודיו לעיצוב הבית",
  nameLatin: "Tamara Epoxy Design",
  tagline: "עיצוב לבית, ביציקת יד.",
  description: "פריטי אפוקסי, גבס ויודאיקה בעבודת יד ובהתאמה אישית, מהסטודיו של תמרה בחדרה.",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    // On a Vercel demo deployment, the address Vercel assigned to the project.
    (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}` : "https://tamara-design.biz"),
  /** WhatsApp number in international format without "+", as wa.me expects. */
  whatsappNumber: "972526595978",
  phoneDisplay: "052-6595978",
  email: "admin@tamara-design.biz",
  city: "חדרה",
} as const;
