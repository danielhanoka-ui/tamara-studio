"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { SpillView } from "@/components/site/SpillView";

/** Error boundary for every page (T112): a page head with one ornament, one sentence, one action. Logs only the digest. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[site] page error", error.digest ?? error.name);
  }, [error]);
  return (
    <main id="main">
      <title>משהו השתבש</title>
      <SpillView title="נשפך לנו משהו." line="משהו השתבש אצלי בטעינת העמוד. בדרך כלל ניסיון נוסף מסדר את זה." action={<Button onClick={() => reset()}>לנסות שוב</Button>} />
    </main>
  );
}
