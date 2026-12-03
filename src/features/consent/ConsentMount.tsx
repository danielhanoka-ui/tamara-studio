import { Analytics } from "./AnalyticsMount";
import { ConsentBanner } from "./ConsentBanner";

/** Mounted once in the root layout: the banner and the consent-gated analytics loader. */
export function Consent() {
  return (
    <>
      <ConsentBanner />
      <Analytics />
    </>
  );
}
