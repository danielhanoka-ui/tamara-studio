"use client";

import { useAdminData } from "../data/live";
import { PageHeader, RowLink, rowList } from "../ui/layout";

const links = [
  { href: "/admin/materials", title: "לוח הגוונים", hint: "פיגמנטים, מתכתיים, נצנצים ועלים; זמין או לא" },
  { href: "/admin/categories", title: "קטגוריות", hint: "איך הקטלוג באתר מסודר: שמות, כתובות וסדר" },
  { href: "/admin/customers", title: "לקוחות", hint: "חיפוש לפי שם או טלפון, הזמנות קודמות" },
  { href: "/admin/messages", title: "הודעות מוכנות", hint: "הנוסחים שנשלחים ללקוחות בוואטסאפ" },
  { href: "/admin/settings", title: "הגדרות", hint: "שעות, חופשה, קיבולת, התראות, משלוחים" },
  { href: "/admin/more/content", title: "תוכן האתר", hint: "דף הבית, הסיפור שלי, שאלות נפוצות, טיפול ושמירה" },
];

export function MoreScreen({ email, signOut }: { email: string; signOut: React.ReactNode }) {
  const { materials } = useAdminData();
  const off = materials.filter((m) => !m.available).length;
  return (
    <>
      <PageHeader title="עוד" />
      <ul className={rowList}>
        {links.map((l) => (
          <li key={l.href}>
            <RowLink href={l.href}>
              <span className="text-lead font-semibold">{l.title}</span>
              <span className="text-small text-fg-2">{l.href === "/admin/materials" && off ? `${l.hint} · ${off} לא זמינים` : l.hint}</span>
            </RowLink>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex items-center justify-between gap-3 border-t border-line-strong pt-4 text-small text-fg-2">
        <span>
          מחוברת בתור <bdi dir="ltr">{email}</bdi>
        </span>
        {signOut}
      </div>
      <p className="mt-4 text-small text-fg-2">
        להתקנה במסך הבית: בתפריט הדפדפן בוחרים ״הוספה למסך הבית״. האפליקציה נפתחת במסך מלא ועובדת גם בקליטה חלשה.
      </p>
    </>
  );
}
