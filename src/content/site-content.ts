import type { SiteContent } from "@/core/schemas";

/**
 * The site copy Tamara can edit in the admin ("תוכן האתר", T109), as the site shipped with it. These are the
 * fallbacks: a page shows them until Tamara saves her own text, and whenever a stored field is missing or
 * does not validate (src/core/content.ts). The shape is `SiteContent` (src/core/schemas/content.ts).
 */
export const defaultContent: SiteContent = {
  /** Home (src/components/site/home): the hero statement and offer, and the "who is behind it" band. */
  home: {
    heroTitle: "עיצוב לבית, ביציקת יד.\nבגוונים שלך.",
    heroOffer: "פריטי אפוקסי, גבס ויודאיקה שאני מכינה בעצמי, ואפשר להתאים אישית",
    meetTitle: "היי, אני תמרה",
    meetText: "נעים מאוד. כל פריט כאן נוצק ביד בסטודיו שלי בחדרה, ומדברים איתי ישירות, לא עם מוקד.",
    meetClosing: "מחכה לשמוע מה תרצו לבית",
  },

  /**
   * /about. The approved personal passage (docs/09 section 9.7), verbatim and only there (docs/01 section 1.4),
   * and the materials she works with.
   */
  about: {
    story:
      "היי, אני תמרה, נעים מאוד. את האהבה לעיצוב גיליתי כבר בתיכון. כשבני נולד עם כמה אתגרים וחיפשתי דרך לעבוד מהבית, מצאתי הזדמנות להגשים את עצמי ולעשות משהו שאני אוהבת כבר שנים. כך נולד העסק שלי.",
    materials: [
      { id: "epoxy", name: "אפוקסי", text: "שרף שקוף שנצבע ביד. ממנו יוצאים המגשים, התחתיות ויצירות הקיר." },
      { id: "plaster", name: "גבס", text: "חומר רך ומט, לאגרטלים, לפמוטים ולפריטים שקטים לבית." },
      { id: "leaf", name: "עלי זהב ופיגמנטים", text: "נגיעות של צבע וברק, מתוך לוח הגוונים שלי." },
    ],
  },

  /**
   * /faq: the twelve questions from docs/09-content-shotlist.md section 9.7. Only the first three have answers:
   * DRAFT answers written from the facts on the site (lead times on each product, the colour board, the
   * dedication field), shown on the home page until now; Tamara approves them. A question without an answer is
   * not shown on the site, and the first three answered questions also appear on the home page.
   */
  faq: {
    items: [
      {
        id: "q1",
        question: "כמה זמן לוקח להכין פריט?",
        answer: "פריט שמסומן ״מוכן למסירה״ יוצא כמעט מיד. פריט בהכנה לפי הזמנה לוקח כמה ימי עבודה, וכמה בדיוק כתוב בעמוד שלו.",
      },
      { id: "q2", question: "אפשר לבחור כל גוון?", answer: "בוחרים מתוך לוח הגוונים שלי. בכל פריט מופיעים הגוונים שאפשר להכין אותו בהם כרגע." },
      { id: "q3", question: "אפשר להוסיף שם או הקדשה?", answer: "בפריטים רבים כן. כשיש אפשרות כזו, יש בעמוד המוצר שדה להקדשה, ורואים מראש איך היא תיראה." },
      { id: "q4", question: "איך משלמים?", answer: "" },
      { id: "q5", question: "איך מקבלים את הפריט, וכמה עולה משלוח?", answer: "" },
      { id: "q6", question: "מה אם הפריט נשבר בדרך?", answer: "" },
      { id: "q7", question: "אפשר לבטל או להחזיר הזמנה בהתאמה אישית?", answer: "" },
      { id: "q8", question: "האם אפשר להגיש אוכל על מגש אפוקסי?", answer: "" },
      { id: "q9", question: "איך מנקים ושומרים?", answer: "" },
      { id: "q10", question: "אפשר להזמין כמות גדולה לאירוע?", answer: "" },
      { id: "q11", question: "מה ההבדל בין פריטים שאת מכינה למוצרים המודפסים?", answer: "" },
      { id: "q12", question: "הפריט ייראה בדיוק כמו בתמונה?", answer: "" },
    ],
  },

  /** /care: the care table from docs/09-content-shotlist.md section 9.7 ("טיפול ושמירה") and the food-contact sentence. */
  care: {
    rows: [
      { id: "epoxy", material: "אפוקסי", yes: "ניגוב במטלית לחה ורכה", no: "מדיח, מיקרוגל, סיר חם, שמש ישירה ממושכת, חומרי ניקוי שורטים" },
      { id: "plaster", material: "גבס", yes: "ניקוי אבק במטלית יבשה", no: "השריה במים, הנחה בחוץ, נפילה" },
    ],
    foodContact: "מגע עם מזון: פריטי אפוקסי אינם מיועדים למגע ישיר עם מזון, אלא אם צוין אחרת בעמוד המוצר.",
  },
};
