import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

// Everything under /admin, the login page included, stays out of search results. The manifest makes the
// admin installable to the home screen as its own app ("הסטודיו שלי"), scoped to /admin.
export const metadata: Metadata = {
  title: "ניהול",
  robots: { index: false, follow: false },
  manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, title: "הסטודיו שלי", statusBarStyle: "default" },
  icons: { apple: "/admin/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#FEF7F6", viewportFit: "cover" };

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return children;
}
