import type { Metadata } from "next";
import { ContentScreen } from "@/features/admin/screens/content/ContentScreen";

export const metadata: Metadata = { title: "תוכן האתר" };

/** Under "עוד", so the bottom navigation marks that tab without a change to the shell. */
export default function Page() {
  return <ContentScreen />;
}
