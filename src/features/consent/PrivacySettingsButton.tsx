"use client";

import { openConsentSettings } from "./consent";

/** The "הגדרות פרטיות" control for the footer of every page: reopens the consent banner. */
export function PrivacySettingsButton({ className = "inline-flex min-h-12 cursor-pointer items-center underline underline-offset-[0.3em] hover:decoration-2" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={openConsentSettings}>
      הגדרות פרטיות
    </button>
  );
}
