import type { Metadata } from "next";
import { connection } from "next/server";
import { getSettings } from "@/core/data";
import { MyList } from "@/features/inquiry/list/MyList";
import { pickReplySettings } from "@/features/inquiry/reply-time";
import { pageRobots } from "@/features/seo/indexing";
import { WorkingBody, WorkingHead } from "@/features/working/WorkingHead";

export const metadata: Metadata = {
  title: "הרשימה שלי",
  description: "הפריטים ששמרתם, במקום אחד. שולחים לתמרה בהודעה אחת.",
  // The content lives in each visitor's browser; there is nothing here for a search engine.
  robots: pageRobots({ index: false, follow: true }),
};

export default async function ListPage() {
  await connection();
  const reply = pickReplySettings(await getSettings());
  return (
    <>
      <WorkingHead title="הרשימה שלי" lead="נשמרת בדפדפן הזה, בלי הרשמה." />
      <WorkingBody>
        <MyList reply={reply} />
      </WorkingBody>
    </>
  );
}
