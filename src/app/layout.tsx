import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { site } from "@/core/site";
import { Consent } from "@/features/consent/ConsentMount";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
};

export const viewport: Viewport = { themeColor: "#fef7f6", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <a className="skip-link" href="#main">
          דילוג לתוכן
        </a>
        {children}
        <Consent />
      </body>
    </html>
  );
}
