"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { signOutEverywhere } from "@/features/admin/shell/signOut";

export function SignOutButton({ label = "יציאה", className }: { label?: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        await signOutEverywhere();
        // A full load, so no in-memory data or closed database survives into the login page.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a soft navigation would keep the terminated Firestore instance
        window.location.assign("/admin/login");
      }}
    >
      {label}
    </Button>
  );
}
